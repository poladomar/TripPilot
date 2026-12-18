import {
  createHash,
  randomBytes,
  scrypt as derive,
  timingSafeEqual,
  type ScryptOptions,
} from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
export const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
const cookieName = "trippilot_session";
const sessionAge = 60 * 60 * 24 * 14;
const sessionToken = /^[\w-]{43}$/;
const passwordVersion = "scrypt-v2";
const passwordOptions = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const legacyHash = /^[\da-f]{32}:[\da-f]{128}$/i;
export const fallbackPasswordHash =
  passwordVersion + ":" + "0".repeat(32) + ":" + "0".repeat(128);
export const passwordNeedsUpgrade = (encoded: string) =>
  legacyHash.test(encoded);

function derivePassword(password: string, salt: string, options: ScryptOptions) {
  return new Promise<Buffer>((resolve, reject) => {
    derive(password, salt, 64, options, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = await derivePassword(password, salt, passwordOptions);
  return passwordVersion + ":" + salt + ":" + hash.toString("hex");
}
export async function verifyPassword(password: string, encoded: string) {
  const current = encoded.startsWith(passwordVersion + ":");
  const payload = current ? encoded.slice(passwordVersion.length + 1) : encoded;
  if (!legacyHash.test(payload)) return false;
  const [salt, hash] = payload.split(":");
  const derived = await derivePassword(password, salt, current ? passwordOptions : {});
  return timingSafeEqual(derived, Buffer.from(hash, "hex"));
}
export async function startSession(
  userId: string,
  passwordHash: string,
  upgradedHash?: string,
) {
  const jar = await cookies();
  const previous = jar.get(cookieName)?.value;
  const raw = randomBytes(32).toString("base64url");
  const now = new Date();
  const created = await db.$transaction(async (tx) => {
    // A login must not start a session if its password was changed during verification.
    const verified = { id: userId, password: passwordHash };
    if (upgradedHash) {
      const updated = await tx.user.updateMany({
        where: verified,
        data: { password: upgradedHash },
      });
      if (!updated.count) return false;
    } else {
      const user = await tx.user.findUnique({
        where: verified,
        select: { id: true },
      });
      if (!user) return false;
    }
    await tx.session.deleteMany({
      where: {
        OR: [
          { expiresAt: { lte: now } },
          ...(previous && sessionToken.test(previous) ? [{ token: digest(previous) }] : []),
        ],
      },
    });
    await tx.session.create({
      data: {
        token: digest(raw),
        userId,
        expiresAt: new Date(now.getTime() + sessionAge * 1000),
      },
    });
    return true;
  });
  if (!created) return false;
  jar.set(cookieName, raw, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.SITE_URL?.startsWith("https://") ?? false,
    maxAge: sessionAge,
  });
  return true;
}
export const currentSession = cache(async () => {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token || !sessionToken.test(token)) return null;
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
  if (token && sessionToken.test(token))
    await db.session.deleteMany({ where: { token: digest(token) } });
  jar.delete(cookieName);
}
