const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { createInterface } = require("node:readline");

async function test() {
  const demo = spawn("python3", ["demo.py"], {
    stdio: ["ignore", "pipe", "inherit"],
  });
  let browser;
  try {
    const lines = createInterface({ input: demo.stdout });
    let url;
    for await (const line of lines)
      if (line.startsWith("http://")) {
        url = line;
        break;
      }
    assert.ok(url);
    browser = await chromium.launch({
      executablePath: process.env.CHROME_PATH || undefined,
    });
    const p = await browser.newPage();
    p.setDefaultTimeout(8000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("response", (r) => {
      if (r.status() >= 400) errors.push(String(r.status()));
    });
    await p.goto(url);
    await p.waitForSelector(".tile");
    assert.equal(await p.locator(".tile").count(), 12);
    await p.locator(".tile").first().click();
    await p.waitForFunction(
      () => document.querySelector("dialog img")?.naturalWidth > 0,
    );
    const first = await p.locator("dialog img").getAttribute("src");
    await p.keyboard.press("ArrowRight");
    assert.notEqual(await p.locator("dialog img").getAttribute("src"), first);
    await p.keyboard.press("Escape");
    await p.click("#theme");
    await p.click('nav a[href="#Changes"]');
    await p.getByText("Followers · 1 missing").click();
    await p.waitForSelector("#diff article");
    assert.equal(await p.locator("#diff strong").innerText(), "rio");
    await p.getByText("Messages · 1 missing").click();
    await p.getByText("View conversation").click();
    await p.waitForSelector(".target");
    assert.match(await p.locator(".target").innerText(), /Sunrise/);
    await p.reload();
    await p.waitForSelector(".target");
    await p.selectOption("#snapshot", { index: 0 });
    await p.waitForSelector(".tile");
    await p.click('nav a[href="#Messages"]');
    await p.getByText("Include earlier messages").click();
    await p.getByText("Show this snapshot only").waitFor();
    await p.locator(".chat").first().click();
    await p.waitForSelector(".message");
    assert.equal(await p.locator(".message").count(), 3);
    await p.setViewportSize({ width: 375, height: 750 });
    await p.click("#menu");
    await p.click('nav a[href="#Search"]');
    await p.fill("#findForm input", "coffee");
    await p.press("#findForm input", "Enter");
    await p.getByText("View conversation").click();
    await p.waitForSelector(".target");
    assert.match(await p.locator(".target").innerText(), /coffee/);
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth),
      375,
    );
    assert.deepEqual(errors, []);
    console.log("Browser checks passed");
  } finally {
    await browser?.close();
    if (demo.exitCode === null) {
      const stopped = once(demo, "exit");
      demo.kill("SIGINT");
      await stopped;
    }
  }
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
