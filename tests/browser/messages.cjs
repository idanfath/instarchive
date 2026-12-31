const assert = require("node:assert/strict");

module.exports = async function messages(p, requests) {
  await p.click('nav a[href="#Messages"]');
  await p.waitForSelector(".chat");
  assert.equal(await p.getByText("Include earlier messages").count(), 0);
  await p.fill("#filter", "Nar");
  const people = await p.locator("#people").elementHandle();
  const chat = await p.locator(".chat").first().elementHandle();
  requests.length = 0;
  await chat.click();
  await p.waitForSelector(".message");
  assert.equal(await p.locator(".message").count(), 3);
  assert.match(await p.innerText(".message .origin"), /Only in 14 Jan 2026 export/);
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
};
