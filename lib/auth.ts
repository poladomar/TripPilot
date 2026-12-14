import {
  createHash,
  randomBytes,
  scrypt as derive,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
const scrypt = promisify(derive);
export const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
const cookieName = "trippilot_session";
const sessionAge = 60 * 60 * 24 * 14;
export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = (await scrypt(password, salt, 64)) as Buffer;
  return salt + ":" + hash.toString("hex");
}
export async function verifyPassword(password: string, encoded: string) {
  if (!/^[\da-f]{32}:[\da-f]{128}$/i.test(encoded)) return false;
  const [salt, hash] = encoded.split(":");
  return timingSafeEqual(
    (await scrypt(password, salt, 64)) as Buffer,
    Buffer.from(hash, "hex"),
  );
}
export async function startSession(userId: string) {
  await db.session.deleteMany({ where: { expiresAt: { lte: new Date() } } });
  const raw = randomBytes(32).toString("base64url");
  await db.session.create({
    data: {
      token: digest(raw),
      userId,
      expiresAt: new Date(Date.now() + sessionAge * 1000),
    },
  });
  (await cookies()).set(cookieName, raw, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.SITE_URL?.startsWith("https://") ?? false,
    maxAge: sessionAge,
  });
}
export const currentSession = cache(async () => {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token || !/^[\w-]{43}$/.test(token)) return null;
  const session = await db.session.findUnique({
    where: { token: digest(token) },
    include: {
      user: {
        select: { id: true, name: true, email: true, preferences: true },
      },
    },
  });
  return session && session.expiresAt.getTime() > Date.now() ? session : null;
});
export async function currentUser() {
  return (await currentSession())?.user ?? null;
}
export async function requireUser() {
  const user = await currentUser();
  if (!user) redirect("/login");
  return user;
}
export async function endSession() {
  const jar = await cookies();
  const token = jar.get(cookieName)?.value;
  if (token) await db.session.deleteMany({ where: { token: digest(token) } });
  jar.delete(cookieName);
}
