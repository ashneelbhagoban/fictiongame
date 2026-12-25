
import { prisma } from "../src/db.js";
import { analyzeGraph } from "../src/graph.js";

async function createLastMetro(tx) {
  const story = await tx.story.create({
    data: {
      title: "Last Metro",
      summary: "A strange journey on the final train of the night."
    }
  });

  const definitions = [
    {
      title: "The empty platform",
      body: "00:58. The station hums, the clock buzzes, and one train waits with its doors open.",
      isEnding: false
    },
    {
      title: "The silent carriage",
      body: "The doors close behind you. Nobody speaks, and the windows show only darkness.",
      isEnding: false
    },
    {
      title: "The tunnel",
      body: "You step into the tunnel. A distant light flickers between the rails.",
      isEnding: false
    },
    {
      title: "The conductor",
      body: "A conductor stands at the end of the carriage, holding out one gloved hand.",
      isEnding: false
    },
    {
      title: "Dawn on the street",
      body: "You emerge into the morning air. The city is waking up, and the night is over.",
      isEnding: true
    },
    {
      title: "Terminus",
      body: "The train stops at a station that does not appear on any map.",
      isEnding: true
    },
    {
      title: "Locked in",
      body: "The lights go out. You hear the train moving again, but the doors will not open.",
      isEnding: true
    }
  ];

  const scenes = [];

  for (const definition of definitions) {
    const scene = await tx.scene.create({
      data: {
        storyId: story.id,
        ...definition
      }
    });

    scenes.push(scene);
  }

  const [platform, carriage, tunnel, conductor, dawn, terminus, locked] = scenes;

  const edges = [
    [platform, "Board the waiting train", carriage],
    [platform, "Follow the flickering light into the tunnel", tunnel],
    [carriage, "Ask the conductor where this train goes", conductor],
    [carriage, "Pull the emergency brake", tunnel],
    [tunnel, "Keep walking toward the light", dawn],
    [tunnel, "Turn back", platform],
    [conductor, "Hand over your ticket", terminus],
    [conductor, "Refuse and sit down", locked]
  ];

  for (const [from, text, to] of edges) {
    await tx.choice.create({
      data: {
        fromSceneId: from.id,
        toSceneId: to.id,
        text
      }
    });
  }

  const graph = analyzeGraph({
    startSceneId: platform.id,
    scenes,
    choices: edges.map(([from, , to]) => ({
      fromSceneId: from.id,
      toSceneId: to.id
    }))
  });

  if (
    graph.missingStart ||
    graph.unreachable.length > 0 ||
    graph.deadEnds.length > 0
  ) {
    throw new Error("Last Metro seed graph is invalid");
  }

  return tx.story.update({
    where: { id: story.id },
    data: {
      startSceneId: platform.id,
      published: true
    }
  });
}

async function createCellar(tx) {
  const story = await tx.story.create({
    data: {
      title: "The Cellar",
      summary: "A short story with two intentional structural problems."
    }
  });

  const cellar = await tx.scene.create({
    data: {
      storyId: story.id,
      title: "Cellar",
      body: "It is dark."
    }
  });

  const light = await tx.scene.create({
    data: {
      storyId: story.id,
      title: "Light",
      body: "The match reveals a narrow staircase.",
      isEnding: true
    }
  });

  const door = await tx.scene.create({
    data: {
      storyId: story.id,
      title: "Door",
      body: "Your fingers find a cold metal handle. Something moves behind it."
    }
  });

  await tx.scene.create({
    data: {
      storyId: story.id,
      title: "Attic",
      body: "You reach the attic. Moonlight falls through a small window.",
      isEnding: true
    }
  });

  await tx.choice.createMany({
    data: [
      {
        text: "Light a match",
        fromSceneId: cellar.id,
        toSceneId: light.id
      },
      {
        text: "Feel the wall",
        fromSceneId: cellar.id,
        toSceneId: door.id
      }
    ]
  });

  return tx.story.update({
    where: { id: story.id },
    data: {
      startSceneId: cellar.id,
      published: false
    }
  });
}

async function main() {
  const reset = process.argv.includes("--reset");

  try {
    const existing = await prisma.story.count();

    if (existing > 0 && !reset) {
      console.log("already seeded");
      return;
    }

    if (reset) {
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

    await prisma.$transaction(async (tx) => {
      await createLastMetro(tx);
      await createCellar(tx);
    });

    console.log("seed completed");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});