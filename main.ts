// boost-x-daily-20261218-2000 entry validator.
//
// Reads POSTS.json next to this file, verifies the list of X post URLs
// (1-4 entries, well-formed status links, no duplicates, ids in strictly
// ascending numeric order), then copies POSTS.json into the output
// directory given as argv[2] (or the current directory when omitted).

import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const sourcePath = join(here, "POSTS.json");
const outDir = resolve(
  process.argv[2] ?? process.env.MAKEFUN_OUTPUT_DIR ?? ".",
);

function fail(message: string): never {
  console.error(`boost entry check failed: ${message}`);
  process.exit(1);
}

let raw: string;
try {
  raw = readFileSync(sourcePath, "utf8");
} catch {
  fail(`cannot read ${sourcePath}`);
}

let data: unknown;
try {
  data = JSON.parse(raw!);
} catch {
  fail("POSTS.json is not valid JSON");
}

const posts = (data as { posts?: unknown }).posts;
if (!Array.isArray(posts)) {
  fail('POSTS.json must contain a "posts" array');
}
if (posts.length < 1 || posts.length > 4) {
  fail(`expected 1-4 posts, found ${posts.length}`);
}

// Every post must come from the entrant's own account; a stray handle
// usually means a pool post URL was pasted instead of the quote post.
const expectedHandle = "sjwlowic";
const urlPattern = /^https:\/\/x\.com\/([A-Za-z0-9_]+)\/status\/(\d+)$/;
const ids: bigint[] = [];
const seen = new Set<string>();

for (const entry of posts) {
  if (typeof entry !== "string") {
    fail("every post entry must be a string URL");
  }
  const match = urlPattern.exec(entry);
  if (!match) {
    fail(`not an x.com status URL: ${entry}`);
  }
  if (match[1] !== expectedHandle) {
    fail(`post is not from @${expectedHandle}: ${entry}`);
  }
  if (seen.has(entry)) {
    fail(`duplicate post URL: ${entry}`);
  }
  seen.add(entry);
  ids.push(BigInt(match[2]));
}

for (let i = 1; i < ids.length; i++) {
  if (ids[i] <= ids[i - 1]) {
    fail(
      `post ids must be in strictly ascending order (${ids[i - 1]} then ${ids[i]})`,
    );
  }
}

mkdirSync(outDir, { recursive: true });
copyFileSync(sourcePath, join(outDir, "POSTS.json"));

console.log(
  `boost-x-daily-20261218-2000: ${posts.length} post(s) validated, ` +
    `ids ${ids[0]}..${ids[ids.length - 1]}, copied POSTS.json to ${outDir}`,
);
process.exit(0);
