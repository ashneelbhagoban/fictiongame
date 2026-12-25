
import { defineConfig } from "prisma/config";
import { DATABASE_URL } from "./src/config.js";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "node prisma/seed.js"
  },
  datasource: {
    url: DATABASE_URL
  }
});