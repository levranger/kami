import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

let client: NeonQueryFunction<false, false> | null = null;

function getClient() {
  if (!client) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL is not set — connect Postgres in the Vercel dashboard (Storage tab).");
    }
    // Never let Next.js cache database calls: neon runs queries over fetch(), and
    // Next 14 can serve a cached response for an identical query body.
    client = neon(connectionString, { fetchOptions: { cache: "no-store" } });
  }
  return client;
}

export const sql: NeonQueryFunction<false, false> = ((...args: Parameters<NeonQueryFunction<false, false>>) =>
  getClient()(...args)) as NeonQueryFunction<false, false>;
