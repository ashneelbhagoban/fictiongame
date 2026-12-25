
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { rm } from "node:fs/promises";

const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);

const databasePath = path.join(
  tmpdir(),
  `interactive-fiction-${randomUUID()}.db`
);

process.env.DATABASE_URL = `file:${databasePath}`;

execFileSync(
  process.execPath,
  [
    path.join(projectRoot, "node_modules", "prisma", "build", "index.js"),
    "migrate",
    "deploy"
  ],
  {
    cwd: projectRoot,
    env: { ...process.env },
    stdio: "inherit"
  }
);

const { default: app } = await import("../src/app.js");
const { prisma } = await import("../src/db.js");

const server = app.listen(0, "127.0.0.1");

await new Promise((resolve, reject) => {
  server.once("listening", resolve);
  server.once("error", reject);
});

const address = server.address();

export const baseUrl = `http://127.0.0.1:${address.port}`;

export async function request(method, route, body) {
  const options = { method, headers: {} };

  if (body !== undefined) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }

  const response = await fetch(`${baseUrl}${route}`, options);

  let data = null;

  if (response.status !== 204) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  }

  return {
    status: response.status,
    body: data
  };
}

export async function reset() {
  await prisma.$transaction(async (tx) => {
    await tx.playthrough.deleteMany();
    await tx.choice.deleteMany();

    await tx.story.updateMany({
      data: { startSceneId: null }
    });

    await tx.scene.deleteMany();
    await tx.story.deleteMany();
  });
}

export async function close() {
  await new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) reject(error);
      else resolve();
    });
  });

  await prisma.$disconnect();

  await rm(databasePath, { force: true });
  await rm(`${databasePath}-journal`, { force: true });
  await rm(`${databasePath}-wal`, { force: true });
  await rm(`${databasePath}-shm`, { force: true });
}