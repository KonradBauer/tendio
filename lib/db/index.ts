import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

const url = process.env.TURSO_DATABASE_URL;
if (!url) {
  throw new Error("TURSO_DATABASE_URL nie jest ustawiony");
}

export const db = drizzle({
  connection: {
    url,
    authToken: process.env.TURSO_AUTH_TOKEN || undefined,
  },
  schema,
});
