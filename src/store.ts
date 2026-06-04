import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";

export type JobStatus = "pending" | "running" | "done" | "failed";

export interface Job {
  id: string;
  path: string;
  status: JobStatus;
  attempts: number;
  createdAt: string;
  updatedAt: string;
  note?: string;
}

export interface Store {
  version: 1;
  jobs: Job[];
}

const STATUSES: JobStatus[] = ["pending", "running", "done", "failed"];

export function isStatus(value: string): value is JobStatus {
  return (STATUSES as string[]).includes(value);
}

export function emptyStore(): Store {
  return { version: 1, jobs: [] };
}

export function parseStore(text: string): Store {
  const raw = JSON.parse(text) as Partial<Store>;
  if (raw.version !== 1 || !Array.isArray(raw.jobs)) {
    throw new Error("store must contain version 1 and a jobs array");
  }
  for (const job of raw.jobs) {
    if (!job || typeof job.id !== "string" || typeof job.path !== "string") {
      throw new Error("job entry is missing id or path");
    }
    if (!isStatus(job.status)) {
      throw new Error(`unknown job status: ${String(job.status)}`);
    }
  }
  return { version: 1, jobs: raw.jobs };
}

export async function loadStore(file: string): Promise<Store> {
  try {
    return parseStore(await readFile(file, "utf8"));
  } catch (error) {
    if ((error as { code?: string }).code === "ENOENT") {
      return emptyStore();
    }
    throw error;
  }
}

export async function saveStore(file: string, store: Store): Promise<void> {
  await mkdir(dirname(file), { recursive: true });
  const temp = `${file}.tmp`;
  await writeFile(temp, `${JSON.stringify(store, null, 2)}\n`, "utf8");
  await rename(temp, file);
}

export function addJob(store: Store, path: string, now = new Date()): Job {
  const stamp = now.toISOString();
  const job: Job = { id: randomUUID(), path, status: "pending", attempts: 0, createdAt: stamp, updatedAt: stamp };
  store.jobs.push(job);
  return job;
}

export function setStatus(store: Store, id: string, status: JobStatus, note?: string): Job {
  const job = store.jobs.find((entry) => entry.id === id);
  if (!job) {
    throw new Error(`job not found: ${id}`);
  }
  job.status = status;
  job.updatedAt = new Date().toISOString();
  if (note) {
    job.note = note;
  }
  return job;
}

export function listJobs(store: Store, status?: JobStatus): Job[] {
  return status ? store.jobs.filter((job) => job.status === status) : store.jobs;
}

export function stats(store: Store): Record<JobStatus, number> {
  const counts: Record<JobStatus, number> = { pending: 0, running: 0, done: 0, failed: 0 };
  for (const job of store.jobs) {
    counts[job.status] += 1;
  }
  return counts;
}
