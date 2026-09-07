import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileDocStore, kvDocStore, memoryKvDocStore, readDoc, writeDoc, type DocStore } from "./storage";

/** One test body run against every implementation — the adapter contract. */
async function conformance(store: DocStore, tmp?: string) {
  assert.equal(await store.read("missing.json"), null);

  await store.write("a.json", JSON.stringify({ hello: "world" }));
  assert.equal(await store.read("a.json"), JSON.stringify({ hello: "world" }));

  await store.write("b.json", "{}");
  await store.write("c.txt", "not json suffix");
  const listed = await store.list("a");
  assert.deepEqual(listed, ["a.json"]);
  const allJson = (await store.list("")).filter((n) => n.endsWith(".json"));
  assert.ok(allJson.includes("a.json") && allJson.includes("b.json"));

  // Overwrite works.
  await store.write("a.json", '{"v":2}');
  assert.equal(await store.read("a.json"), '{"v":2}');

  if (tmp) {
    const raw = await fs.readFile(path.join(tmp, "a.json"), "utf8");
    assert.equal(raw, '{"v":2}');
  }
}

test("memory KV store passes the DocStore conformance suite", async () => {
  await conformance(memoryKvDocStore());
});

test("file store passes the DocStore conformance suite and writes real files", async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "di-store-"));
  await conformance(fileDocStore(tmp), tmp);
  await fs.rm(tmp, { recursive: true, force: true });
});

test("KV-backed DocStore (Workers-shaped binding) passes the conformance suite", async () => {
  // A minimal object shaped like a real Workers KV namespace.
  const backing = new Map<string, string>();
  const kv = {
    get: async (key: string) => backing.get(key) ?? null,
    put: async (key: string, value: string) => void backing.set(key, value),
    list: async ({ prefix }: { prefix?: string }) => ({
      keys: [...backing.keys()].filter((k) => !prefix || k.startsWith(prefix)).map((name) => ({ name })),
    }),
  };
  await conformance(kvDocStore(kv));
});

test("readDoc/writeDoc round-trip and tolerate corrupt bodies", async () => {
  const store = memoryKvDocStore({ "corrupt.json": "{not json" });
  await writeDoc("ok.json", { n: 42 });
  assert.deepEqual(await readDoc<{ n: number }>("ok.json"), { n: 42 });
  // Corrupt doc → null, not a throw (matches every fs store's catch behavior).
  const raw = await store.read("corrupt.json");
  assert.equal(raw, "{not json");
  assert.equal(await readDoc("corrupt.json"), null);
});

test("file store keeps the tmp+rename atomic write convention", async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "di-store-"));
  const store = fileDocStore(tmp);
  await store.write("atomic.json", "{}");
  // After a successful write no .tmp file remains.
  const files = await fs.readdir(tmp);
  assert.ok(!files.some((f) => f.endsWith(".tmp")));
  await fs.rm(tmp, { recursive: true, force: true });
});
