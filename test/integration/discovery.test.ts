import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { discoverSessions } from "../../src/index.js";

let root: string;

async function session(name: string, mtime: string): Promise<void> {
  const file = join(root, "proj", name);
  await writeFile(file, "{}\n");
  const time = new Date(mtime);
  await utimes(file, time, time);
}

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "session-scan-discovery-"));
  await mkdir(join(root, "proj"));
  await session("2026-10-20T01-00-00-000Z_resumed.jsonl", "2026-10-26T05:00:00Z");
  await session("2026-10-27T01-00-00-000Z_later.jsonl", "2026-10-27T05:00:00Z");
  await session("2026-10-20T01-00-00-000Z_stale.jsonl", "2026-10-21T05:00:00Z");
  await session("2026-10-26T01-00-00-000Z_inside.jsonl", "2026-10-26T02:00:00Z");
  await session("renamed_undated.jsonl", "2026-10-26T03:00:00Z");
});

afterAll(() => rm(root, { recursive: true, force: true }));

test("discovery loads the Pi adapter and matches sessions whose span overlaps the date range", async () => {
  const found: string[] = [];
  for await (const file of discoverSessions({
    source: "pi",
    sessionsDir: root,
    since: new Date("2026-10-26T00:00:00Z"),
    until: new Date("2026-10-26T23:59:59Z"),
  })) {
    found.push(file.split("/").pop()!.split("_")[1]!);
  }
  expect(found.sort()).toEqual(["inside.jsonl", "resumed.jsonl", "undated.jsonl"]);
});
