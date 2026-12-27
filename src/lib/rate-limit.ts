import { createHmac } from "node:crypto";
import { incrementRateLimit } from "./db/queries";
import { AppError } from "./errors";
import { LIMITS } from "./limits";

export interface RateStore {
  /** Adds one to the counter for this key and window; returns the new count. */
  increment(key: string, windowStart: Date): Promise<number>;
}

const dbStore: RateStore = { increment: incrementRateLimit };

export const GLOBAL_KEY = "global";
const SESSION_PER_IP_MAX = 20;

/** Start of the current fixed window for this IP (aligned to the epoch). */
function ipWindowStart(now: Date): Date {
  const size = LIMITS.aiWindowMinutes * 60_000;
  return new Date(Math.floor(now.getTime() / size) * size);
}

/** Start of the current UTC day. */
function dayStart(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

/**
 * True when this AI request is allowed: at most 10 per 10 minutes per IP and
 * 200 per day overall. Requests an IP limit refuses do not use global quota.
 */
export async function checkRateLimit(
  ipHash: string,
  store: RateStore = dbStore,
  now: Date = new Date(),
): Promise<boolean> {
  const ipCount = await store.increment(ipHash, ipWindowStart(now));
  if (ipCount > LIMITS.aiPerIpPerWindow) return false;
  const globalCount = await store.increment(GLOBAL_KEY, dayStart(now));
  return globalCount <= LIMITS.aiGlobalPerDay;
}

/**
 * Prefer x-vercel-forwarded-for (platform-verified on Vercel), then x-real-ip,
 * then the first entry of x-forwarded-for (overwritten at the Vercel edge;
 * untrusted if deployed behind a proxy that appends client headers).
 */
export function getClientIp(req: Request): string {
  const vercelForwarded = req.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  if (vercelForwarded) return vercelForwarded;
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || "unknown";
}

function defaultIpHashSecret(): string {
  const ipSecret = process.env.IP_HASH_SECRET;
  if (ipSecret && ipSecret.length >= 32) return ipSecret;
  return process.env.COOKIE_SECRET ?? "";
}

/** Only a domain-separated keyed hash of the IP is ever stored. */
export function hashIp(ip: string, secret: string = defaultIpHashSecret()): string {
  if (secret.length < 32) throw new Error("IP_HASH_SECRET or COOKIE_SECRET must be set to at least 32 characters");
  return createHmac("sha256", secret).update(`cue-ip-hash:${ip}`).digest("hex");
}

/** For AI routes: throws RATE_LIMITED when the caller is over a limit. */
export async function enforceRateLimit(req: Request): Promise<void> {
  const allowed = await checkRateLimit(hashIp(getClientIp(req)));
  if (!allowed) throw new AppError("RATE_LIMITED", "Too many requests. Try again in a few minutes.");
}

/** For session minting: throws RATE_LIMITED when an IP creates too many workspaces. */
export async function enforceSessionRateLimit(req: Request): Promise<void> {
  const ipHash = hashIp(getClientIp(req));
  const count = await incrementRateLimit(`session:${ipHash}`, ipWindowStart(new Date()));
  if (count > SESSION_PER_IP_MAX) {
    throw new AppError("RATE_LIMITED", "Too many requests. Try again in a few minutes.");
  }
}
