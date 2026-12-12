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
  const tabsRule = css.match(/\.tabs\s*\{[^}]*\}/s);
  assert.ok(tabsRule, "tabs rule exists");
  assert.match(tabsRule[0], /position:\s*fixed/);
  assert.match(tabsRule[0], /left:\s*0/);
  assert.match(tabsRule[0], /right:\s*0/);
  assert.match(tabsRule[0], /bottom:\s*0/);
  assert.match(tabsRule[0], /padding-bottom:\s*env\(safe-area-inset-bottom\)/);
  assert.match(css, /min-height:\s*100vh/);
  assert.match(css, /min-height:\s*100dvh/);
  assert.match(css, /padding:\s*env\(safe-area-inset-top\)/);
  assert.doesNotMatch(css, /transform:\s*translateX/);
  assert.doesNotMatch(app, /visualViewport/);
  assert.doesNotMatch(app, /style\.height/);
  assert.match(app, /class="workout-foot"/);
  assert.match(sw, /bellwork-shell-v4/);
  assert.match(app, /audioCtx\.state !== "running"/);
  assert.match(app, /navigator\.wakeLock/);
  assert.match(app, /5-Min Daily DB/);
  assert.match(sw, /skipWaiting\(\)/);
  assert.match(sw, /clients\.claim\(\)/);
});
