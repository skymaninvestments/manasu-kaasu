import { DurableObject } from "cloudflare:workers";

export type Limits = { perMinute: number; perPerson: number; total: number };
export type Verdict = "ok" | "minute" | "person" | "total";

/** Counts requests so a public link cannot drain the credits. Keeps salted hashes, never addresses. */
export class Usage extends DurableObject {
  private sql: SqlStorage;

  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env as never);
    this.sql = ctx.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS hits (period TEXT, who TEXT, n INTEGER, PRIMARY KEY (period, who))");
  }

  private count(period: string, who: string): number {
    const row = this.sql.exec("SELECT n FROM hits WHERE period = ? AND who = ?", period, who).toArray()[0];
    return row ? Number(row.n) : 0;
  }

  private add(period: string, who: string) {
    this.sql.exec("INSERT INTO hits VALUES (?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1", period, who);
  }

  async take(address: string, limits: Limits): Promise<Verdict> {
    let salt = await this.ctx.storage.get<string>("salt");
    if (!salt) {
      salt = crypto.randomUUID();
      await this.ctx.storage.put("salt", salt);
    }
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(salt + address));
    const who = [...new Uint8Array(digest)].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
    const now = new Date().toISOString();
    const day = now.slice(0, 10);
    const minute = now.slice(0, 16);

    this.sql.exec("DELETE FROM hits WHERE substr(period, 1, 10) < ?", day);
    if (this.count(day, "everyone") >= limits.total) return "total";
    if (this.count(day, who) >= limits.perPerson) return "person";
    if (this.count(minute, who) >= limits.perMinute) return "minute";
    this.add(day, "everyone");
    this.add(day, who);
    this.add(minute, who);
    return "ok";
  }
}
