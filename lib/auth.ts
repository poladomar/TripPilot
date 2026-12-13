import {
  createHash,
  randomBytes,
  scrypt as derive,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
const scrypt = promisify(derive);
const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
const cookieName = "trippilot_session";
const sessionAge = 60 * 60 * 24 * 14;
export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = (await scrypt(password, salt, 64)) as Buffer;
  return salt + ":" + hash.toString("hex");
}
export async function verifyPassword(password: string, encoded: string) {
  const [salt, hash] = encoded.split(":");
  if (!salt || !hash || hash.length !== 128) return false;
  return timingSafeEqual(
    (await scrypt(password, salt, 64)) as Buffer,
    Buffer.from(hash, "hex"),
  );
}
export async function startSession(userId: string) {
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
export async function currentUser() {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({
    where: { token: digest(token) },
    include: {
      user: {
        select: { id: true, name: true, email: true, preferences: true },
      },
    },
  });
  return session && session.expiresAt.getTime() > Date.now()
    ? session.user
    : null;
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
const windows = new Map<string, { count: number; until: number }>();
export function allow(key: string, limit: number, duration = 60000) {
  const now = Date.now();
  if (windows.size >= 5000)
    for (const [id, value] of windows)
      if (value.until <= now) windows.delete(id);
  const entry = windows.get(key);
  if (!entry || entry.until <= now) {
    if (!entry && windows.size >= 10000) return false;
    windows.set(key, { count: 1, until: now + duration });
    return true;
  }
  return ++entry.count <= limit;
}
