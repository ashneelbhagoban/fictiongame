
import test, { beforeEach, after } from "node:test";
import assert from "node:assert/strict";

import {
  baseUrl,
  request,
  reset,
  close
} from "./helpers.js";

beforeEach(reset);
after(close);

async function makeStory(title = "Test story") {
  const result = await request("POST", "/api/stories", {
    title,
    summary: "A test story"
  });

  assert.equal(result.status, 201);
  return result.body;
}

async function makeScene(storyId, title, isEnding = false) {
  const result = await request(
    "POST",
    `/api/stories/${storyId}/scenes`,
    {
      title,
      body: `The scene called ${title}.`,
      isEnding
    }
  );

  assert.equal(result.status, 201);
  return result.body;
}

async function makeChoice(fromSceneId, toSceneId, text) {
  const result = await request(
    "POST",
    `/api/scenes/${fromSceneId}/choices`,
    {
      text,
      toSceneId
    }
  );

  assert.equal(result.status, 201);
  return result.body;
}

async function makePublishedStory(title = "Playable story") {
  const story = await makeStory(title);
  const start = await makeScene(story.id, "Start");
  const middle = await makeScene(story.id, "Middle");
  const ending = await makeScene(story.id, "Ending", true);

  const firstChoice = await makeChoice(
    start.id,
    middle.id,
    "Continue"
  );

  const secondChoice = await makeChoice(
    middle.id,
    ending.id,
    "Finish"
  );

  await request("PATCH", `/api/stories/${story.id}`, {
    startSceneId: start.id
  });

  const publication = await request(
    "POST",
    `/api/stories/${story.id}/publish`
  );

  assert.equal(publication.status, 200);

  return {
    story,
    start,
    middle,
    ending,
    firstChoice,
    secondChoice
  };
}

test("GET stories returns pagination fields and scene counts", async () => {
  const story = await makeStory();
  await makeScene(story.id, "First scene");

  const result = await request("GET", "/api/stories");

  assert.equal(result.status, 200);
  assert.equal(result.body.page, 1);
  assert.equal(result.body.perPage, 10);
  assert.equal(result.body.total, 1);
  assert.equal(result.body.totalPages, 1);
  assert.equal(result.body.data[0].sceneCount, 1);
});

test("pagination clamps perPage to 50", async () => {
  const result = await request(
    "GET",
    "/api/stories?perPage=1000"
  );

  assert.equal(result.status, 200);
  assert.equal(result.body.perPage, 50);
});

test("pagination rejects an invalid perPage", async () => {
  const result = await request(
    "GET",
    "/api/stories?perPage=abc"
  );

  assert.equal(result.status, 400);
});

test("published filter works", async () => {
  await makePublishedStory();

  const published = await request(
    "GET",
    "/api/stories?published=true"
  );

  const drafts = await request(
    "GET",
    "/api/stories?published=false"
  );

  assert.equal(published.body.total, 1);
  assert.equal(drafts.body.total, 0);
});

test("search filters stories by title", async () => {
  await makeStory("Haunted House");
  await makeStory("Space Adventure");

  const result = await request(
    "GET",
    "/api/stories?q=haunted"
  );

  assert.equal(result.body.total, 1);
  assert.equal(result.body.data[0].title, "Haunted House");
});

test("story creation, validation and deletion statuses are correct", async () => {
  const created = await request("POST", "/api/stories", {
    title: "My story"
  });

  assert.equal(created.status, 201);

  const invalid = await request("POST", "/api/stories", {
    title: ""
  });

  assert.equal(invalid.status, 400);
  assert.ok(invalid.body.details.title);

  const missing = await request("GET", "/api/stories/99999");
  assert.equal(missing.status, 404);

  const malformedId = await request("GET", "/api/stories/abc");
  assert.equal(malformedId.status, 400);

  const removed = await request(
    "DELETE",
    `/api/stories/${created.body.id}`
  );

  assert.equal(removed.status, 204);
  assert.equal(removed.body, null);

  const afterDelete = await request(
    "GET",
    `/api/stories/${created.body.id}`
  );

  assert.equal(afterDelete.status, 404);
});

test("scene and choice CRUD works", async () => {
  const story = await makeStory();
  const first = await makeScene(story.id, "First");
  const second = await makeScene(story.id, "Second", true);

  const created = await makeChoice(
    first.id,
    second.id,
    "Go forward"
  );

  const scene = await request("GET", `/api/scenes/${first.id}`);

  assert.equal(scene.status, 200);
  assert.equal(scene.body.choices.length, 1);
  assert.equal(scene.body.choices[0].toTitle, "Second");

  const updatedScene = await request(
    "PATCH",
    `/api/scenes/${first.id}`,
    { title: "Updated first" }
  );

  assert.equal(updatedScene.status, 200);
  assert.equal(updatedScene.body.title, "Updated first");

  const updatedChoice = await request(
    "PATCH",
    `/api/choices/${created.id}`,
    { text: "A new direction" }
  );

  assert.equal(updatedChoice.status, 200);
  assert.equal(updatedChoice.body.text, "A new direction");

  const deletedChoice = await request(
    "DELETE",
    `/api/choices/${created.id}`
  );

  assert.equal(deletedChoice.status, 204);
  assert.equal(deletedChoice.body, null);

  const deletedScene = await request(
    "DELETE",
    `/api/scenes/${second.id}`
  );

  assert.equal(deletedScene.status, 204);
});

