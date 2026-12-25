
export class ApiError extends Error {
  constructor(status, message, details = undefined) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

export async function request(method, path, body) {
  const options = {
    method,
    headers: {}
  };

  if (body !== undefined) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }

  let response;

  try {
    response = await fetch(path, options);
  } catch {
    throw new ApiError(0, "Cannot reach the server");
  }

  if (response.status === 204) {
    return null;
  }

  let data = null;

  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    throw new ApiError(
      response.status,
      data?.error || `Request failed with status ${response.status}`,
      data?.details
    );
  }

  return data;
}

const json = (method, path, body) => request(method, path, body);
const query = (params) => new URLSearchParams(params).toString();

export const listStories = (params = {}) =>
  json("GET", `/api/stories?${query(params)}`);

export const createStory = (data) =>
  json("POST", "/api/stories", data);

export const getStory = (id) =>
  json("GET", `/api/stories/${id}`);

export const patchStory = (id, data) =>
  json("PATCH", `/api/stories/${id}`, data);

export const publishStory = (id) =>
  json("POST", `/api/stories/${id}/publish`);

export const deleteStory = (id) =>
  json("DELETE", `/api/stories/${id}`);

export const listScenes = (storyId) =>
  json("GET", `/api/stories/${storyId}/scenes`);

export const createScene = (storyId, data) =>
  json("POST", `/api/stories/${storyId}/scenes`, data);

export const getScene = (id) =>
  json("GET", `/api/scenes/${id}`);

export const patchScene = (id, data) =>
  json("PATCH", `/api/scenes/${id}`, data);

export const deleteScene = (id) =>
  json("DELETE", `/api/scenes/${id}`);

export const createChoice = (sceneId, data) =>
  json("POST", `/api/scenes/${sceneId}/choices`, data);

export const patchChoice = (id, data) =>
  json("PATCH", `/api/choices/${id}`, data);

export const deleteChoice = (id) =>
  json("DELETE", `/api/choices/${id}`);

export const startPlay = (storyId) =>
  json("POST", "/api/plays", { storyId });

export const getPlay = (playId) =>
  json("GET", `/api/plays/${playId}`);

export const makeChoice = (playId, choiceId) =>
  json("POST", `/api/plays/${playId}/choices`, { choiceId });