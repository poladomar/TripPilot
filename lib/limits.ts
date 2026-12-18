import { isIP } from "node:net";

const capacity = 5000;
const windows = new Map<string, { count: number; until: number }>();

export function rateLimit(
  key: string,
  limit: number,
  windowMs = 60_000,
  now = Date.now(),
) {
  const entry = windows.get(key);
  if (entry && entry.until > now) {
    if (entry.count < limit) {
      entry.count++;
      return { allowed: true, retryAfter: 0 };
    }
    return {
      allowed: false,
      retryAfter: Math.max(1, Math.ceil((entry.until - now) / 1000)),
    };
  }
  if (windows.size >= capacity) {
    for (const [id, value] of windows)
      if (value.until <= now) windows.delete(id);
    if (windows.size >= capacity) return { allowed: false, retryAfter: 60 };
  }
  windows.set(key, { count: 1, until: now + windowMs });
  return { allowed: true, retryAfter: 0 };
}

export const allow = (key: string, limit: number, duration?: number) =>
  rateLimit(key, limit, duration).allowed;

export function clientKey(
  headers: Pick<Headers, "get">,
  trustedHops = Number(process.env.TRUST_PROXY_HOPS ?? 0),
) {
  if (!Number.isInteger(trustedHops) || trustedHops < 1 || trustedHops > 8)
    return "direct";
  const chain = (headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((ip) => ip.trim());
  const candidate = chain.at(-trustedHops);
  return candidate && isIP(candidate) ? candidate.toLowerCase() : "direct";
}
