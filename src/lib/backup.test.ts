import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { snapshotName, prunePlan, backupStores, backupStoresDaily, RETAIN_SNAPSHOTS } from "./backup";

test("snapshotName is a UTC YYYY-MM-DD stamp", () => {
  const name = snapshotName(new Date("2026-09-06T03:41:00Z"));
  assert.equal(name, "2026-09-06");
});

test("prunePlan keeps the newest N snapshots, oldest deleted first", () => {
  const files = ["2026-08-20", "2026-09-01", "2026-08-25", "2026-09-05", "2026-08-30"];
  assert.deepEqual(prunePlan(files, 3), ["2026-08-20", "2026-08-25"]);
  assert.deepEqual(prunePlan(files, 10), []);
  assert.deepEqual(prunePlan([], 3), []);
});

test("backupStores copies only top-level JSON stores into a day folder", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "ni-backup-"));
  try {
    await fs.writeFile(path.join(dir, "stories.json"), '{"ok":1}');
    await fs.writeFile(path.join(dir, "ideas.json"), '{"ok":2}');
    await fs.mkdir(path.join(dir, "img-cache")); // ignored: not a .json file
    await fs.writeFile(path.join(dir, "portrait.jpg"), "bin"); // ignored

    const result = await backupStores({ now: new Date("2026-09-06T10:00:00Z"), dataDir: dir });
    assert.equal(result.stamp, "2026-09-06");
    assert.deepEqual(result.copied.sort(), ["ideas.json", "stories.json"]);
    assert.deepEqual(result.skipped, []);

    const restored = JSON.parse(
      await fs.readFile(path.join(result.dir, "stories.json"), "utf8"),
    );
    assert.equal(restored.ok, 1);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("backupStoresDaily runs once per day and prunes beyond retention", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "ni-backup-"));
  try {
    await fs.writeFile(path.join(dir, "themes.json"), "{}");

    const first = await backupStoresDaily({ now: new Date("2026-09-06T10:00:00Z"), dataDir: dir });
    assert.equal(first.ran, true);
    const second = await backupStoresDaily({ now: new Date("2026-09-06T18:00:00Z"), dataDir: dir });
    assert.equal(second.ran, false);

    // Fabricate RETAIN_SNAPSHOTS + 2 old day dirs; today must survive pruning.
    const backupDir = path.join(dir, "backups");
    for (let i = 0; i < RETAIN_SNAPSHOTS + 2; i++) {
      const day = new Date(Date.UTC(2026, 5, 1 + i)); // June 1.., before today
      await fs.mkdir(path.join(backupDir, snapshotName(day)), { recursive: true });
    }
    const third = await backupStoresDaily({ now: new Date("2026-09-07T08:00:00Z"), dataDir: dir });
    assert.equal(third.ran, true);
    assert.ok((third.result?.pruned.length ?? 0) >= 2);
    const remaining = (await fs.readdir(backupDir, { withFileTypes: true }))
      .filter((d) => d.isDirectory()).map((d) => d.name);
    assert.ok(remaining.length <= RETAIN_SNAPSHOTS);
    assert.ok(remaining.includes("2026-09-07"));
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
