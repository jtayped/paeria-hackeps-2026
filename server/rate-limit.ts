import { getConnInfo } from "@hono/node-server/conninfo";
import type { Context, MiddlewareHandler } from "hono";

interface Window {
  start: number;
  count: number;
}

/** Fixed-window counters keyed by any string. Expired windows are swept as new requests arrive. */
export class FixedWindow {
  private windows = new Map<string, Window>();

  constructor(
    readonly max: number,
    readonly windowMs: number,
  ) {}

  /** Counts one hit for `key`; returns the seconds to wait when it's over the limit, or 0 when allowed. */
  hit(key: string, now = Date.now()): number {
    if (this.windows.size > 10_000) this.sweep(now);
    const w = this.windows.get(key);
    if (!w || now - w.start >= this.windowMs) {
      this.windows.set(key, { start: now, count: 1 });
      return 0;
    }
    if (w.count >= this.max) return Math.ceil((w.start + this.windowMs - now) / 1000);
    w.count++;
    return 0;
  }

  private sweep(now: number) {
    for (const [k, w] of this.windows) if (now - w.start >= this.windowMs) this.windows.delete(k);
  }
}

/**
 * The client's address: Cloudflare's header in production, the proxy's forwarded-for behind Coolify, the socket
 * otherwise. Headers can be forged by a client reaching the origin directly, which is why a global cap sits on top.
 */
export function clientIp(c: Context): string {
  const forwarded = c.req.header("cf-connecting-ip") ?? c.req.header("x-forwarded-for")?.split(",")[0]?.trim();
  if (forwarded) return forwarded;
  try {
    return getConnInfo(c).remote.address ?? "unknown";
  } catch {
    return "unknown";
  }
}

/** Every model call costs money and the URL is public, so each address and the whole server get a ceiling. */
export function rateLimit(limits: { perIp: FixedWindow[]; global: FixedWindow }, ipOf = clientIp): MiddlewareHandler {
  return async (c, next) => {
    const ip = ipOf(c);
    const wait = Math.max(...limits.perIp.map((l) => l.hit(ip)), limits.global.hit("all"));
    if (wait > 0) {
      c.header("Retry-After", String(wait));
      return c.json({ error: "rate_limited" }, 429);
    }
    await next();
  };
}
