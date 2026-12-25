
import test from "node:test";
import assert from "node:assert/strict";
import { analyzeGraph } from "../src/graph.js";

const scenes = [
  { id: 1, title: "Start", isEnding: false },
  { id: 2, title: "Middle", isEnding: false },
  { id: 3, title: "Ending", isEnding: true }
];

test("valid graph has no unreachable scenes or dead ends", () => {
  const result = analyzeGraph({
    startSceneId: 1,
    scenes,
    choices: [
      { fromSceneId: 1, toSceneId: 2 },
      { fromSceneId: 2, toSceneId: 3 }
    ]
  });

  assert.deepEqual(result, {
    missingStart: false,
    unreachable: [],
    deadEnds: []
  });
});

test("unreachable scene is detected", () => {
  const result = analyzeGraph({
    startSceneId: 1,
    scenes: [
      ...scenes,
      { id: 4, title: "Hidden", isEnding: true }
    ],
    choices: [
      { fromSceneId: 1, toSceneId: 2 },
      { fromSceneId: 2, toSceneId: 3 }
    ]
  });

  assert.deepEqual(result.unreachable, [
    { id: 4, title: "Hidden" }
  ]);
});

test("non-ending scene without outgoing choices is a dead end", () => {
  const result = analyzeGraph({
    startSceneId: 1,
    scenes: [
      { id: 1, title: "Start", isEnding: false },
      { id: 2, title: "Dead end", isEnding: false }
    ],
    choices: [
      { fromSceneId: 1, toSceneId: 2 }
    ]
  });

  assert.deepEqual(result.deadEnds, [
    { id: 2, title: "Dead end" }
  ]);
});

test("ending with no choices is not a dead end", () => {
  const result = analyzeGraph({
    startSceneId: 1,
    scenes: [
      { id: 1, title: "Start", isEnding: false },
      { id: 2, title: "Ending", isEnding: true }
    ],
    choices: [
      { fromSceneId: 1, toSceneId: 2 }
    ]
  });

  assert.deepEqual(result.deadEnds, []);
});

test("missing start returns missingStart and no unreachable scenes", () => {
  const result = analyzeGraph({
    startSceneId: null,
    scenes,
    choices: []
  });

  assert.deepEqual(result, {
    missingStart: true,
    unreachable: [],
    deadEnds: [
      { id: 1, title: "Start" },
      { id: 2, title: "Middle" }
    ]
  });
});

test("loop terminates and all reachable scenes are found", () => {
  const result = analyzeGraph({
    startSceneId: 1,
    scenes,
    choices: [
      { fromSceneId: 1, toSceneId: 2 },
      { fromSceneId: 2, toSceneId: 1 },
      { fromSceneId: 2, toSceneId: 3 }
    ]
  });

  assert.deepEqual(result.unreachable, []);
  assert.deepEqual(result.deadEnds, []);
});

test("self-loop terminates", () => {
  const result = analyzeGraph({
    startSceneId: 1,
    scenes: [
      { id: 1, title: "Loop", isEnding: false }
    ],
    choices: [
      { fromSceneId: 1, toSceneId: 1 }
    ]
  });

  assert.deepEqual(result.unreachable, []);
  assert.deepEqual(result.deadEnds, []);
});

test("results are sorted by scene ID", () => {
  const result = analyzeGraph({
    startSceneId: 10,
    scenes: [
      { id: 10, title: "Start", isEnding: false },
      { id: 5, title: "Five", isEnding: false },
      { id: 2, title: "Two", isEnding: false },
      { id: 8, title: "Eight", isEnding: false }
    ],
    choices: []
  });

  assert.deepEqual(
    result.unreachable.map((scene) => scene.id),
    [2, 5, 8]
  );

  assert.deepEqual(
    result.deadEnds.map((scene) => scene.id),
    [2, 5, 8]
  );
});