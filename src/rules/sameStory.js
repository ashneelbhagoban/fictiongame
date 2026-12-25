
import { badRequest } from "../errors.js";

export async function assertTargetInSameStory(
  tx,
  fromSceneId,
  toSceneId
) {
  const [fromScene, toScene] = await Promise.all([
    tx.scene.findUnique({
      where: { id: fromSceneId },
      select: { id: true, storyId: true }
    }),
    tx.scene.findUnique({
      where: { id: toSceneId },
      select: { id: true, storyId: true }
    })
  ]);

  if (!fromScene) {
    throw badRequest("invalid input", {
      fromSceneId: "source scene does not exist"
    });
  }

  if (!toScene) {
    throw badRequest("invalid input", {
      toSceneId: "target scene does not exist"
    });
  }

  if (fromScene.storyId !== toScene.storyId) {
    throw badRequest(
      "a choice must point at a scene of the same story"
    );
  }

  return { fromScene, toScene };
}