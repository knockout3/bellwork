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
  assert.match(tabsRule[0], /left:\s*12px/);
  assert.match(tabsRule[0], /right:\s*12px/);
  assert.match(tabsRule[0], /bottom:\s*calc\(var\(--tab-float\) \+ env\(safe-area-inset-bottom\)\)/);
  assert.match(tabsRule[0], /border-radius:\s*999px/);
  assert.match(css, /--tab-float:\s*10px/);
  assert.match(css, /body\.in-workout main/);
  const tabBtn = css.match(/\.tabs button\s*\{[^}]*\}/);
  assert.ok(tabBtn, "tab button rule exists");
  assert.match(tabBtn[0], /min-height:\s*48px/);
  assert.match(tabBtn[0], /min-width:\s*44px/);
  assert.match(html, /data-tab="today"/);
  assert.match(html, /data-tab="workout"/);
  assert.match(html, /data-tab="progress"/);
  assert.match(html, /data-tab="plans"/);
  assert.match(html, /aria-label="Today"/);
  assert.match(app, /hashchange/);
  assert.match(app, /popstate/);
  assert.match(app, /pushState/);
  assert.match(app, /parseTab/);
  assert.match(css, /min-height:\s*100vh/);
  assert.match(css, /min-height:\s*100dvh/);
  assert.match(css, /padding:\s*env\(safe-area-inset-top\)/);
  assert.doesNotMatch(css, /transform:\s*translateX/);
  assert.doesNotMatch(app, /visualViewport/);
  assert.doesNotMatch(app, /style\.height/);
  assert.match(app, /class="workout-foot"/);
  assert.match(sw, /bellwork-shell-v10/);
  assert.match(app, /navigator\.wakeLock/);
  assert.match(app, /5-Min Daily DB/);
  assert.match(sw, /skipWaiting\(\)/);
  assert.match(sw, /clients\.claim\(\)/);
  assert.doesNotMatch(sw, /cache\.put/);
  assert.match(sw, /cache\.addAll/);

  const check = css.match(/^\.check\s*\{[^}]*\}/m);
  assert.ok(check, "check rule exists");
  assert.match(check[0], /width:\s*44px/);
  assert.match(check[0], /height:\s*44px/);
  assert.match(css, /\.check-row \.check\s*\{[^}]*height:\s*44px/);
  assert.match(css, /grid-template-columns:\s*44px 28px/);
  const formBtn = css.match(/\.form-btn\s*\{[^}]*\}/);
  assert.ok(formBtn, "form button rule exists");
  assert.match(formBtn[0], /min-width:\s*44px/);
  assert.match(formBtn[0], /min-height:\s*44px/);
  assert.match(css, /\.form-demo\s*\{[^}]*min-height:\s*44px/);
  assert.match(app, /progress-chart/);
  assert.match(app, /Max Weight/);
  assert.match(app, /Total Volume/);
  assert.match(app, /toggle-form/);
  assert.match(app, /youtube\.com\/results\?search_query=|demoUrl/);
  assert.doesNotMatch(html, /cdn\.|chart\.js|googleapis/);
  assert.doesNotMatch(app, /cdn\.|chart\.js|googleapis/);

  const workflow = read(".github/workflows/test.yml");
  assert.match(workflow, /node --test/);
  assert.match(workflow, /pull_request/);
  assert.match(workflow, /push/);
});

test("installed PWA keeps the shell, clock, and audio recoverable", () => {
  const app = read("app.js");
  const html = read("index.html");
  assert.match(app, /wakeLock\.request\("screen"\)/);
  assert.match(app, /visibilitychange/);
  assert.match(app, /pageshow/);
  assert.match(app, /controllerchange/);
  assert.match(app, /storage\.persist/);
  assert.match(app, /navigator\.share/);
  assert.match(app, /state === "running"/);
  assert.match(app, /EMOM_STORAGE_KEY/);
  assert.match(app, /CORRUPT_STORAGE_KEY/);
  assert.match(app, /download-corrupt/);
  assert.match(app, /start-fresh/);
  assert.match(html, /id="update-banner"/);
  assert.match(html, /id="backup-reminder"/);
  assert.match(html, /id="download-corrupt"/);
});
