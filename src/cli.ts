import { loadStore, saveStore, listJobs, setStatus, stats, isStatus } from "./store.ts";
import type { JobStatus } from "./store.ts";
import { queueImages } from "./queue.ts";

interface Options {
  store: string;
  status?: string;
  note?: string;
  positional: string[];
}

function parseArgs(argv: string[]): Options {
  const options: Options = { store: "q.json", positional: [] };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--store" || arg === "--status" || arg === "--note") {
      const value = argv[index + 1];
      if (!value) {
        throw new Error(`${arg} needs a value`);
      }
      if (arg === "--store") options.store = value;
      if (arg === "--status") options.status = value;
      if (arg === "--note") options.note = value;
      index += 1;
    } else if (arg.startsWith("--")) {
      throw new Error(`unknown option: ${arg}`);
    } else {
      options.positional.push(arg);
    }
  }
  return options;
}

function printHelp(): void {
  console.log("usage: capq <add|list|status|stats> [options]");
  console.log("  add <path> --store q.json");
  console.log("  list [--status pending] --store q.json");
  console.log("  status <id> <state> [--note text] --store q.json");
  console.log("  stats --store q.json");
}

export async function run(argv: string[]): Promise<number> {
  if (argv.includes("--help") || argv[0] === "help") {
    printHelp();
    return 0;
  }
  const options = parseArgs(argv);
  const [command, first, second] = options.positional;
  const store = await loadStore(options.store);

  if (command === "add") {
    if (!first) throw new Error("add needs a file or directory");
    const added = await queueImages(store, first);
    if (added.length > 0) await saveStore(options.store, store);
    console.log(`queued ${added.length} image(s)`);
    for (const job of added) {
      console.log(`${job.id} | ${job.status} | ${job.path}`);
    }
    return 0;
  }

  if (command === "list") {
    const status = options.status;
    if (status && !isStatus(status)) {
      throw new Error(`unknown status: ${status}`);
    }
    const jobs = listJobs(store, status as JobStatus | undefined);
    if (jobs.length === 0) {
      console.log("no jobs");
      return 0;
    }
    for (const job of jobs) {
      console.log(`${job.id} | ${job.status} | ${job.path}`);
    }
    return 0;
  }

  if (command === "status") {
    if (!first || !second) throw new Error("status needs an id and a state");
    if (!isStatus(second)) throw new Error(`unknown status: ${second}`);
    setStatus(store, first, second, options.note);
    await saveStore(options.store, store);
    console.log(`${first} -> ${second}`);
    return 0;
  }

  if (command === "stats") {
    console.log(JSON.stringify(stats(store)));
    return 0;
  }

  throw new Error(`unknown command: ${command ?? "(none)"}`);
}

async function main(): Promise<void> {
  try {
    process.exitCode = await run(process.argv.slice(2));
  } catch (error) {
    console.error((error as Error).message);
    process.exitCode = 1;
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await main();
}
