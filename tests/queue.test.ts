import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { addJob, emptyStore, isStatus, loadStore, saveStore, setStatus, stats } from "../src/store.ts";
import { collectImages, queueImages } from "../src/queue.ts";

test("status transitions update counts", () => {
  const store = emptyStore();
  const job = addJob(store, "img/one.jpg", new Date("2024-01-01T00:00:00Z"));
  assert.equal(job.status, "pending");
  setStatus(store, job.id, "done", "caption saved");
  assert.equal(store.jobs[0].status, "done");
  assert.equal(store.jobs[0].note, "caption saved");
  assert.deepEqual(stats(store), { pending: 0, running: 0, done: 1, failed: 0 });
});

test("store round trips through a file", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "capq-store-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = join(dir, "nested", "q.json");
  const store = emptyStore();
  addJob(store, "img/one.jpg");
  await saveStore(file, store);
  const loaded = await loadStore(file);
  assert.equal(loaded.version, 1);
  assert.equal(loaded.jobs.length, 1);
  assert.equal(loaded.jobs[0].path, "img/one.jpg");
});

test("missing store starts empty", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "capq-empty-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const store = await loadStore(join(dir, "q.json"));
  assert.deepEqual(store, emptyStore());
});

test("image discovery walks nested folders", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "capq-images-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await mkdir(join(dir, "nested"));
  await writeFile(join(dir, "cover.JPG"), "x");
  await writeFile(join(dir, "notes.txt"), "x");
  await writeFile(join(dir, "nested", "plate.png"), "x");
  const images = await collectImages(dir);
  assert.deepEqual(images, [join(dir, "cover.JPG"), join(dir, "nested", "plate.png")]);
});

test("queueing twice does not duplicate jobs", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "capq-queue-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await writeFile(join(dir, "a.webp"), "x");
  const store = emptyStore();
  const first = await queueImages(store, dir);
  const second = await queueImages(store, dir);
  assert.equal(first.length, 1);
  assert.equal(second.length, 0);
  assert.equal(store.jobs.length, 1);
});

test("status names are validated", () => {
  assert.equal(isStatus("pending"), true);
  assert.equal(isStatus("paused"), false);
});
