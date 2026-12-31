const assert = require("node:assert/strict");

module.exports = async function archive(p, nav, snapshot) {
  const tabs = await p.locator(".tabs").elementHandle();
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
  assert.equal(await p.locator("#volume strong").innerText(), "3");
  assert.equal(await p.locator(".heat button").count(), 84);
  await p.locator(".trace").press("End");
  assert.equal(await p.locator(".trace").getAttribute("aria-valuenow"), "2");
  await p.click(".monthly summary");
  assert.equal(await p.locator(".monthly dd").count(), 2);
  await p.click('[data-metric="stories"]');
  await p.waitForSelector(".patterns .ranks");
  assert.equal(await p.locator("#volume strong").innerText(), "13");
  assert.equal(await p.locator(".trace").getAttribute("aria-valuemax"), "2");
  assert.equal(await p.locator("#analysis .tabs").count(), 0);
  await p.goBack();
  await p.waitForSelector(".ranking");
  await p.click('nav a[href="#Connections"]');
  await p.waitForSelector(".person");
  assert.match(await p.innerText(".scope-note"), /latest snapshot/i);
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
  assert.equal(await p.locator("#saved .action-row").count(), 2);
  await p.locator("#saved .origin").scrollIntoViewIfNeeded();
  assert.match(await p.innerText("#saved .origin"), /Only in 14 Jan 2026 export/);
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
  await p.selectOption("#snapshot", "combined");
  await p.waitForSelector(".tile");
};
