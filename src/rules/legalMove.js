
import { prisma } from "../db.js";
import { badRequest, conflict, notFound } from "../errors.js";
import { parseId } from "../validation.js";

function parseChoiceId(value) {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value <= 0
  ) {
    throw badRequest("invalid input", {
      choiceId: "choiceId must be a positive integer"
    });
  }

  return value;
}

export async function advancePlay(playIdValue, choiceIdValue) {
  const playId = parseId(playIdValue, "playId");
  const choiceId = parseChoiceId(choiceIdValue);

  return prisma.$transaction(async (tx) => {
    const play = await tx.playthrough.findUnique({
      where: { id: playId }
    });

    if (!play) {
      throw notFound("playthrough not found");
    }

    const oldSceneId = play.currentSceneId;

    const choice = await tx.choice.findFirst({
      where: {
        id: choiceId,
        fromSceneId: oldSceneId
      }
    });

    if (!choice) {
      // The request is valid, but conflicts with the current game state.
      throw conflict(
        "illegal move: this choice does not leave the current scene"
      );
    }

    const result = await tx.playthrough.updateMany({
      where: {
        id: playId,
        currentSceneId: oldSceneId
      },
      data: {
        currentSceneId: choice.toSceneId
      }
    });

    if (result.count === 0) {
      throw conflict("concurrent move: the playthrough has changed");
    }

    return tx.playthrough.findUnique({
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
  });
}