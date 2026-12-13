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
    const requests = [];
    p.on("request", (r) => requests.push(new URL(r.url()).pathname));
    await p.goto(url);
    await p.waitForSelector(".tile");
    assert.equal(await p.locator(".tile").count(), 12);
    const nav = await p.locator("nav").elementHandle();
    const tabs = await p.locator(".tabs").elementHandle();
    const snapshot = await p.locator("#snapshot").elementHandle();
    await p.click('a[data-kind="posts"]');
    await p.waitForSelector("#gallery .empty");
    await p.click('a[data-kind="stories"]');
    await p.waitForSelector(".tile");
    assert.ok(await tabs.evaluate((el) => el.isConnected));
    await p.locator(".tile").first().click();
    await p.waitForFunction(
      () => document.querySelector("dialog img")?.naturalWidth > 0,
    );
    await p.click("#playback");
    assert.equal(await p.getAttribute("#playback", "aria-label"), "Play story");
    await p.click("#metadata");
    assert.match(await p.innerText("#properties"), /216 × 360/);
    const first = await p.locator("dialog img").getAttribute("src");
    await p.keyboard.press("ArrowRight");
    assert.notEqual(await p.locator("dialog img").getAttribute("src"), first);
    await p.keyboard.press("Escape");
    await p.getByText("Calendar", { exact: true }).click();
    await p.locator(".month-grid button").first().click();
    await p.waitForSelector("dialog img");
    await p.keyboard.press("Escape");
    await p.getByText("On this day", { exact: true }).click();
    await p.waitForSelector("#anniversary input");
    await p.click('nav a[href="#Account"]');
    await p.click('[data-field="Username"]');
    await p.waitForSelector(".chosen");
    assert.equal(await p.locator(".event").count(), 1);
    await p.click('nav a[href="#Security"]');
    await p.click(".atlas button");
    assert.equal(
      await p.getAttribute(".atlas button", "aria-label"),
      "Zoom out",
    );
    await p.locator(".ranking").first().click();
    await p.waitForSelector("#rank-filter .chip");
    assert.equal(await p.locator(".event").count(), 2);
    await p.click('nav a[href="#Ads"]');
    await p.waitForSelector(".cloud a");
    assert.equal(await p.locator(".ranking").count(), 2);
    await p.click('nav a[href="#Threads"]');
    await p.waitForSelector(".post");
    assert.match(await p.innerText(".post"), /First hike/);
    await p.click("#theme");
    await p.click('nav a[href="#Insights"]');
    await p.waitForSelector(".trace");
    assert.equal(await p.locator("#volume strong").innerText(), "2");
    assert.equal(await p.locator(".heat button").count(), 84);
    await p.locator(".trace").press("End");
    assert.equal(await p.locator(".trace").getAttribute("aria-valuenow"), "2");
    await p.click(".monthly summary");
    assert.equal(await p.locator(".monthly dd").count(), 2);
    await p.click('[data-metric="stories"]');
    await p.waitForSelector(".patterns .ranks");
    assert.equal(await p.locator("#volume strong").innerText(), "12");
    assert.equal(await p.locator(".trace").getAttribute("aria-valuemax"), "1");
    assert.equal(await p.locator("#analysis .tabs").count(), 0);
    await p.goBack();
    await p.waitForSelector(".ranking");
    await p.click('nav a[href="#Connections"]');
    await p.waitForSelector(".person");
    assert.deepEqual(await p.locator(".segments b").allInnerTexts(), [
      "3",
      "4",
      "2",
    ]);
    await p.click(".segments .outgoing");
    await p.waitForSelector(".relation.outgoing");
    assert.equal(await p.locator(".person").count(), 2);
    await p.fill("#network-tools input", "@dimas");
    await p.press("#network-tools input", "Enter");
    await p.waitForFunction(
      () => document.querySelectorAll(".person").length === 1,
    );
    assert.equal(await p.locator(".person strong").innerText(), "dimas");
    await p.click('nav a[href="#Activity"]');
    await p.waitForSelector("#activity-year");
    await p.selectOption("#activity-year", "2025");
    await p.waitForSelector(".leaders a");
    const likes = Number(await p.locator(".leaders a b").first().innerText());
    assert.ok(likes > 0);
    await p.locator(".leaders a").first().click();
    await p.waitForFunction(() =>
      document.querySelector(".active-filters")?.textContent.includes("@nara"),
    );
    assert.equal(await p.locator("#feed article").count(), likes);
    await p.locator(".cal-grid button:enabled").first().click();
    await p.waitForFunction(
      () => document.querySelectorAll("#feed article").length === 1,
    );
    await p.click('.tabs a[href*="collections"]');
    await p.waitForSelector("#saved");
    assert.equal(await p.locator("#saved h2").innerText(), "Trail ideas");
    await p.click('nav a[href="#Changes"]');
    assert.ok(await nav.evaluate((el) => el.isConnected));
    assert.ok(await snapshot.evaluate((el) => el.isConnected));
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
    await p.fill("#filter", "Nar");
    const people = await p.locator("#people").elementHandle();
    const chat = await p.locator(".chat").first().elementHandle();
    requests.length = 0;
    await chat.click();
    await p.waitForSelector(".message");
    assert.equal(await p.locator(".message").count(), 3);
    assert.ok(await people.evaluate((el) => el.isConnected));
    assert.ok(await chat.evaluate((el) => el.isConnected));
    assert.equal(await p.inputValue("#filter"), "Nar");
    assert.deepEqual(
      requests.filter((r) => r.startsWith("/api/")),
      ["/api/items"],
    );
    assert.equal(await p.locator(".reactions").innerText(), "❤️");
    const original = await p.locator(".message").first().elementHandle();
    await p.click("#lookup");
    await p.fill("#lookupForm input", "coff");
    await p.waitForSelector(".target mark");
    assert.equal(await p.innerText("#matches"), "1 / 1");
    assert.ok(await original.evaluate((el) => el.isConnected));
    await p.fill("#lookupForm input", "no_such_phrase");
    await p.getByText("No matches", { exact: true }).waitFor();
    await p.click("#close-find");
    await p.fill("#filter", "☕");
    await p.waitForSelector(".hit mark");
    await p.fill("#filter", "");
    await p.click("#info");
    await p.waitForSelector(".shared-media img");
    await p.click(".shared-media [data-open]");
    await p.waitForSelector("dialog img");
    await p.keyboard.press("Escape");
    await p.click("#shared-links");
    await p.waitForSelector(".shared-links a");
    await p.fill("#jump-date", "2026-02-01");
    await p.click("#jump-form button");
    await p.waitForSelector(".target");
    assert.match(await p.locator(".target").innerText(), /Bandung/);
    await p.setViewportSize({ width: 375, height: 750 });
    await p.click("#menu");
    await p.click('nav a[href="#Search"]');
    const field = await p.locator("#findForm input").elementHandle();
    await p.locator("#category").evaluate((select) => {
      select.add(
        new Option(
          "Advertisers using your activity or information (2,400)",
          "long",
        ),
      );
      select.value = "long";
    });
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth),
      375,
    );
    await p.selectOption("#category", "Messages");
    await p.waitForURL(/section=Messages/);
    await p.fill("#findForm input", "coffee");
    await p.press("#findForm input", "Enter");
    await p.waitForSelector("#results article");
    assert.ok(await field.evaluate((el) => el === document.activeElement));
    assert.equal(await p.inputValue("#category"), "Messages");
    await p.getByText("View conversation").click();
    await p.waitForSelector(".target");
    assert.match(await p.locator(".target").innerText(), /coffee/);
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth),
      375,
    );
    await p.setViewportSize({ width: 1200, height: 800 });
    await p.route("**/api/items?*", async (route) => {
      const url = new URL(route.request().url());
      const offset = Number(url.searchParams.get("offset"));
      const items = Array.from({ length: 60 }, (_, i) => ({
        id: 600 - offset - i,
        title: "Nara",
        body: "Test message " + (600 - offset - i),
        media: [],
        links: [],
        stamp: 1768200000000 - (offset + i) * 1000,
        snapshot: 2,
      }));
      await route.fulfill({ json: { items, offset, more: offset < 540 } });
    });
    await p.locator(".chat").first().click();
    await p.waitForFunction(
      () => document.querySelectorAll(".message").length === 60,
    );
    for (let i = 0; i < 6; i++) {
      const anchor = await p.evaluate(() => {
        const stream = document.querySelector("#stream");
        stream.scrollTop = 8;
        const top = stream.querySelector(".message");
        return [top.id, top.getBoundingClientRect().top];
      });
      await p.waitForFunction(
        (id) => document.querySelector(".message").id !== id,
        anchor[0],
      );
      const top = await p
        .locator("#" + anchor[0])
        .evaluate((el) => el.getBoundingClientRect().top);
      assert.ok(Math.abs(top - anchor[1]) < 2);
    }
    assert.equal(await p.locator(".message").count(), 300);
    await p
      .locator("#stream")
      .evaluate((el) => (el.scrollTop = el.scrollHeight));
    await p.waitForSelector("#m540");
    await p.click(".to-latest");
    await p.waitForSelector("#m600");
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
