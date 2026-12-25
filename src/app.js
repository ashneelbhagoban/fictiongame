
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import apiRouter from "./routes/index.js";
import { notFoundMiddleware } from "./middleware/notFound.js";
import { errorHandler } from "./middleware/errorHandler.js";

const app = express();

const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);

app.disable("x-powered-by");

app.use(
  express.static(path.join(projectRoot, "public"))
);

app.use(express.json({
  limit: "100kb"
}));

app.use("/api", apiRouter);

app.use(notFoundMiddleware);

app.use(errorHandler);

export { app };
export default app;