test("P2002 - duplicate scene title is rejected with 409", async () => {
  const story = await makeStory();

  await makeScene(story.id, "Duplicate");

  const duplicate = await request(
    "POST",
    `/api/stories/${story.id}/scenes`,
    {
      title: "Duplicate",
      body: "Another scene"
    }
  );

  assert.equal(duplicate.status, 409);
});

test("P2002 - duplicate choice text from the same scene is rejected", async () => {
  const story = await makeStory();
  const start = await makeScene(story.id, "Start");
  const first = await makeScene(story.id, "First");
  const second = await makeScene(story.id, "Second");

  await makeChoice(start.id, first.id, "Continue");

  const duplicate = await request(
    "POST",
    `/api/scenes/${start.id}/choices`,
    {
      text: "Continue",
      toSceneId: second.id
    }
  );

  assert.equal(duplicate.status, 409);
});

test("RULE 1 - creating a cross-story choice returns 400", async () => {
  const firstStory = await makeStory("First story");
  const secondStory = await makeStory("Second story");

  const source = await makeScene(firstStory.id, "Source");
  const foreignTarget = await makeScene(secondStory.id, "Foreign");

  const result = await request(
    "POST",
    `/api/scenes/${source.id}/choices`,
    {
      text: "Invalid destination",
      toSceneId: foreignTarget.id
    }
  );

  assert.equal(result.status, 400);
});

test("RULE 1 - updating a choice to another story returns 400", async () => {
  const firstStory = await makeStory("First story");
  const secondStory = await makeStory("Second story");

  const source = await makeScene(firstStory.id, "Source");
  const validTarget = await makeScene(firstStory.id, "Valid");
  const foreignTarget = await makeScene(secondStory.id, "Foreign");

  const choice = await makeChoice(
    source.id,
    validTarget.id,
    "Continue"
  );

  const result = await request(
    "PATCH",
    `/api/choices/${choice.id}`,
    { toSceneId: foreignTarget.id }
  );

  assert.equal(result.status, 400);
});

test("RULE 1 - nonexistent choice target returns 400", async () => {
  const story = await makeStory();
  const source = await makeScene(story.id, "Source");

  const result = await request(
    "POST",
    `/api/scenes/${source.id}/choices`,
    {
      text: "Missing target",
      toSceneId: 99999
    }
  );

  assert.equal(result.status, 400);
});

test("RULE 3 - refused publication names unreachable and dead-end scenes", async () => {
  const story = await makeStory("Broken story");

  const cellar = await makeScene(story.id, "Cellar");
  const light = await makeScene(story.id, "Light", true);
  const door = await makeScene(story.id, "Door");
  const attic = await makeScene(story.id, "Attic", true);

  await makeChoice(cellar.id, light.id, "Light a match");
  await makeChoice(cellar.id, door.id, "Feel the wall");

  await request("PATCH", `/api/stories/${story.id}`, {
    startSceneId: cellar.id
  });

  const refused = await request(
    "POST",
    `/api/stories/${story.id}/publish`
  );

  assert.equal(refused.status, 409);
  assert.equal(refused.body.error, "this story cannot be published");

  assert.ok(
    refused.body.details.unreachable.some(
      (scene) => scene.title === "Attic"
    )
  );

  assert.ok(
    refused.body.details.deadEnds.some(
      (scene) => scene.title === "Door"
    )
  );

  await makeChoice(door.id, attic.id, "Climb the stairs");

  const accepted = await request(
    "POST",
    `/api/stories/${story.id}/publish`
  );

  assert.equal(accepted.status, 200);
  assert.equal(accepted.body.published, true);
});

test("RULE 3 - publication without a start scene is refused", async () => {
  const story = await makeStory();
  await makeScene(story.id, "Ending", true);

  const result = await request(
    "POST",
    `/api/stories/${story.id}/publish`
  );

  assert.equal(result.status, 409);
  assert.equal(result.body.details.missingStart, true);
});

test("structural edits automatically unpublish a published story", async () => {
  const { story } = await makePublishedStory();

  const created = await makeScene(story.id, "New scene");

  assert.ok(created.id);

  const current = await request(
    "GET",
    `/api/stories/${story.id}`
  );

  assert.equal(current.body.published, false);
});

