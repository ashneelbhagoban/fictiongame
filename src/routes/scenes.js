
import { Router } from "express";
import { prisma } from "../db.js";
import { asyncHandler } from "../asyncHandler.js";
import { badRequest, notFound } from "../errors.js";
import {
  parseId,
  readBool,
  readOptionalString,
  readString
} from "../validation.js";
import { markUnpublishedIfStructural } from "../rules/structure.js";

const router = Router();

function safeBody(body) {
  return body && typeof body === "object" && !Array.isArray(body)
    ? body
    : {};
}

router.get("/stories/:id/scenes", asyncHandler(async (req, res) => {
  const storyId = parseId(req.params.id);

  const story = await prisma.story.findUnique({
    where: { id: storyId },
    select: { id: true }
  });

  if (!story) throw notFound("story not found");

  const scenes = await prisma.scene.findMany({
    where: { storyId },
    orderBy: { id: "asc" },
    include: {
      _count: { select: { choicesOut: true } }
    }
  });

  res.json(scenes.map(({ _count, ...scene }) => ({
    ...scene,
    choiceCount: _count.choicesOut
  })));
}));

router.post("/stories/:id/scenes", asyncHandler(async (req, res) => {
  const storyId = parseId(req.params.id);

  const title = readString(req.body, "title", { min: 1, max: 100 });
  const body = readString(req.body, "body", { min: 1, max: 5000 });
  const isEnding = readBool(req.body, "isEnding", false);

  const scene = await prisma.$transaction(async (tx) => {
    const story = await tx.story.findUnique({
      where: { id: storyId },
      select: { id: true }
    });

    if (!story) throw notFound("story not found");

    await markUnpublishedIfStructural(tx, storyId);

    return tx.scene.create({
      data: { storyId, title, body, isEnding }
    });
  });

  res.status(201).json(scene);
}));

router.get("/:id", asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);

  const scene = await prisma.scene.findUnique({
    where: { id },
    include: {
      choicesOut: {
        orderBy: { id: "asc" },
        include: {
          to: { select: { title: true } }
        }
      },
      _count: {
        select: { choicesIn: true }
      },
      startOf: {
        select: { id: true }
      }
    }
  });

  if (!scene) throw notFound("scene not found");

  const { choicesOut, _count, startOf, ...sceneData } = scene;

  res.json({
    ...sceneData,
    isStart: startOf.length > 0,
    incomingCount: _count.choicesIn,
    choices: choicesOut.map((choice) => ({
      id: choice.id,
      text: choice.text,
      fromSceneId: choice.fromSceneId,
      toSceneId: choice.toSceneId,
      toTitle: choice.to.title
    }))
  });
}));

router.patch("/:id", asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const body = safeBody(req.body);
  const data = {};

  const title = readOptionalString(body, "title", { min: 1, max: 100 });
  const sceneBody = readOptionalString(body, "body", {
    min: 1,
    max: 5000
  });

  if (title !== undefined) data.title = title;
  if (sceneBody !== undefined) data.body = sceneBody;

  let requestedEnding;

  if ("isEnding" in body) {
    requestedEnding = readBool(body, "isEnding");
  }

  if (Object.keys(data).length === 0 && requestedEnding === undefined) {
    throw badRequest("invalid input", {
      body: "provide at least one supported field"
    });
  }

  const scene = await prisma.$transaction(async (tx) => {
    const current = await tx.scene.findUnique({
      where: { id },
      select: {
        storyId: true,
        isEnding: true
      }
    });

    if (!current) throw notFound("scene not found");

    if (requestedEnding !== undefined) {
      data.isEnding = requestedEnding;
    }

    if (
      requestedEnding !== undefined &&
      requestedEnding !== current.isEnding
    ) {
      await markUnpublishedIfStructural(tx, current.storyId);
    }

    return tx.scene.update({
      where: { id },
      data
    });
  });

  res.json(scene);
}));

router.delete("/:id", asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);

  await prisma.$transaction(async (tx) => {
    const scene = await tx.scene.findUnique({
      where: { id },
      select: { storyId: true }
    });

    if (!scene) throw notFound("scene not found");

    await markUnpublishedIfStructural(tx, scene.storyId);

    await tx.scene.delete({ where: { id } });
  });

  res.status(204).end();
}));

export default router;