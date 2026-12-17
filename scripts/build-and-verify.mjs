#!/usr/bin/env node
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync, execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

// 1. Minify CSS & JS with esbuild
execSync("npx --yes esbuild styles.css --minify --outfile=styles.min.css", { cwd: rootDir, stdio: "inherit" });
execSync("npx --yes esbuild script.js --minify --outfile=script.min.js", { cwd: rootDir, stdio: "inherit" });

// 2. Syntax-check JS files
for (const jsFile of ["script.js", "script.min.js", "live-audit.js", "sw.js"]) {
  execFileSync(process.execPath, ["--check", path.join(rootDir, jsFile)], { stdio: "pipe" });
}

// 3. All-route SEO & HTML verification gate
const INDEXABLE_HTML = [
  "index.html",
  "live-audit.html",
  "meta-tag-checklist.html",
  "serp-preview-guide.html",
  "open-graph-validator-guide.html",
  "meta-description-length.html",
  "title-tag-length.html",
  "twitter-card-validator-guide.html",
  "privacy-policy.html",
  "terms.html",
];

const titles = new Set();
const descriptions = new Set();
const canonicals = new Set();

for (const file of INDEXABLE_HTML) {
  const html = fs.readFileSync(path.join(rootDir, file), "utf8");
  const h1Count = (html.match(/<h1\b/gi) || []).length;
  assert.equal(h1Count, 1, `${file} must have exactly 1 <h1>, found ${h1Count}`);

  const title = html.match(/<title>([^<]+)<\/title>/i)?.[1]?.trim() || "";
  const desc = html.match(/<meta\s+name="description"\s+content="([^"]+)"/i)?.[1]?.trim() || "";
  const canon = html.match(/<link\s+rel="canonical"\s+href="([^"]+)"/i)?.[1]?.trim() || "";

  assert.ok(title.length > 10 && !titles.has(title), `Invalid/duplicate title in ${file}`);
  assert.ok(desc.length > 35 && !descriptions.has(desc), `Invalid/duplicate description in ${file}`);
  assert.ok(canon.startsWith("https://metacheckpro.com/") && !canonicals.has(canon), `Invalid/duplicate canonical in ${file}`);
  assert.equal(/\.html$/i.test(canon), false, `Canonical must be extensionless (matching Cloudflare Pages): ${canon}`);
  titles.add(title);
  descriptions.add(desc);
  canonicals.add(canon);

  assert.match(html, /<meta\s+property="og:title"/i, `${file} missing og:title`);
  assert.match(html, /<meta\s+property="og:description"/i, `${file} missing og:description`);
  assert.match(html, /<meta\s+property="og:image"/i, `${file} missing og:image`);
  assert.match(html, /<meta\s+name="twitter:card"/i, `${file} missing twitter:card`);
  assert.match(html, /class="skip-link"\s+href="#main"/i, `${file} missing skip-link`);
  assert.match(html, /<main[^>]+id="main"/i, `${file} missing <main id="main">`);
  assert.equal(/href=["']\s*["']/i.test(html), false, `${file} contains empty href=""`);

  // Every <img> must declare integer width and height
  for (const img of [...html.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0])) {
    assert.match(img, /\bwidth="\d+"/i, `${file} img missing integer width: ${img}`);
    assert.match(img, /\bheight="\d+"/i, `${file} img missing integer height: ${img}`);
  }

  // Verify local links and asset refs resolve to real files (supporting extensionless HTML)
  for (const m of html.matchAll(/(?:href|src)="(\/[^"#?]+)/gi)) {
    const rel = m[1].slice(1);
    if (!rel) continue;
    const existsDirect = fs.existsSync(path.join(rootDir, rel));
    const existsHtml = fs.existsSync(path.join(rootDir, `${rel}.html`));
    assert.ok(existsDirect || existsHtml, `${file} references missing path /${rel}`);
  }

  // Validate JSON-LD
  const ldBlocks = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  assert.ok(ldBlocks.length >= 1, `${file} missing JSON-LD`);
  for (const blk of ldBlocks) {
    const parsed = JSON.parse(blk[1]);
    const items = Array.isArray(parsed) ? parsed : parsed["@graph"] ? parsed["@graph"] : [parsed];
    for (const item of items) {
      assert.ok(item["@type"], `${file} JSON-LD item missing @type`);
    }
  }
}

const sitemap = fs.readFileSync(path.join(rootDir, "sitemap.xml"), "utf8");
for (const canon of canonicals) {
  assert.ok(sitemap.includes(`<loc>${canon}</loc>`), `sitemap.xml missing ${canon}`);
}

const robots = fs.readFileSync(path.join(rootDir, "robots.txt"), "utf8");
for (const bot of ["Googlebot", "OAI-SearchBot", "GPTBot", "ChatGPT-User", "PerplexityBot", "ClaudeBot", "Google-Extended"]) {
  assert.ok(robots.includes(`User-agent: ${bot}`), `robots.txt missing ${bot}`);
}

for (const reqFile of ["llms.txt", "llms-full.txt", "feed.xml", "404.html", "sw.js", "c4e8a1b7d9f2403e8b5c6a1d9e7f3a2b.txt"]) {
  const fp = path.join(rootDir, reqFile);
  assert.ok(fs.existsSync(fp) && fs.statSync(fp).size > 20, `Missing or empty ${reqFile}`);
}

console.log(`ALL CHECKS PASSED: ${INDEXABLE_HTML.length} HTML routes, minified bundles, JSON-LD, AI files, and JS syntax verified.`);
