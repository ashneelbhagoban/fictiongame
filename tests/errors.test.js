
import test from "node:test";
import assert from "node:assert/strict";

import { mapPrismaError } from "../src/errors.js";
import {
  parseId,
  parsePagination,
  readString
} from "../src/validation.js";

test("P2002 maps to 409", () => {
  assert.equal(
    mapPrismaError({ code: "P2002" }).status,
    409
  );
});

test("P2025 maps to 404", () => {
  assert.equal(
    mapPrismaError({ code: "P2025" }).status,
    404
  );
});

test("P2003 maps to 409", () => {
  assert.equal(
    mapPrismaError({ code: "P2003" }).status,
    409
  );
});

test("unknown Prisma errors return null", () => {
  assert.equal(
    mapPrismaError({ code: "UNKNOWN" }),
    null
  );

  assert.equal(mapPrismaError(null), null);
});

test("parseId accepts a positive integer string", () => {
  assert.equal(parseId("12"), 12);
});

test("parseId rejects invalid values", () => {
  for (const value of [
    "abc",
    "1.5",
    "-3",
    "0",
    ["1"]
  ]) {
    assert.throws(() => parseId(value));
  }
});

test("parsePagination clamps perPage to 50", () => {
  const result = parsePagination({
    page: "1",
    perPage: "1000"
  });

  assert.equal(result.perPage, 50);
  assert.equal(result.take, 50);
  assert.equal(result.skip, 0);
});

test("parsePagination rejects invalid page size", () => {
  assert.throws(() => {
    parsePagination({
      perPage: "abc"
    });
  });
});

test("readString trims input", () => {
  assert.equal(
    readString({ title: "  Example  " }, "title"),
    "Example"
  );
});

test("readString rejects a missing required field", () => {
  assert.throws(
    () => readString({}, "title"),
    /invalid input/
  );
});