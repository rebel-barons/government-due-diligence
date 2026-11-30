// Tell IndexNow search engines (Bing, Yandex, Naver, Seznam...) about the site's URLs.
// Runs after a GitHub Pages deploy. Reads the live sitemap.xml and posts every <loc>.
// The key is public by design: it is served at KEY_LOCATION, under the site's own path,
// which also limits the submission scope to that path.
// Usage: node scripts/indexnow.mjs https://<owner>.github.io/<repo>
import { readdirSync } from "node:fs";

const site = (process.argv[2] || "").replace(/\/$/, "");
if (!site.startsWith("https://")) throw new Error("usage: node scripts/indexnow.mjs https://<host>/<path>");
const keyFile = readdirSync(new URL("../public/", import.meta.url)).find((f) => /^[0-9a-f]{32}\.txt$/.test(f));
if (!keyFile) throw new Error("no IndexNow key file in public/");
const key = keyFile.replace(/\.txt$/, "");

const xml = await (await fetch(`${site}/sitemap.xml`)).text();
const urlList = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).filter((u) => u.startsWith(site + "/"));
if (urlList.length === 0) throw new Error("sitemap has no URLs");

const res = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: new URL(site).host, key, keyLocation: `${site}/${keyFile}`, urlList }),
});
console.log(`IndexNow: ${urlList.length} URLs -> HTTP ${res.status}`);
// 200/202 = accepted. Do not fail the deploy on other answers; the log is enough.
