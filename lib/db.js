// Tiny JSON-file store (data/*.json). Fine for a college project / demo.
// For production, swap these two functions for a real database (Postgres, MongoDB, ...).
import fs from "fs/promises";
import path from "path";
import { createSerialQueue } from "./serial-queue.mjs";

const dir = path.join(process.cwd(), "data");
const enqueue = createSerialQueue();

export async function read(name) {
  try {
    return JSON.parse(await fs.readFile(path.join(dir, `${name}.json`), "utf8"));
  } catch {
    return [];
  }
}

async function write(name, data) {
  await fs.mkdir(dir, { recursive: true });
  const file = path.join(dir, `${name}.json`);
  await fs.writeFile(`${file}.tmp`, JSON.stringify(data, null, 2));
  await fs.rename(`${file}.tmp`, file);
}

// Read-modify-write one collection at a time so concurrent requests don't overwrite each other.
export function update(name, fn) {
  return enqueue(async () => {
    const data = await read(name);
    const result = await fn(data);
    await write(name, data);
    return result;
  });
}
