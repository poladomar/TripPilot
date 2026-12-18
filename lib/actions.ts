"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "./db";
import catalog from "./catalog.json";
import {
  currentSession,
  digest,
  endSession,
  fallbackPasswordHash,
  hashPassword,
  passwordNeedsUpgrade,
  requireUser,
  startSession,
  verifyPassword,
} from "./auth";
import { allow, clientKey } from "./limits";
import { coordinates, exchange } from "./services";
import { changedDestination } from "./city-search";
import { allocationCategories, convertMinor, toMinor } from "./money";
import { paces, parseMinute, retime, scheduledStart } from "./schedule";
import { createDays, planTrip } from "./trip-plan";
import { conversionQuote } from "./trip-edit";
import { optimizeStops, routeModes } from "./routing";
import { changeRevision, recordUndo, undoItinerary } from "./trip-undo";
import {
  checklistCategories,
  currencies,
  expenseCategories,
  interests,
  dates,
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
const idField = z.string().min(1).max(80);
const notes = z.string().trim().max(2000);
const amount = z.coerce.number().finite().min(0).max(10000000);
const password = z.string().min(10).max(128);
const email = z
  .email()
  .max(254)
  .transform((v) => v.toLowerCase());
async function authLimit() {
  return (
    allow("auth:client:" + clientKey(await headers()), 30) &&
    allow("auth:all", 120)
  );
}
export async function register(_: Result, form: FormData): Promise<Result> {
  if (!(await authLimit()))
    return failure("Too many attempts. Try again shortly.");
  const input = z
    .object({ name: text(80), email, password })
    .safeParse(values(form));
  if (!input.success)
    return failure(
      "Enter a name, valid email and a password of 10–128 characters.",
    );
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
  if (!(await startSession(user.id, user.password)))
    return failure("Log in to finish opening your account.");
  redirect("/dashboard");
}
export async function login(_: Result, form: FormData): Promise<Result> {
  const input = z
    .object({ email, password: z.string().min(1).max(128) })
    .safeParse(values(form));
  if (!(await authLimit()) || !input.success)
    return failure("Check your credentials or try again shortly.");
  if (!allow("auth:login:" + digest(input.data.email), 10))
    return failure("Check your credentials or try again shortly.");
  const user = await db.user.findUnique({ where: { email: input.data.email } });
  const valid = await verifyPassword(
    input.data.password,
    user?.password ?? fallbackPasswordHash,
  );
  if (!user || !valid) return failure("Email or password is incorrect.");
  const upgradedHash = passwordNeedsUpgrade(user.password)
    ? await hashPassword(input.data.password)
    : undefined;
  if (!(await startSession(user.id, user.password, upgradedHash)))
    return failure("Email or password is incorrect.");
  redirect("/dashboard");
}
export async function logout() {
  await endSession();
  redirect("/");
}
export async function revokeSession(
  _: Result,
  form: FormData,
): Promise<Result> {
  const session = await currentSession();
  if (!session) return failure("Your session has expired. Log in again.");
  if (!allow("sessions:" + session.userId, 20))
    return failure("Too many session changes. Try again shortly.");
  const id = z.string().min(1).max(80).safeParse(form.get("sessionId"));
  if (!id.success) return failure("Choose a session to revoke.");
  if (id.data === "all") {
    await db.session.deleteMany({ where: { userId: session.userId } });
    await endSession();
    redirect("/login");
  }
  const removed = await db.session.deleteMany({
    where: { id: id.data, userId: session.userId },
  });
  if (id.data === session.id && removed.count) {
    await endSession();
    redirect("/login");
  }
  revalidatePath("/dashboard/profile");
  return removed.count
    ? success("Session revoked.")
    : failure("Session unavailable.");
}
export async function profile(_: Result, form: FormData): Promise<Result> {
  const user = await requireUser();
  const input = z
    .object({
      name: text(80),
      currency: z.enum(currencies),
      timeZone: z
        .string()
        .max(80)
        .refine((value) => {
          try {
            return Boolean(new Intl.DateTimeFormat("en", { timeZone: value }));
          } catch {
            return false;
          }
        })
        .default("Europe/Riga"),
    })
    .safeParse(values(form));
  if (!input.success) return failure("Check your name and preferred currency.");
  await db.user.update({
    where: { id: user.id },
    data: {
      name: input.data.name,
      preferences: {
        upsert: {
          create: {
            currency: input.data.currency,
            timeZone: input.data.timeZone,
          },
          update: {
            currency: input.data.currency,
            timeZone: input.data.timeZone,
          },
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
  const record = await db.user.findUnique({
    where: { id: user.id },
    select: { password: true },
  });
  if (!record || !(await verifyPassword(input.data.current, record.password)))
    return failure("Current password is incorrect.");
  const verified = { id: user.id, password: record.password };
  if (input.data.operation === "delete") {
    if (input.data.confirm !== "DELETE")
      return failure("Type DELETE to confirm.");
    const removed = await db.user.deleteMany({ where: verified });
    if (!removed.count) return failure("Current password is incorrect.");
    await endSession();
    redirect("/");
  }
  const next = password.safeParse(input.data.password);
  if (!next.success) return failure("Use a password of 10–128 characters.");
  const hashed = await hashPassword(next.data);
  const changed = await db.$transaction(async (tx) => {
    const updated = await tx.user.updateMany({
      where: verified,
      data: { password: hashed },
    });
    if (!updated.count) return false;
    await tx.session.deleteMany({ where: { userId: user.id } });
    return true;
  });
  if (!changed) return failure("Current password is incorrect.");
  if (!(await startSession(user.id, hashed))) {
    await endSession();
    redirect("/login");
  }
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
  pace: z.enum(paces).default("Balanced"),
});
export async function saveTrip(
  id: string | null,
  _: Result,
  form: FormData,
): Promise<Result> {
  const user = await requireUser();
  if (id !== null && !idField.safeParse(id).success)
    return failure("Trip unavailable.");
  if (!allow("trip-planning:" + user.id, 12))
    return failure("Too many trip saves. Try again shortly.");
  const existing = id
    ? await db.trip.findFirst({
        where: { id, userId: user.id },
        include: {
          days: {
            include: { activities: { orderBy: { position: "asc" } } },
            orderBy: { date: "asc" },
          },
          expenses: true,
          places: true,
        },
      })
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
  const data = {
    ...input.data,
    budget: toMinor(
      input.data.budget,
      existing?.currency ?? input.data.currency,
    ),
    interests: [...new Set(selected.data)].join(","),
  };
  const calendar = dates(data.startDate, data.endDate);
  const destinationChanged = existing
    ? changedDestination(existing, data)
    : false;
  const destinationChoice = form.get("destinationChoice");
  if (
    destinationChanged &&
    !["regenerate", "keep"].includes(String(destinationChoice))
  ) {
    return failure(
      "Choose how to handle the itinerary for your new destination.",
    );
  }
  const regenerate = destinationChanged && destinationChoice === "regenerate";
  const removed =
    existing?.days.filter((day) => !calendar.includes(day.date)) ?? [];
  const removedContent = removed.some(
    (day) => day.notes || day.activities.length,
  );
  const removal = form.get("removeDates");
  const moveTo = String(form.get("moveTo") ?? "");
  if (removedContent && !["discard", "move"].includes(String(removal)))
    return failure(
      "Review the removed days and choose what to do with their activities.",
    );
  if (removal === "move" && !calendar.includes(moveTo))
    return failure("Choose a trip date to receive the moved activities.");
  const currencyChanged = existing && data.currency !== existing.currency;
  let quote: Awaited<ReturnType<typeof conversionQuote>> | undefined;
  if (currencyChanged) {
    if (form.get("confirmConversion") !== "on")
      return failure("Confirm the currency conversion preview.");
    try {
      quote = await conversionQuote(
        existing.currency,
        data.currency,
        existing.expenses,
      );
      if (quote.stamp !== form.get("conversionStamp"))
        return failure(
          "The reference rate changed. Refresh the conversion preview before saving.",
        );
      data.budget = convertMinor(
        data.budget,
        existing.currency,
        data.currency,
        quote.rate,
      );
    } catch {
      return failure(
        "Currency conversion is unavailable. The trip and all amounts were kept.",
      );
    }
  }
  if (existing && String(existing.revision) !== form.get("editRevision"))
    return failure(
      "The trip changed in another window. Reload the edit page before saving.",
    );
  const retained = new Set(existing?.days.map((day) => day.date));
  const createsDays = calendar.some((day) => !retained.has(day));
  const plan =
    !existing || createsDays || regenerate
      ? await planTrip(
          data,
          destinationChanged
            ? undefined
            : existing?.places.find(
                (place) => place.category === "Accommodation",
              ),
          !regenerate
            ? existing?.days
                .filter((day) => calendar.includes(day.date))
                .flatMap((day) =>
                  day.activities
                    .filter((item) => item.sourceName)
                    .map((item) => item.title),
                )
            : undefined,
        )
      : null;
  if (existing) {
    try {
      const saved = await db.$transaction(
        async (tx) => {
          const claimed = await tx.trip.updateMany({
            where: {
              id: existing.id,
              userId: user.id,
              revision: existing.revision,
            },
            data: {
              ...data,
              revision: { increment: 1 },
              timeZone:
                plan?.timeZone ??
                (destinationChanged ? null : existing.timeZone),
            },
          });
          if (!claimed.count) return false;
          if (quote) {
            for (const { id, title, before, ...converted } of quote.expenses) {
              void title;
              void before;
              await tx.expense.update({ where: { id }, data: converted });
            }
            for (const activity of existing.days.flatMap(
              (day) => day.activities,
            ))
              if (activity.estimate !== null) {
                await tx.activity.update({
                  where: { id: activity.id },
                  data: {
                    estimate: convertMinor(
                      activity.estimate,
                      existing.currency,
                      data.currency,
                      quote.rate,
                    ),
                  },
                });
              }
          }
          for (const day of plan?.days ?? []) {
            if (!retained.has(day.date)) {
              await tx.itineraryDay.create({
                data: { tripId: existing.id, ...createDays([day])[0] },
              });
            } else if (regenerate) {
              const target = existing.days.find(
                (record) => record.date === day.date,
              )!;
              await tx.activity.deleteMany({ where: { dayId: target.id } });
              await tx.activity.createMany({
                data: day.activities.map((item) => ({
                  ...item,
                  dayId: target.id,
                })),
              });
            }
          }
          if (destinationChanged && !regenerate)
            await tx.activity.updateMany({
              where: {
                day: {
                  tripId: existing.id,
                  date: { in: existing.days.map((day) => day.date) },
                },
                plannedFor: null,
              },
              data: { plannedFor: existing.destination },
            });
          if (removal === "move" && removed.length) {
            const target = await tx.itineraryDay.findUniqueOrThrow({
              where: { tripId_date: { tripId: existing.id, date: moveTo } },
            });
            const cursor = await tx.activity.aggregate({
              where: { dayId: target.id },
              _max: { position: true },
            });
            let position = (cursor._max.position ?? -1) + 1;
            for (const activity of removed.flatMap((day) => day.activities))
              await tx.activity.update({
                where: { id: activity.id },
                data: {
                  dayId: target.id,
                  position: position++,
                  ...(destinationChanged
                    ? {
                        plannedFor: activity.plannedFor ?? existing.destination,
                      }
                    : {}),
                },
              });
          }
          await tx.itineraryDay.deleteMany({
            where: { tripId: existing.id, date: { notIn: calendar } },
          });
          return true;
        },
        { timeout: 10000 },
      );
      if (!saved)
        return failure(
          "The trip changed in another window. Reload the edit page before saving.",
        );
    } catch {
      return failure(
        "The trip could not be saved. Your previous plan was kept.",
      );
    }
    revalidatePath("/dashboard");
    redirect("/trips/" + existing.id);
  }
  if (!plan) return failure("The itinerary could not be prepared.");
  const trip = await db.trip.create({
    data: {
      ...data,
      userId: user.id,
      timeZone: plan.timeZone,
      checklist: {
        create: [
          ...suggestions(calendar.length, data.style),
          ...plan.packing.map((title) => ({
            title,
            category: "Travel essentials",
          })),
        ],
      },
      days: { create: createDays(plan.days) },
    },
  });
  revalidatePath("/dashboard");
  redirect("/trips/" + trip.id);
}
export async function favorite(destinationId: string) {
  const user = await requireUser();
  const city = catalog.find((entry) => entry.id === destinationId);
  if (!city || !allow("favorite:" + user.id, 30)) return;
  const { photoSource, ...destination } = city;
  void photoSource;
  const key = { userId: user.id, destinationId };
  await db.$transaction(async (tx) => {
    await tx.destination.upsert({
      where: { id: destinationId },
      create: destination,
      update: {},
    });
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
const expense = z.object({
  title: text(120),
  category: z.enum(expenseCategories),
  amount: amount.gt(0),
  kind: z.enum(["Planned", "Actual"]),
  spentOn: z.union([z.literal(""), date]).optional(),
  notes: notes.default(""),
  originalCurrency: z.enum(currencies).optional(),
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
  startTime: z
    .union([
      z.literal(""),
      z.string().refine((value) => parseMinute(value) !== null),
    ])
    .optional(),
  category: z.string().trim().max(80).optional(),
  fixedTime: z.literal("on").optional(),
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
      "toggleLock",
      "duplicateActivity",
      "deletePlace",
    ]),
    id: idField,
  }),
  z.object({ operation: z.literal("dayNotes"), id: idField, notes }),
  z.object({
    operation: z.literal("regenerate"),
    id: idField.optional(),
    replaceManual: z.literal("on").optional(),
  }),
  z.object({
    operation: z.literal("reorderActivity"),
    id: idField,
    dayId: idField,
    before: idField.optional(),
    revision: z.coerce.number().int().min(0),
  }),
  z.object({
    operation: z.literal("optimizeRoute"),
    id: idField,
    mode: z.enum(routeModes),
    revision: z.coerce.number().int().min(0),
  }),
  z.object({ operation: z.literal("setBudget"), budget: amount }),
  z.object({ operation: z.literal("allocation") }),
  z.object({
    operation: z.enum([
      "undoItinerary",
      "archiveTrip",
      "restoreTrip",
      "deleteTrip",
    ]),
  }),
]);
export async function mutateTrip(
  tripId: string,
  _: Result,
  form: FormData,
): Promise<Result> {
  const user = await requireUser();
  if (!idField.safeParse(tripId).success) return failure("Trip unavailable.");
  if (!allow("trip:" + user.id, 100))
    return failure("Too many changes. Try again shortly.");
  const ownerTrip = { id: tripId, userId: user.id };
  const trip = await db.trip.findFirst({
    where: ownerTrip,
  });
  if (!trip) return failure("Trip unavailable.");
  const input = mutation.safeParse(values(form));
  if (!input.success) return failure("Check the fields and try again.");
  const data = input.data;
  const allocation =
    data.operation === "allocation"
      ? z
          .array(z.coerce.number().int().min(0).max(100))
          .safeParse(
            allocationCategories.map(
              (_, index) => form.get("allocation-" + index) ?? "invalid",
            ),
          )
      : undefined;
  if (
    allocation &&
    (!allocation.success ||
      allocation.data.reduce((sum, percent) => sum + percent, 0) !== 100)
  )
    return failure(
      "Allocation percentages must be whole numbers that add up to 100.",
    );
  if (data.operation === "deleteTrip") {
    const removed = await db.trip.deleteMany({ where: ownerTrip });
    if (!removed.count) return failure("Trip unavailable.");
    revalidatePath("/dashboard");
    redirect("/dashboard");
  }
  const regeneration =
    data.operation === "regenerate"
      ? await db.itineraryDay.findMany({
          where: { tripId, ...(data.id ? { id: data.id } : {}) },
          include: { activities: true },
          orderBy: { date: "asc" },
        })
      : null;
  if (regeneration && !regeneration.length)
    return failure("Itinerary day unavailable.");
  const newPlan =
    regeneration && data.operation === "regenerate"
      ? await planTrip(
          {
            ...trip,
            startDate: regeneration[0].date,
            endDate: regeneration.at(-1)!.date,
          },
          (await db.savedPlace.findFirst({
            where: { tripId, category: "Accommodation" },
          })) ?? undefined,
          (
            await db.activity.findMany({
              where: {
                day: { tripId },
                OR: [
                  { dayId: { notIn: regeneration.map((day) => day.id) } },
                  { locked: true },
                  ...(!data.replaceManual
                    ? [{ origin: { not: "generated" } }]
                    : []),
                ],
              },
              select: { title: true },
            })
          ).map((entry) => entry.title),
        )
      : null;
  let expenseConversion:
    | {
        amount: number;
        originalAmount: number;
        originalCurrency: string;
        exchangeRate: string | null;
        exchangeDate: string | null;
      }
    | undefined;
  if (data.operation === "expense") {
    try {
      const originalCurrency = data.originalCurrency ?? trip.currency;
      const originalAmount = toMinor(data.amount, originalCurrency);
      const previous = data.id
        ? await db.expense.findFirst({ where: { id: data.id, tripId } })
        : null;
      if (data.id && !previous) return failure("Expense unavailable.");
      if (
        previous &&
        originalAmount === previous.originalAmount &&
        originalCurrency === previous.originalCurrency
      ) {
        expenseConversion = {
          amount: previous.amount,
          originalAmount,
          originalCurrency,
          exchangeRate: previous.exchangeRate,
          exchangeDate: previous.exchangeDate,
        };
      } else {
        const quote =
          originalCurrency === trip.currency
            ? null
            : await exchange(originalCurrency, trip.currency);
        expenseConversion = {
          amount: quote
            ? convertMinor(
                originalAmount,
                originalCurrency,
                trip.currency,
                quote.rate,
              )
            : originalAmount,
          originalAmount,
          originalCurrency,
          exchangeRate: quote ? String(quote.rate) : null,
          exchangeDate: quote?.date ?? null,
        };
      }
    } catch {
      return failure(
        "The amount or exchange rate is unavailable. The expense was kept.",
      );
    }
  }
  try {
    const changed = await db.$transaction(
      async (tx) => {
        const owned = await tx.trip.findUnique({
          where: ownerTrip,
          select: { id: true },
        });
        if (!owned) return false;
        if (data.operation === "setBudget") {
          await changeRevision(tx, trip);
          await tx.trip.update({
            where: { id: tripId },
            data: { budget: toMinor(data.budget, trip.currency) },
          });
          return true;
        }
        if (allocation?.success) {
          await tx.budgetAllocation.deleteMany({ where: { tripId } });
          await tx.budgetAllocation.createMany({
            data: allocationCategories.map((category, index) => ({
              tripId,
              category,
              percent: allocation.data[index],
            })),
          });
          return true;
        }
        if (data.operation === "undoItinerary") return undoItinerary(tx, trip);
        if (
          data.operation === "archiveTrip" ||
          data.operation === "restoreTrip"
        ) {
          await tx.trip.update({
            where: { id: tripId },
            data: {
              archivedAt: data.operation === "archiveTrip" ? new Date() : null,
            },
          });
          return true;
        }
        if (data.operation === "regenerate" && regeneration && newPlan) {
          await recordUndo(
            tx,
            trip,
            regeneration.map((day) => day.id),
          );
          for (const day of regeneration) {
            const protectedItems = day.activities.filter(
              (item) =>
                item.locked ||
                (!data.replaceManual && item.origin !== "generated"),
            );
            const protectedIds = protectedItems.map((item) => item.id);
            await tx.activity.deleteMany({
              where: { dayId: day.id, id: { notIn: protectedIds } },
            });
            const generated = (
              newPlan.days.find((item) => item.date === day.date)?.activities ??
              []
            ).filter(
              (item) =>
                !protectedItems.some((saved) => {
                  const start = scheduledStart(saved);
                  return (
                    item.title.toLowerCase() === saved.title.toLowerCase() ||
                    (item.startMinute < start + saved.duration &&
                      start < item.startMinute + item.duration)
                  );
                }),
            );
            const ordered = [
              ...protectedItems.map((item) => ({
                start: scheduledStart(item),
                existing: item.id,
              })),
              ...generated.map((item) => ({ start: item.startMinute, item })),
            ].sort((a, b) => a.start - b.start);
            for (const [position, row] of ordered.entries()) {
              if ("existing" in row)
                await tx.activity.update({
                  where: { id: row.existing },
                  data: { position },
                });
              else
                await tx.activity.create({
                  data: { ...row.item, position, dayId: day.id },
                });
            }
          }
          return true;
        }
        if (data.operation === "expense" && expenseConversion) {
          if (!expenseConversion.amount) return false;
          const fields = {
            title: data.title,
            category: data.category,
            ...expenseConversion,
            spentOn: data.spentOn || null,
            notes: data.notes,
            actual: data.kind === "Actual",
          };
          if (data.id) {
            const updated = await tx.expense.updateMany({
              where: { id: data.id, tripId },
              data: fields,
            });
            if (!updated.count) return false;
          } else {
            await tx.expense.create({ data: { ...fields, tripId } });
          }
          await changeRevision(tx, trip);
          return true;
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
            : !!(await tx.checklistItem.create({
                data: { ...fields, tripId },
              }));
        }
        if (data.operation === "place") {
          const { operation: _, ...fields } = data;
          void _;
          return !!(await tx.savedPlace.create({
            data: { ...fields, tripId },
          }));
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
          if (existing?.locked && existing.dayId !== target.id) return false;
          await recordUndo(
            tx,
            trip,
            existing && existing.dayId !== target.id
              ? [existing.dayId, target.id]
              : [target.id],
          );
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
            origin: "manual",
            category: data.category || existing?.category || "custom",
            fixedTime: data.fixedTime === "on",
            startMinute:
              data.startTime === undefined
                ? (existing?.startMinute ?? null)
                : parseMinute(data.startTime),
            latitude: data.latitude,
            longitude: data.longitude,
            estimate:
              data.estimate === null
                ? null
                : toMinor(data.estimate, trip.currency),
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
        if (data.operation === "dayNotes") {
          const updated = await tx.itineraryDay.updateMany({
            where: { id: data.id, tripId },
            data: { notes: data.notes },
          });
          if (!updated.count) return false;
          await changeRevision(tx, trip);
          return true;
        }
        if (!("id" in data)) return false;
        if (data.operation === "deleteExpense") {
          const removed = await tx.expense.deleteMany({ where: { id: data.id, tripId } });
          if (!removed.count) return false;
          await changeRevision(tx, trip);
          return true;
        }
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
        if (data.operation === "optimizeRoute") {
          if (data.revision !== trip.revision) return false;
          const day = await tx.itineraryDay.findFirst({
            where: { id: data.id, tripId },
            include: { activities: { orderBy: { position: "asc" } } },
          });
          if (!day) return false;
          const preview = optimizeStops(day.activities, data.mode);
          if (preview.current.km - preview.optimized.km < 0.00001) return false;
          await recordUndo(tx, trip, [day.id]);
          for (const item of retime(preview.order, data.mode))
            await tx.activity.update({
              where: { id: item.id },
              data: { position: item.position, startMinute: item.startMinute },
            });
          return true;
        }
        if (!data.id) return false;
        const activity = await tx.activity.findFirst({
          where: { id: data.id, day: { tripId } },
        });
        if (!activity) return false;
        if (data.operation === "reorderActivity") {
          if (data.revision !== trip.revision || activity.locked) return false;
          const day = await tx.itineraryDay.findFirst({
            where: { id: data.dayId, tripId },
            include: { activities: { orderBy: { position: "asc" } } },
          });
          if (!day || data.before === activity.id) return false;
          const ordered = day.activities.filter(
            (item) => item.id !== activity.id,
          );
          const index = data.before
            ? ordered.findIndex((item) => item.id === data.before)
            : ordered.length;
          if (index < 0) return false;
          ordered.splice(index, 0, activity);
          await recordUndo(
            tx,
            trip,
            day.id === activity.dayId ? [day.id] : [day.id, activity.dayId],
          );
          for (const item of retime(ordered, trip.transportation))
            await tx.activity.update({
              where: { id: item.id },
              data: {
                dayId: day.id,
                position: item.position,
                startMinute: item.startMinute,
              },
            });
          return true;
        }
        if (data.operation === "deleteActivity") {
          if (activity.locked) return false;
          await recordUndo(tx, trip, [activity.dayId]);
          return !!(await tx.activity.delete({ where: { id: activity.id } }));
        }
        if (data.operation === "toggleLock") {
          await recordUndo(tx, trip, [activity.dayId]);
          await tx.activity.update({
            where: { id: activity.id },
            data: { locked: !activity.locked },
          });
          return true;
        }
        if (data.operation === "duplicateActivity") {
          const { id, updatedAt, ...fields } = activity;
          void id;
          void updatedAt;
          const last = await tx.activity.aggregate({
            where: { dayId: activity.dayId },
            _max: { position: true },
          });
          await recordUndo(tx, trip, [activity.dayId]);
          await tx.activity.create({
            data: {
              ...fields,
              origin: "manual",
              title: (fields.title + " (copy)").slice(0, 120),
              position: (last._max.position ?? -1) + 1,
              locked: false,
              fixedTime: false,
              completed: false,
            },
          });
          return true;
        }
        if (data.operation === "toggleActivity") {
          await changeRevision(tx, trip);
          return !!(await tx.activity.update({
            where: { id: activity.id },
            data: { completed: !activity.completed },
          }));
        }
        if (activity.locked || !["moveUp", "moveDown"].includes(data.operation))
          return false;
        const ordered = await tx.activity.findMany({
          where: { dayId: activity.dayId },
          orderBy: { position: "asc" },
        });
        const position = ordered.findIndex((item) => item.id === activity.id);
        const neighbor = position + (data.operation === "moveUp" ? -1 : 1);
        if (!ordered[neighbor] || ordered[neighbor].locked) return false;
        [ordered[position], ordered[neighbor]] = [
          ordered[neighbor],
          ordered[position],
        ];
        await recordUndo(tx, trip, [activity.dayId]);
        for (const item of retime(ordered, trip.transportation))
          await tx.activity.update({
            where: { id: item.id },
            data: { position: item.position, startMinute: item.startMinute },
          });
        return true;
      },
      { timeout: 10000 },
    );
    if (!changed) return failure("This change could not be applied.");
  } catch {
    return failure("The change could not be saved. Try again.");
  }
  revalidatePath("/trips/" + tripId);
  revalidatePath("/dashboard");
  return success("Saved.");
}
