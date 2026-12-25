
import { Router } from "express";
import { prisma } from "../db.js";
import { asyncHandler } from "../asyncHandler.js";
import {
  badRequest,
  conflict,
  notFound
} from "../errors.js";
import { parseId } from "../validation.js";
import { advancePlay } from "../rules/legalMove.js";

const router = Router();

async function getPlayState(playId) {
  const play = await prisma.playthrough.findUnique({
    where: { id: playId },
    include: {
      story: {
        select: {
          id: true,
          title: true
        }
      },
      currentScene: {
        select: {
          id: true,
          title: true,
          body: true,
          isEnding: true,
          choicesOut: {
            select: {
              id: true,
              text: true
            },
            orderBy: { id: "asc" }
          }
        }
      }
    }
  });

  if (!play) throw notFound("playthrough not found");

  return {
    id: play.id,
    story: play.story,
    scene: {
      id: play.currentScene.id,
      title: play.currentScene.title,
      body: play.currentScene.body,
      isEnding: play.currentScene.isEnding
    },
    choices: play.currentScene.choicesOut,
    finished: play.currentScene.isEnding
  };
}

router.post("/", asyncHandler(async (req, res) => {
  const body =
    req.body && typeof req.body === "object" && !Array.isArray(req.body)
      ? req.body
      : {};

  const storyId = body.storyId;

  if (
    typeof storyId !== "number" ||
    !Number.isSafeInteger(storyId) ||
    storyId <= 0
  ) {
    throw badRequest("invalid input", {
      storyId: "storyId must be a positive integer"
    });
  }

  const story = await prisma.story.findUnique({
    where: { id: storyId }
  });

  if (!story) throw notFound("story not found");

  if (!story.published) {
    throw conflict("story is not published");
  }

  if (story.startSceneId === null) {
    throw conflict("story has no start scene");
  }

  const play = await prisma.playthrough.create({
    data: {
      storyId: story.id,
      currentSceneId: story.startSceneId
    }
  });

  res.status(201).json(await getPlayState(play.id));
}));

router.get("/:id", asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);

  res.json(await getPlayState(id));
}));

router.post("/:id/choices", asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);

  const body =
    req.body && typeof req.body === "object" && !Array.isArray(req.body)
      ? req.body
      : {};

  const next = await advancePlay(id, body.choiceId);

  res.json({
    id: next.id,
    story: next.story,
    scene: {
      id: next.currentScene.id,
      title: next.currentScene.title,
      body: next.currentScene.body,
      isEnding: next.currentScene.isEnding
    },
    choices: next.currentScene.choicesOut,
    finished: next.currentScene.isEnding
  });
}));

export default router;