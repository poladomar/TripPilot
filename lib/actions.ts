"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "./db";
import {
  allow,
  endSession,
  hashPassword,
  requireUser,
  startSession,
  verifyPassword,
} from "./auth";
import { attractions, coordinates } from "./services";
import {
  checklistCategories,
  currencies,
  expenseCategories,
  interests,
  itinerary,
  minor,
  periods,
  styles,
  suggestions,
  tripDateIssue,
} from "./planning";
export type Result = { message: string; ok?: boolean };
const failure = (message: string): Result => ({ message });
const success = (message: string): Result => ({ message, ok: true });
const values = (form: FormData) => Object.fromEntries(form);
const text = (max: number) => z.string().trim().min(1).max(max);
const notes = z.string().trim().max(2000);
const amount = z.coerce.number().finite().min(0).max(10000000);
const password = z.string().min(10).max(128);
const email = z
  .email()
  .max(254)
  .transform((v) => v.toLowerCase());
async function authLimit() {
  const proxy = await headers();
  return (
    allow("auth:all", 40, 60000) &&
    allow("auth:" + (proxy.get("x-real-ip") ?? "local"), 15, 60000)
  );
}
export async function register(_: Result, form: FormData): Promise<Result> {
  const input = z
    .object({ name: text(80), email, password })
    .safeParse(values(form));
  if (!input.success)
    return failure(
      "Enter a name, valid email and a password of 10–128 characters.",
    );
  if (!(await authLimit()))
    return failure("Too many attempts. Try again shortly.");
  const { name, email: address, password: secret } = input.data;
  const user = await db.user
    .create({
      data: {
        name,
        email: address,
        password: await hashPassword(secret),
        preferences: { create: {} },
      },
    })
    .catch(() => null);
  if (!user)
    return failure("Registration could not be completed with this email.");
  await startSession(user.id);
  redirect("/dashboard");
}
export async function login(_: Result, form: FormData): Promise<Result> {
  const input = z
    .object({ email, password: z.string().min(1).max(128) })
    .safeParse(values(form));
  if (!input.success || !(await authLimit()))
    return failure("Check your credentials or try again shortly.");
  const user = await db.user.findUnique({ where: { email: input.data.email } });
  const valid = await verifyPassword(
    input.data.password,
    user?.password ?? "00000000000000000000000000000000:" + "0".repeat(128),
  );
  if (!user || !valid) return failure("Email or password is incorrect.");
  await startSession(user.id);
  redirect("/dashboard");
}
export async function logout() {
  await endSession();
  redirect("/");
}
export async function profile(_: Result, form: FormData): Promise<Result> {
  const user = await requireUser();
  const input = z
    .object({ name: text(80), currency: z.enum(currencies) })
    .safeParse(values(form));
  if (!input.success) return failure("Check your name and preferred currency.");
  await db.user.update({
    where: { id: user.id },
    data: {
      name: input.data.name,
      preferences: {
        upsert: {
          create: { currency: input.data.currency },
          update: { currency: input.data.currency },
        },
      },
    },
  });
  revalidatePath("/dashboard", "layout");
  return success("Profile saved.");
}
export async function account(_: Result, form: FormData): Promise<Result> {
  const user = await requireUser();
  const input = z
    .object({
      current: z.string().min(1).max(128),
      operation: z.enum(["password", "delete"]),
      password: z.string().optional(),
      confirm: z.string().optional(),
    })
    .safeParse(values(form));
  if (!input.success || !(await allow("account:" + user.id, 8)))
    return failure("Check your input or try again shortly.");
  const record = await db.user.findUniqueOrThrow({ where: { id: user.id } });
  if (!(await verifyPassword(input.data.current, record.password)))
    return failure("Current password is incorrect.");
  if (input.data.operation === "delete") {
    if (input.data.confirm !== "DELETE")
      return failure("Type DELETE to confirm.");
    await db.user.delete({ where: { id: user.id } });
    await endSession();
    redirect("/");
  }
  const next = password.safeParse(input.data.password);
  if (!next.success) return failure("Use a password of 10–128 characters.");
  const hashed = await hashPassword(next.data);
  await db.$transaction([
    db.user.update({ where: { id: user.id }, data: { password: hashed } }),
    db.session.deleteMany({ where: { userId: user.id } }),
  ]);
  await startSession(user.id);
  return success("Password changed.");
}
const date = z.iso.date();
const tripInput = coordinates.extend({
  destination: text(120),
  departure: text(120),
  startDate: date,
  endDate: date,
  travelers: z.coerce.number().int().min(1).max(50),
  budget: amount,
  currency: z.enum(currencies),
  style: z.enum(styles),
  accommodation: text(80),
  transportation: text(80),
});
export async function saveTrip(
  id: string | null,
  _: Result,
  form: FormData,
): Promise<Result> {
  const user = await requireUser();
  const existing = id
    ? await db.trip.findFirst({ where: { id, userId: user.id } })
    : null;
  if (id && !existing) return failure("Trip unavailable.");
  const input = tripInput.safeParse(values(form));
  const selected = z
    .array(z.enum(interests))
    .max(interests.length)
    .safeParse(form.getAll("interests"));
  if (!input.success || !selected.success)
    return failure("Check the destination, dates, preferences and budget.");
  const dateIssue = tripDateIssue(input.data.startDate, input.data.endDate);
  if (dateIssue) return failure(dateIssue);
  if (
    existing &&
    input.data.currency !== existing.currency &&
    (await db.trip.count({
      where: {
        id: existing.id,
        OR: [
          { expenses: { some: {} } },
          {
            days: {
              some: { activities: { some: { estimate: { not: null } } } },
            },
          },
        ],
      },
    }))
  )
    return failure(
      "Remove recorded expenses and activity estimates before changing the currency.",
    );
  const data = {
    ...input.data,
    budget: minor(input.data.budget, input.data.currency),
    interests: [...new Set(selected.data)].join(","),
  };
  const days = itinerary(data).map((day) => ({
    date: day.date,
    activities: { create: day.activities },
  }));
  if (existing) {
    await db.$transaction(async (tx) => {
      const retained = await tx.itineraryDay.findMany({
        where: { tripId: existing.id },
        select: { date: true },
      });
      const existingDates = new Set(retained.map((day) => day.date));
      await tx.trip.update({
        where: { id: existing.id },
        data: {
          ...data,
          days: {
            deleteMany: { date: { notIn: days.map((day) => day.date) } },
            create: days.filter((day) => !existingDates.has(day.date)),
          },
        },
      });
    });
    revalidatePath("/dashboard");
    redirect("/trips/" + existing.id);
  }
  const trip = await db.trip.create({
    data: {
      ...data,
      userId: user.id,
      checklist: { create: suggestions(days.length, data.style) },
      days: { create: days },
    },
  });
  revalidatePath("/dashboard");
  redirect("/trips/" + trip.id);
}
export async function favorite(destinationId: string) {
  const user = await requireUser();
  const destination = await db.destination.findUnique({
    where: { id: destinationId },
  });
  if (!destination) return;
  const key = { userId: user.id, destinationId };
  await db.$transaction(async (tx) => {
    if (
      await tx.favoriteDestination.findUnique({
        where: { userId_destinationId: key },
      })
    )
      await tx.favoriteDestination.delete({
        where: { userId_destinationId: key },
      });
    else await tx.favoriteDestination.create({ data: key });
  });
  revalidatePath("/dashboard");
  revalidatePath("/destinations/" + destinationId);
}
const idField = z.string().min(1).max(80);
const expense = z.object({
  title: text(120),
  category: z.enum(expenseCategories),
  amount: amount.gt(0),
  kind: z.enum(["Planned", "Actual"]),
});
const item = z.object({
  title: text(120),
  category: z.enum(checklistCategories),
});
const activity = z.object({
  title: text(120),
  period: z.enum(periods),
  duration: z.coerce.number().int().min(1).max(1440),
  transportation: text(120),
  notes,
  latitude: z.union([
    z.literal("").transform(() => null),
    coordinates.shape.latitude,
  ]),
  longitude: z.union([
    z.literal("").transform(() => null),
    coordinates.shape.longitude,
  ]),
  estimate: z.union([z.literal("").transform(() => null), amount]),
  dayId: idField,
});
const place = coordinates.extend({ title: text(120), category: text(50) });
const mutation = z.discriminatedUnion("operation", [
  expense.extend({ operation: z.literal("expense"), id: idField.optional() }),
  item.extend({ operation: z.literal("item"), id: idField.optional() }),
  activity.extend({ operation: z.literal("activity"), id: idField.optional() }),
  place.extend({ operation: z.literal("place") }),
  z.object({
    operation: z.enum([
      "deleteExpense",
      "deleteItem",
      "toggleItem",
      "deleteActivity",
      "toggleActivity",
      "moveUp",
      "moveDown",
      "deletePlace",
    ]),
    id: idField,
  }),
  z.object({ operation: z.literal("dayNotes"), id: idField, notes }),
  z.object({ operation: z.enum(["regenerate", "deleteTrip"]) }),
]);
export async function mutateTrip(
  tripId: string,
  _: Result,
  form: FormData,
): Promise<Result> {
  const user = await requireUser();
  const trip = await db.trip.findFirst({
    where: { id: tripId, userId: user.id },
  });
  if (!trip) return failure("Trip unavailable.");
  if (!allow("trip:" + user.id, 100))
    return failure("Too many changes. Try again shortly.");
  const input = mutation.safeParse(values(form));
  if (!input.success) return failure("Check the fields and try again.");
  const data = input.data;
  if (data.operation === "deleteTrip") {
    await db.trip.delete({ where: { id: trip.id } });
    revalidatePath("/dashboard");
    redirect("/dashboard");
  }
  const nearby =
    data.operation === "regenerate"
      ? await attractions(trip.latitude, trip.longitude).catch(() => [])
      : [];
  try {
    const changed = await db.$transaction(async (tx) => {
      if (data.operation === "regenerate") {
        const days = itinerary(trip, nearby);
        for (const day of days) {
          const record = await tx.itineraryDay.upsert({
            where: { tripId_date: { tripId, date: day.date } },
            create: { tripId, date: day.date },
            update: {},
          });
          await tx.activity.deleteMany({ where: { dayId: record.id } });
          await tx.activity.createMany({
            data: day.activities.map((activity) => ({
              ...activity,
              dayId: record.id,
            })),
          });
        }
        return true;
      }
      if (data.operation === "expense") {
        const fields = {
          title: data.title,
          category: data.category,
          amount: minor(data.amount, trip.currency),
          actual: data.kind === "Actual",
        };
        if (!fields.amount) return false;
        return data.id
          ? (
              await tx.expense.updateMany({
                where: { id: data.id, tripId },
                data: fields,
              })
            ).count > 0
          : !!(await tx.expense.create({ data: { ...fields, tripId } }));
      }
      if (data.operation === "item") {
        const fields = { title: data.title, category: data.category };
        return data.id
          ? (
              await tx.checklistItem.updateMany({
                where: { id: data.id, tripId },
                data: fields,
              })
            ).count > 0
          : !!(await tx.checklistItem.create({ data: { ...fields, tripId } }));
      }
      if (data.operation === "place") {
        const { operation: _, ...fields } = data;
        void _;
        return !!(await tx.savedPlace.create({ data: { ...fields, tripId } }));
      }
      if (data.operation === "activity") {
        if ((data.latitude === null) !== (data.longitude === null))
          return false;
        const target = await tx.itineraryDay.findFirst({
          where: { id: data.dayId, tripId },
        });
        if (!target) return false;
        const existing = data.id
          ? await tx.activity.findFirst({
              where: { id: data.id, day: { tripId } },
            })
          : null;
        if (data.id && !existing) return false;
        const last = await tx.activity.aggregate({
          where: { dayId: target.id },
          _max: { position: true },
        });
        const fields = {
          dayId: target.id,
          title: data.title,
          period: data.period,
          duration: data.duration,
          transportation: data.transportation,
          notes: data.notes,
          latitude: data.latitude,
          longitude: data.longitude,
          estimate:
            data.estimate === null ? null : minor(data.estimate, trip.currency),
          position:
            existing?.dayId === target.id
              ? existing.position
              : (last._max.position ?? -1) + 1,
        };
        return existing
          ? !!(await tx.activity.update({
              where: { id: existing.id },
              data: fields,
            }))
          : !!(await tx.activity.create({ data: fields }));
      }
      if (data.operation === "dayNotes")
        return (
          (
            await tx.itineraryDay.updateMany({
              where: { id: data.id, tripId },
              data: { notes: data.notes },
            })
          ).count > 0
        );
      if (!("id" in data)) return false;
      if (data.operation === "deleteExpense")
        return (
          (await tx.expense.deleteMany({ where: { id: data.id, tripId } }))
            .count > 0
        );
      if (data.operation === "deletePlace")
        return (
          (await tx.savedPlace.deleteMany({ where: { id: data.id, tripId } }))
            .count > 0
        );
      if (data.operation === "deleteItem")
        return (
          (
            await tx.checklistItem.deleteMany({
              where: { id: data.id, tripId },
            })
          ).count > 0
        );
      if (data.operation === "toggleItem") {
        const item = await tx.checklistItem.findFirst({
          where: { id: data.id, tripId },
        });
        return item
          ? !!(await tx.checklistItem.update({
              where: { id: item.id },
              data: { completed: !item.completed },
            }))
          : false;
      }
      const activity = await tx.activity.findFirst({
        where: { id: data.id, day: { tripId } },
      });
      if (!activity) return false;
      if (data.operation === "deleteActivity")
        return !!(await tx.activity.delete({ where: { id: activity.id } }));
      if (data.operation === "toggleActivity")
        return !!(await tx.activity.update({
          where: { id: activity.id },
          data: { completed: !activity.completed },
        }));
      const up = data.operation === "moveUp";
      const neighbor = await tx.activity.findFirst({
        where: {
          dayId: activity.dayId,
          position: up ? { lt: activity.position } : { gt: activity.position },
        },
        orderBy: { position: up ? "desc" : "asc" },
      });
      if (!neighbor) return false;
      await tx.activity.update({
        where: { id: neighbor.id },
        data: { position: activity.position },
      });
      await tx.activity.update({
        where: { id: activity.id },
        data: { position: neighbor.position },
      });
      return true;
    });
    if (!changed) return failure("This change could not be applied.");
  } catch {
    return failure("The change could not be saved. Try again.");
  }
  revalidatePath("/trips/" + tripId);
  revalidatePath("/dashboard");
  return success("Saved.");
}
