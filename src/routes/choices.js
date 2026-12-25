
import { Router } from "express";
import { prisma } from "../db.js";
import { asyncHandler } from "../asyncHandler.js";
import { badRequest, notFound } from "../errors.js";
import {
  parseId,
  readOptionalString,
  readNullableId,
  readString
} from "../validation.js";
import { assertTargetInSameStory } from "../rules/sameStory.js";
import { markUnpublishedIfStructural } from "../rules/structure.js";

const router = Router();

function safeBody(body) {
  return body && typeof body === "object" && !Array.isArray(body)
    ? body
    : {};
}

router.post("/scenes/:id/choices", asyncHandler(async (req, res) => {
  const fromSceneId = parseId(req.params.id);

  const text = readString(req.body, "text", {
    min: 1,
    max: 200
  });

  const toSceneId = readNullableId(req.body, "toSceneId");

  if (toSceneId === undefined || toSceneId === null) {
    throw badRequest("invalid input", {
      toSceneId: "toSceneId is required"
    });
  }

  const choice = await prisma.$transaction(async (tx) => {
    await assertTargetInSameStory(
      tx,
      fromSceneId,
      toSceneId
    );

    const source = await tx.scene.findUnique({
      where: { id: fromSceneId },
      select: { storyId: true }
    });

    await markUnpublishedIfStructural(tx, source.storyId);

    return tx.choice.create({
      data: {
        text,
        fromSceneId,
        toSceneId
      }
    });
  });

  res.status(201).json(choice);
}));

router.patch("/:id", asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const body = safeBody(req.body);
  const data = {};

  const text = readOptionalString(body, "text", {
    min: 1,
    max: 200
  });

  const toSceneId = readNullableId(body, "toSceneId");

  if (text !== undefined) data.text = text;

  if (toSceneId !== undefined) {
    if (toSceneId === null) {
      throw badRequest("invalid input", {
        toSceneId: "toSceneId must be a positive integer"
      });
    }

    data.toSceneId = toSceneId;
  }

  if (Object.keys(data).length === 0) {
    throw badRequest("invalid input", {
      body: "provide at least one supported field"
    });
  }

  const choice = await prisma.$transaction(async (tx) => {
    const current = await tx.choice.findUnique({
      where: { id },
      include: {
        from: {
          select: { storyId: true }
        }
      }
    });

    if (!current) throw notFound("choice not found");

    if (toSceneId !== undefined) {
      await assertTargetInSameStory(
        tx,
        current.fromSceneId,
        toSceneId
      );
    }

    await markUnpublishedIfStructural(tx, current.from.storyId);

    return tx.choice.update({
      where: { id },
      data
    });
  });

  res.json(choice);
}));

router.delete("/:id", asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);

  await prisma.$transaction(async (tx) => {
    const choice = await tx.choice.findUnique({
      where: { id },
      include: {
        from: {
          select: { storyId: true }
        }
      }
    });

    if (!choice) throw notFound("choice not found");

    await markUnpublishedIfStructural(
      tx,
      choice.from.storyId
    );

    await tx.choice.delete({
      where: { id }
    });
  });

  res.status(204).end();
}));

export default router;