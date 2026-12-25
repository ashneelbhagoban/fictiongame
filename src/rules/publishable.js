
import { prisma } from "../db.js";
import { AppError, notFound } from "../errors.js";
import { analyzeGraph } from "../graph.js";

export async function checkPublishable(storyId) {
  const story = await prisma.story.findUnique({
    where: { id: storyId },
    select: {
      id: true,
      startSceneId: true
    }
  });

  if (!story) {
    throw notFound("story not found");
  }

  const [scenes, choices] = await Promise.all([
    prisma.scene.findMany({
      where: { storyId },
      select: {
        id: true,
        title: true,
        isEnding: true
      }
    }),
    prisma.choice.findMany({
      where: {
        from: { storyId }
      },
      select: {
        fromSceneId: true,
        toSceneId: true
      }
    })
  ]);

  return analyzeGraph({
    startSceneId: story.startSceneId,
    scenes,
    choices
  });
}

export async function publishStory(storyId) {
  const analysis = await checkPublishable(storyId);

  if (
    analysis.missingStart ||
    analysis.unreachable.length > 0 ||
    analysis.deadEnds.length > 0
  ) {
    throw new AppError(
      409,
      "this story cannot be published",
      analysis
    );
  }

  return prisma.story.update({
    where: { id: storyId },
    data: { published: true }
  });
}