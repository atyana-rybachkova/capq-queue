import test from "node:test";
import assert from "node:assert/strict";
import { addJob, emptyStore, listJobs, setStatus } from "../src/store.ts";

test("listJobs filters by status", () => {
  const store = emptyStore();
  const first = addJob(store, "img/a.jpg");
  const second = addJob(store, "img/b.jpg");
  setStatus(store, first.id, "done");
  assert.equal(listJobs(store, "done").length, 1);
  assert.equal(listJobs(store, "pending").length, 1);
  assert.equal(listJobs(store, "pending")[0].id, second.id);
});
