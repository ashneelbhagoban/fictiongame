
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);

const defaultDatabasePath = path.join(
  projectRoot,
  "prisma",
  "dev.db"
);

export const DATABASE_URL =
  process.env.DATABASE_URL || `file:${defaultDatabasePath}`;