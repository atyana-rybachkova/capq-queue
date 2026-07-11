# capq-queue

A small local queue for image-captioning jobs. The tool records file paths, job status, timestamps, and optional notes in a JSON store so batches can be inspected without a database.

## Quick start

Clone and run with Node 22:

```sh
git clone https://github.com/atyana-rybachkova/capq-queue
cd capq-queue
node --experimental-strip-types src/cli.ts add img/ --store q.json
```

The command prints one line per newly queued image:

```text
queued 3 image(s)
4f0c... pending img/cover.jpg
9a1d... pending img/plate-01.png
2b7e... pending img/nested/detail.webp
```

## Model

The store is a versioned JSON document with a single `jobs` array. Each job carries an id, path, status, attempt count, and creation/update timestamps. Statuses are `pending`, `running`, `done`, and `failed`.

`add` scans a file or directory recursively for common image extensions and skips paths already present in the store. This keeps repeated scans idempotent.

## Commands

| Command | Purpose |
| --- | --- |
| `add <path>` | Queue image files under a file or directory. |
| `list` | Print jobs, optionally filtered with `--status`. |
| `status <id> <state>` | Move a job to a new state; `--note` stores a short reason. |
| `stats` | Print counts for each status as JSON. |

Common options:

| Option | Default | Meaning |
| --- | --- | --- |
| `--store <file>` | `q.json` | Path to the JSON store. |
| `--status <state>` | unset | Filter for `list`. |
| `--note <text>` | unset | Annotation for `status`. |

Exit codes are `0` for success and `1` for usage or store errors. Output is line-oriented for `list` and `status`, JSON for `stats`.

## Output examples

```sh
node --experimental-strip-types src/cli.ts list --status pending --store q.json
```

```text
4f0c... pending img/cover.jpg
9a1d... pending img/plate-01.png
```

```sh
node --experimental-strip-types src/cli.ts stats --store q.json
```

```json
{"pending":2,"running":0,"done":1,"failed":0}
```

## Project layout

- `src/store.ts` — store validation, loading, saving, and status updates.
- `src/queue.ts` — image discovery and idempotent queue insertion.
- `src/cli.ts` — command parsing and terminal output.
- `tests/queue.test.ts` — store and queue behaviour under the Node test runner.

Writes use a temporary file followed by `rename`, so a failed write does not leave a half-written store.

## Development and tests

```sh
npm test
```

The test suite creates temporary directories, checks recursive image discovery, exercises status transitions, and verifies that repeated scans do not duplicate jobs.

## Limitations

This is a local coordination tool, not a worker scheduler. It does not watch directories, retry failed jobs, or coordinate concurrent writers. Treat the JSON store as a single-writer file and keep backups when running large batches.
