// Daily limits for the AI help assistant, counted in the D1 table ai_usage.
// Workers AI's free allowance is 10,000 "neurons" a day; one question here costs roughly 15,
// so these caps keep well inside it even if someone tries to spam the endpoint.

export const AI_LIMITS = {
  perVisitorPerDay: 20,
  sitePerDay: 300,
  keepDays: 7, // older counters are deleted
};

export type Allowance = { ok: true } | { ok: false; reason: "visitor" | "site" };

const isoDay = (d: Date) => d.toISOString().slice(0, 10);

async function sha256Hex(text: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// A key for today's counter that doesn't reveal the IP address.
// Mixing in the date means tomorrow's key for the same visitor looks completely different.
export async function visitorKey(ip: string, day: string): Promise<string> {
  return `ip:${(await sha256Hex(`${day}|${ip}`)).slice(0, 32)}`;
}

// Add one to a counter and return the new total, in a single atomic query
async function bump(db: D1Database, day: string, key: string): Promise<number> {
  const row = await db
    .prepare(
      `INSERT INTO ai_usage (day, key, count) VALUES (?, ?, 1)
       ON CONFLICT (day, key) DO UPDATE SET count = count + 1
       RETURNING count`
    )
    .bind(day, key)
    .first<{ count: number }>();
  return row?.count ?? Infinity; // no row back means something is wrong: refuse rather than allow
}

// Claim one AI answer for this visitor. Checks the visitor's own limit first, so one person
// being refused doesn't use up the whole site's allowance.
export async function claimAiRequest(db: D1Database, ip: string, now = new Date()): Promise<Allowance> {
  const day = isoDay(now);

  const visitorCount = await bump(db, day, await visitorKey(ip, day));
  if (visitorCount > AI_LIMITS.perVisitorPerDay) return { ok: false, reason: "visitor" };

  const siteCount = await bump(db, day, "global");
  if (siteCount === 1) {
    // First question of a new day: tidy away old counters
    const cutoff = isoDay(new Date(now.getTime() - AI_LIMITS.keepDays * 86_400_000));
    await db.prepare("DELETE FROM ai_usage WHERE day < ?").bind(cutoff).run();
  }
  if (siteCount > AI_LIMITS.sitePerDay) return { ok: false, reason: "site" };

  return { ok: true };
}

// Seconds until the counters reset at midnight UTC (for the Retry-After header)
export function secondsUntilReset(now = new Date()): number {
  const midnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return Math.ceil((midnight - now.getTime()) / 1000);
}
