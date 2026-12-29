import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

declare global {
  var __postgresClient: ReturnType<typeof postgres> | undefined;
  var __drizzleDb: PostgresJsDatabase<typeof schema> | undefined;
}

function getDb(): PostgresJsDatabase<typeof schema> {
  if (globalThis.__drizzleDb) {
    return globalThis.__drizzleDb;
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set. Please configure .env.local with your Supabase Transaction Pooler URL (port 6543)."
    );
  }

  // Wajib { prepare: false } untuk Supabase Transaction Pooler (port 6543) di Vercel Serverless
  const client =
    globalThis.__postgresClient ??
    postgres(connectionString, {
      prepare: false,
      max: process.env.NODE_ENV === "production" ? 5 : 10,
    });

  if (process.env.NODE_ENV !== "production") {
    globalThis.__postgresClient = client;
  }

  const instance = drizzle(client, { schema });
  if (process.env.NODE_ENV !== "production") {
    globalThis.__drizzleDb = instance;
  }
  return instance;
}

export const db = new Proxy({} as PostgresJsDatabase<typeof schema>, {
  get(_target, prop, receiver) {
    const instance = getDb();
    const value = Reflect.get(instance, prop, receiver);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});

export type Database = PostgresJsDatabase<typeof schema>;
