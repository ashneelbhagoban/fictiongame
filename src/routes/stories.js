
import { Router } from "express";
import { prisma } from "../db.js";
import {
  badRequest,
  notFound
} from "../errors.js";
import { asyncHandler } from "../asyncHandler.js";
import {
  parseId,
  parsePagination,
  parsePublishedFilter,
  readOptionalString,
  readNullableId,
  readString
} from "../validation.js";
import { publishStory } from "../rules/publishable.js";
import { markUnpublishedIfStructural } from "../rules/structure.js";

const router = Router();

function safeBody(body) {
  return body && typeof body === "object" && !Array.isArray(body)
    ? body
    : {};
}

router.get("/", asyncHandler(async (req, res) => {
  const { page, perPage, skip, take } = parsePagination(req.query);
  const published = parsePublishedFilter(req.query);
  const q = req.query.q;

  if (q !== undefined && typeof q !== "string") {
    throw badRequest("invalid input", {
      q: "q must be a string"
    });
  }

  const where = {
    ...(published === undefined ? {} : { published }),
    ...(q?.trim()
      ? {
          OR: [
            { title: { contains: q.trim() } },
            { summary: { contains: q.trim() } }
          ]
        }
      : {})
  };

  const [data, total] = await Promise.all([
    prisma.story.findMany({
      where,
      skip,
      take,
      orderBy: { id: "desc" },
      include: {
        _count: {
          select: { scenes: true }
        }
      }
    }),
    prisma.story.count({ where })
  ]);

  res.json({
    data: data.map(({ _count, ...story }) => ({
      ...story,
      sceneCount: _count.scenes
    })),
    page,
    perPage,
    total,
    totalPages: Math.ceil(total / perPage)
  });
}));

router.post("/", asyncHandler(async (req, res) => {
  const title = readString(req.body, "title", {
    min: 1,
    max: 100
  });

  const summary = readOptionalString(req.body, "summary", {
    min: 0,
    max: 500
  }) ?? "";

  const story = await prisma.story.create({
    data: { title, summary }
  });

  res.status(201).json(story);
}));

router.get("/:id", asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);

  const story = await prisma.story.findUnique({
    where: { id },
    include: {
      scenes: {
        orderBy: { id: "asc" },
        include: {
          _count: {
            select: { choicesOut: true }
          }
        }
      }
    }
  });

  if (!story) throw notFound("story not found");

  const { scenes, ...storyData } = story;

  res.json({
    ...storyData,
    scenes: scenes.map(({ _count, ...scene }) => ({
      ...scene,
      choiceCount: _count.choicesOut
    }))
  });
}));

router.patch("/:id", asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const body = safeBody(req.body);
  const data = {};

  const title = readOptionalString(body, "title", {
    min: 1,
    max: 100
  });

  const summary = readOptionalString(body, "summary", {
    min: 0,
    max: 500
  });

  const startSceneId = readNullableId(body, "startSceneId");

  if (title !== undefined) data.title = title;
  if (summary !== undefined) data.summary = summary;

  if ("published" in body) {
    if (body.published !== false) {
      throw badRequest("invalid input", {
        published: "use POST /publish to publish a story"
      });
    }

    data.published = false;
  }

  if (startSceneId !== undefined) {
    if (startSceneId !== null) {
      const scene = await prisma.scene.findUnique({
        where: { id: startSceneId },
        select: { storyId: true }
      });

      if (!scene || scene.storyId !== id) {
        throw badRequest("invalid input", {
          startSceneId: "start scene must belong to this story"
        });
      }
    }

    data.startSceneId = startSceneId;
  }

  if (Object.keys(data).length === 0) {
    throw badRequest("invalid input", {
      body: "provide at least one supported field"
    });
  }

  const story = await prisma.$transaction(async (tx) => {
    const current = await tx.story.findUnique({
      where: { id },
      select: { id: true }
    });

    if (!current) throw notFound("story not found");

    if (startSceneId !== undefined) {
      await markUnpublishedIfStructural(tx, id);
    }

    return tx.story.update({
      where: { id },
      data
    });
  });

  res.json(story);
}));

router.post("/:id/publish", asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const story = await publishStory(id);

  res.json(story);
}));

router.delete("/:id", asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);

  await prisma.story.delete({
    where: { id }
  });

  res.status(204).end();
}));

export default router;