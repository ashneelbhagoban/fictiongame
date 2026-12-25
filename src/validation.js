
import { badRequest } from "./errors.js";

export const DEFAULT_PER_PAGE = 10;
export const MAX_PER_PAGE = 50;

function getBody(body) {
  if (
    body === null ||
    typeof body !== "object" ||
    Array.isArray(body)
  ) {
    return {};
  }

  return body;
}

export function parseId(value, name = "id") {
  if (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value > 0
  ) {
    return value;
  }

  if (
    typeof value !== "string" ||
    !/^[1-9]\d*$/.test(value)
  ) {
    throw badRequest("invalid input", {
      [name]: `${name} must be a positive integer`
    });
  }

  const id = Number(value);

  if (!Number.isSafeInteger(id)) {
    throw badRequest("invalid input", {
      [name]: `${name} must be a safe positive integer`
    });
  }

  return id;
}

export function readString(body, field, { min = 1, max = 5000 } = {}) {
  const value = getBody(body)[field];

  if (typeof value !== "string") {
    throw badRequest("invalid input", {
      [field]: `${field} must be a string`
    });
  }

  const trimmed = value.trim();

  if (trimmed.length < min || trimmed.length > max) {
    throw badRequest("invalid input", {
      [field]: `${field} must contain between ${min} and ${max} characters`
    });
  }

  return trimmed;
}

export function readOptionalString(body, field, options = {}) {
  const safeBody = getBody(body);

  if (!(field in safeBody)) {
    return undefined;
  }

  return readString(safeBody, field, options);
}

export function readBool(body, field, defaultValue = false) {
  const safeBody = getBody(body);

  if (!(field in safeBody)) {
    return defaultValue;
  }

  if (typeof safeBody[field] !== "boolean") {
    throw badRequest("invalid input", {
      [field]: `${field} must be a boolean`
    });
  }

  return safeBody[field];
}

export function readNullableId(body, field) {
  const safeBody = getBody(body);

  if (!(field in safeBody)) {
    return undefined;
  }

  const value = safeBody[field];

  if (value === null) {
    return null;
  }

  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value <= 0
  ) {
    throw badRequest("invalid input", {
      [field]: `${field} must be a positive integer or null`
    });
  }

  return value;
}

function readPositiveQueryInteger(value, name, defaultValue) {
  if (value === undefined) {
    return defaultValue;
  }

  if (
    typeof value !== "string" ||
    !/^[1-9]\d*$/.test(value)
  ) {
    throw badRequest("invalid input", {
      [name]: `${name} must be a positive integer`
    });
  }

  const parsed = Number(value);

  if (!Number.isSafeInteger(parsed)) {
    throw badRequest("invalid input", {
      [name]: `${name} must be a safe positive integer`
    });
  }

  return parsed;
}

export function parsePagination(query) {
  const safeQuery =
    query && typeof query === "object" && !Array.isArray(query)
      ? query
      : {};

  const page = readPositiveQueryInteger(
    safeQuery.page,
    "page",
    1
  );

  const requestedPerPage = readPositiveQueryInteger(
    safeQuery.perPage,
    "perPage",
    DEFAULT_PER_PAGE
  );

  const perPage = Math.min(requestedPerPage, MAX_PER_PAGE);

  return {
    page,
    perPage,
    skip: (page - 1) * perPage,
    take: perPage
  };
}

export function parsePublishedFilter(query) {
  const value = query?.published;

  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== "string") {
    throw badRequest("invalid input", {
      published: "published must be true or false"
    });
  }

  if (value === "true") {
    return true;
  }

  if (value === "false") {
    return false;
  }

  throw badRequest("invalid input", {
    published: "published must be true or false"
  });
}