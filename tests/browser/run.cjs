const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { createInterface } = require("node:readline");
const combined = require("./combined.cjs");
const singleSnapshot = require("./singleSnapshot.cjs");
const archive = require("./archive.cjs");
const messages = require("./messages.cjs");
const search = require("./search.cjs");
const pagination = require("./pagination.cjs");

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
    const requests = [];
    p.on("request", (r) => requests.push(new URL(r.url()).pathname));
    await p.goto(url);
    await p.waitForSelector(".tile");
    await combined(p);
    const nav = await p.locator("nav").elementHandle();
    const snapshot = await p.locator("#snapshot").elementHandle();
    await archive(p, nav, snapshot);
    await messages(p, requests);
    await search(p);
    await pagination(p);
    assert.deepEqual(errors, []);
    await singleSnapshot(browser);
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
