// The app's version number lives in four places. If they drift apart, phones either
// miss an update or keep reloading, so this test makes sure they always match.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("package.json, version.json and index.html all name the same version", () => {
  const version = JSON.parse(read("package.json")).version;
  assert.equal(JSON.parse(read("site/version.json")).version, version, "site/version.json");
  const html = read("site/index.html");
  assert.match(html, new RegExp(`APP_VERSION = "${version.replace(/\./g, "\\.")}"`), "APP_VERSION in index.html");
  assert.match(html, new RegExp(`app\\.js\\?v=${version.replace(/\./g, "\\.")}"`), "app.js?v= in index.html");
  assert.match(html, new RegExp(`style\\.css\\?v=${version.replace(/\./g, "\\.")}"`), "style.css?v= in index.html");
});