test("text edits do not automatically unpublish a published story", async () => {
  const { story, start } = await makePublishedStory();

  const result = await request(
    "PATCH",
    `/api/scenes/${start.id}`,
    { body: "A different description." }
  );

  assert.equal(result.status, 200);

  const current = await request(
    "GET",
    `/api/stories/${story.id}`
  );

  assert.equal(current.body.published, true);
});

test("RULE 2 - unpublished stories cannot start a playthrough", async () => {
  const story = await makeStory();

  const result = await request("POST", "/api/plays", {
    storyId: story.id
  });

  assert.equal(result.status, 409);
  assert.equal(result.body.error, "story is not published");
});

test("RULE 2 - illegal moves never change the current scene", async () => {
  const first = await makePublishedStory("First");
  const second = await makePublishedStory("Second");

  const play = await request("POST", "/api/plays", {
    storyId: first.story.id
  });

  assert.equal(play.status, 201);
  assert.equal(play.body.scene.id, first.start.id);

  const illegalSameStory = await request(
    "POST",
    `/api/plays/${play.body.id}/choices`,
    { choiceId: first.secondChoice.id }
  );

  assert.equal(illegalSameStory.status, 409);

  let state = await request("GET", `/api/plays/${play.body.id}`);
  assert.equal(state.body.scene.id, first.start.id);

  const foreignChoice = await request(
    "POST",
    `/api/plays/${play.body.id}/choices`,
    { choiceId: second.firstChoice.id }
  );

  assert.equal(foreignChoice.status, 409);

  state = await request("GET", `/api/plays/${play.body.id}`);
  assert.equal(state.body.scene.id, first.start.id);

  const missingChoice = await request(
    "POST",
    `/api/plays/${play.body.id}/choices`,
    { choiceId: 99999 }
  );

  assert.equal(missingChoice.status, 409);

  const invalidChoiceId = await request(
    "POST",
    `/api/plays/${play.body.id}/choices`,
    { choiceId: "abc" }
  );

  assert.equal(invalidChoiceId.status, 400);

  const legal = await request(
    "POST",
    `/api/plays/${play.body.id}/choices`,
    { choiceId: first.firstChoice.id }
  );

  assert.equal(legal.status, 200);
  assert.equal(legal.body.scene.id, first.middle.id);
});

test("RULE 2 - a completed playthrough cannot move again", async () => {
  const { story, start, middle, ending, firstChoice, secondChoice } =
    await makePublishedStory();

  const play = await request("POST", "/api/plays", {
    storyId: story.id
  });

  assert.equal(play.body.scene.id, start.id);

  const firstMove = await request(
    "POST",
    `/api/plays/${play.body.id}/choices`,
    { choiceId: firstChoice.id }
  );

  assert.equal(firstMove.body.scene.id, middle.id);

  const secondMove = await request(
    "POST",
    `/api/plays/${play.body.id}/choices`,
    { choiceId: secondChoice.id }
  );

  assert.equal(secondMove.body.scene.id, ending.id);
  assert.equal(secondMove.body.finished, true);

  const illegal = await request(
    "POST",
    `/api/plays/${play.body.id}/choices`,
    { choiceId: firstChoice.id }
  );

  assert.equal(illegal.status, 409);

  const state = await request("GET", `/api/plays/${play.body.id}`);
  assert.equal(state.body.scene.id, ending.id);
});

test("deleting a pointed-at scene removes incoming choices", async () => {
  const story = await makeStory();
  const start = await makeScene(story.id, "Start");
  const target = await makeScene(story.id, "Target", true);

  await makeChoice(start.id, target.id, "Go to target");

  const deletion = await request(
    "DELETE",
    `/api/scenes/${target.id}`
  );

  assert.equal(deletion.status, 204);

  const source = await request(
    "GET",
    `/api/scenes/${start.id}`
  );

  assert.equal(source.body.choices.length, 0);
});

test("deleting the start scene sets startSceneId to null", async () => {
  const story = await makeStory();
  const start = await makeScene(story.id, "Start", true);

  await request("PATCH", `/api/stories/${story.id}`, {
    startSceneId: start.id
  });

  const deletion = await request(
    "DELETE",
    `/api/scenes/${start.id}`
  );

  assert.equal(deletion.status, 204);

  const current = await request(
    "GET",
    `/api/stories/${story.id}`
  );

  assert.equal(current.body.startSceneId, null);
});

test("final 404 middleware returns JSON for unknown API routes", async () => {
  const result = await request("GET", "/api/nope");

  assert.equal(result.status, 404);
  assert.deepEqual(result.body, { error: "not found" });
});

test("malformed JSON returns 400", async () => {
  const response = await fetch(`${baseUrl}/api/stories`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: "{invalid json"
  });

  const body = await response.json();

  assert.equal(response.status, 400);
  assert.equal(body.error, "invalid JSON");
});