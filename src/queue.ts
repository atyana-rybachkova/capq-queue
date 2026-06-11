import { readdir, stat } from "node:fs/promises";
import { extname, join } from "node:path";
import { addJob } from "./store.ts";
import type { Job, Store } from "./store.ts";

const IMAGE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif", ".tif", ".tiff"]);

export function isImage(path: string): boolean {
  return IMAGE_EXTENSIONS.has(extname(path).toLowerCase());
}

async function walk(root: string): Promise<string[]> {
  const entries = await readdir(root, { withFileTypes: true });
  const found: string[] = [];
  for (const entry of entries) {
    const path = join(root, entry.name);
    if (entry.isDirectory()) {
      found.push(...(await walk(path)));
    } else if (entry.isFile() && isImage(entry.name)) {
      found.push(path);
    }
  }
  return found;
}

export async function collectImages(root: string): Promise<string[]> {
  const info = await stat(root);
  if (info.isFile()) {
    return isImage(root) ? [root] : [];
  }
  if (!info.isDirectory()) {
    return [];
  }
  const files = await walk(root);
  files.sort();
  return files;
}

export async function queueImages(store: Store, root: string): Promise<Job[]> {
  const images = await collectImages(root);
  const known = new Set(store.jobs.map((job) => job.path));
  const added: Job[] = [];
  for (const path of images) {
    if (!known.has(path)) {
      added.push(addJob(store, path));
      known.add(path);
    }
  }
  return added;
}
