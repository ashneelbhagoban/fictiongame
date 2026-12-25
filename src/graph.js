
export function analyzeGraph({ startSceneId, scenes, choices }) {
  const sortedScenes = [...scenes].sort((a, b) => a.id - b.id);

  const sceneIds = new Set(sortedScenes.map((scene) => scene.id));

  const adjacency = new Map();

  for (const scene of sortedScenes) {
    adjacency.set(scene.id, []);
  }

  for (const choice of choices) {
    if (adjacency.has(choice.fromSceneId)) {
      adjacency.get(choice.fromSceneId).push(choice.toSceneId);
    }
  }

  const deadEnds = sortedScenes
    .filter((scene) => {
      if (
        startSceneId !== null &&
        startSceneId !== undefined &&
        sceneIds.has(startSceneId) &&
        scene.id === startSceneId
      ) {
        return false;
      }

      return (
        !scene.isEnding &&
        adjacency.get(scene.id).length === 0
      );
    })
    .map(({ id, title }) => ({ id, title }));

  if (
    startSceneId === null ||
    startSceneId === undefined ||
    !sceneIds.has(startSceneId)
  ) {
    return {
      missingStart: true,
      unreachable: [],
      deadEnds
    };
  }

  const visited = new Set([startSceneId]);
  const queue = [startSceneId];

  let head = 0;

  while (head < queue.length) {
    const currentId = queue[head];
    head += 1;

    for (const nextId of adjacency.get(currentId)) {
      if (!sceneIds.has(nextId) || visited.has(nextId)) {
        continue;
      }

      visited.add(nextId);
      queue.push(nextId);
    }
  }

  const unreachable = sortedScenes
    .filter((scene) => !visited.has(scene.id))
    .map(({ id, title }) => ({ id, title }));

  return {
    missingStart: false,
    unreachable,
    deadEnds
  };
}