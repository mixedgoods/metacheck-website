#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const KEY = "c4e8a1b7d9f2403e8b5c6a1d9e7f3a2b";
const HOST = "metacheckpro.com";
const KEY_LOCATION = `https://${HOST}/${KEY}.txt`;

const sitemap = fs.readFileSync(path.join(rootDir, "sitemap.xml"), "utf8");
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());

console.log(`Submitting ${urls.length} URLs to IndexNow using ${KEY_LOCATION}...`);
const res = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: HOST, key: KEY, keyLocation: KEY_LOCATION, urlList: urls }),
});
console.log(`IndexNow HTTP Status: ${res.status}`);
if (![200, 202].includes(res.status)) {
  console.error(await res.text().catch(() => ""));
  process.exit(1);
}
