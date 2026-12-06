const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const read = (name) => fs.readFileSync(path.join(root, name), "utf8");

test("pages assets use relative paths and standalone display", () => {
  const html = read("index.html");
  const app = read("app.js");
  const sw = read("sw.js");
  const manifest = JSON.parse(read("manifest.json"));

  assert.match(html, /rel="manifest" href="\.\/manifest\.json"/);
  assert.match(html, /rel="apple-touch-icon" href="\.\/icons\/apple-touch-icon\.png"/);
  assert.match(html, /href="\.\/styles\.css"/);
  assert.match(html, /src="\.\/model\.js"/);
  assert.match(html, /src="\.\/app\.js"/);
  assert.match(html, /apple-mobile-web-app-capable/);
  assert.doesNotMatch(html, /(?:src|href)="\//);

  assert.match(app, /register\("\.\/sw\.js"\)/);
  assert.match(app, /bellwork\.v1|STORAGE_KEY/);

  assert.equal(manifest.start_url, "./");
  assert.equal(manifest.scope, "./");
  assert.equal(manifest.display, "standalone");
  assert.ok(manifest.icons.length >= 2);
  for (const icon of manifest.icons) assert.match(icon.src, /^\.\//);

  assert.match(sw, /\.\/index\.html/);
  assert.match(sw, /\.\/sw\.js|\.\/app\.js/);
  assert.doesNotMatch(sw, /["']\/(?!\/)/);

  for (const icon of manifest.icons) {
    assert.ok(fs.existsSync(path.join(root, icon.src.slice(2))), icon.src);
  }
  assert.ok(fs.existsSync(path.join(root, "icons/apple-touch-icon.png")));

  const css = read("styles.css");
  assert.match(html, /viewport-fit=cover/);
  assert.match(html, /interactive-widget=resizes-content/);
  assert.match(css, /\.tabs\s*\{[^}]*env\(safe-area-inset-bottom\)/s);
  assert.doesNotMatch(css, /transform:\s*translateX/);
  assert.match(app, /visualViewport/);
  assert.match(app, /class="workout-foot"/);
  assert.match(sw, /bellwork-shell-v2/);
});
