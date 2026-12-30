"use strict";
// Verificação opt-in de metadados públicos. Nada é gravado no Firebase real.
const assert = require("node:assert/strict");
const { sync } = require("../../database/streaming-catalog-service");
const values = new Map();
const ref = (name) => ({
  once: async () => ({ val: () => values.get(name) || null }),
  set: async (value) => values.set(name, value),
  update: async (patch) => {
    for (const [key, value] of Object.entries(patch))
      values.set(name ? name + "/" + key : key, value);
  },
  transaction: async (change) => {
    const value = change(values.get(name) || null);
    if (value !== undefined) values.set(name, value);
    return {
      committed: value !== undefined,
      snapshot: { val: () => values.get(name) },
    };
  },
  orderByKey() {
    return this;
  },
  limitToFirst() {
    return this;
  },
});
(async () => {
  const db = { ref: (name = "") => ref(name) };
  const result = await sync(db);
  assert.ok(result.count > 0);
  assert.ok(
    [...values.entries()]
      .filter(([key]) => key.startsWith("streamingImported/"))
      .every(([, value]) => value.playable === false),
  );
  assert.equal((await sync(db)).skipped, true);
  console.log(
    JSON.stringify({
      count: result.count,
      errors: result.errors,
      cacheSixHours: true,
      realFirebaseWrites: 0,
    }),
  );
})().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
