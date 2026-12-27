// SPDX-License-Identifier: MIT
// Boost X 27 December round (boost-x-daily-20261227-2000) entry.
//
// Reads POSTS.json from MAKEFUN_BOT_DIR (default "."), validates that it
// contains 1-4 unique X status URLs from a single account, and writes the
// same {"posts": [...]} document to POSTS.json in MAKEFUN_OUTPUT_DIR
// (default "out"). Node.js 22 standard library only; no network access;
// deterministic output (input order preserved, fixed serialization).

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const botDir: string = process.env.MAKEFUN_BOT_DIR ?? ".";
const outputDir: string = process.env.MAKEFUN_OUTPUT_DIR ?? "out";

function fail(message: string): never {
  console.error(`error: ${message}`);
  process.exit(1);
}

interface PostsDocument {
  posts: string[];
}

function parsePosts(raw: string): string[] {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    fail("POSTS.json is not valid JSON");
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    fail('POSTS.json must be an object of the form {"posts": [...]}');
  }
  const posts: unknown = (data as Record<string, unknown>).posts;
  if (!Array.isArray(posts)) {
    fail('POSTS.json must contain a "posts" array');
  }
  for (const post of posts) {
    if (typeof post !== "string") {
      fail("every entry in \"posts\" must be a string URL");
    }
  }
  return posts as string[];
}

// Matches https://x.com/<account>/status/<numeric id> and returns the
// account handle (lowercased, since X handles are case-insensitive).
const STATUS_URL: RegExp =
  /^https:\/\/x\.com\/([A-Za-z0-9_]{1,15})\/status\/[0-9]+$/;

function validatePosts(posts: string[]): void {
  if (posts.length < 1 || posts.length > 4) {
    fail(`expected 1-4 posts, got ${posts.length}`);
  }
  const seen = new Set<string>();
  let account: string | null = null;
  for (const post of posts) {
    const match: RegExpExecArray | null = STATUS_URL.exec(post);
    if (match === null) {
      fail(`not an X status URL: ${post}`);
    }
    if (seen.has(post)) {
      fail(`duplicate post URL: ${post}`);
    }
    seen.add(post);
    const handle: string = match[1].toLowerCase();
    if (account === null) {
      account = handle;
    } else if (handle !== account) {
      fail(`posts must come from a single account, saw @${account} and @${handle}`);
    }
  }
}

function main(): void {
  const inputPath: string = join(botDir, "POSTS.json");
  let raw: string;
  try {
    raw = readFileSync(inputPath, "utf8");
  } catch {
    fail(`cannot read ${inputPath}`);
  }
  const posts: string[] = parsePosts(raw);
  validatePosts(posts);

  const document: PostsDocument = { posts };
  const serialized: string = `${JSON.stringify(document, null, 2)}\n`;

  mkdirSync(outputDir, { recursive: true });
  const outputPath: string = join(outputDir, "POSTS.json");
  writeFileSync(outputPath, serialized, "utf8");
  console.log(`wrote ${posts.length} post(s) to ${outputPath}`);
}

main();
