const assert = require("node:assert/strict");

module.exports = async function combined(p) {
  assert.equal(await p.inputValue("#snapshot"), "combined");
  assert.equal(await p.locator(".tile").count(), 13);
  assert.equal(await p.locator(".tileorigin").count(), 1);
  assert.equal(await p.locator(".tile .unavailable").count(), 0);
  // All 13 story thumbnails load (including media fallback for hike0.png missing in newer snapshot)
  await p.waitForFunction(() => {
    const imgs = [...document.querySelectorAll(".tile img")];
    return imgs.length === 13 && imgs.every((img) => img.complete && img.naturalWidth > 0);
  });
  // Check older-only story origin badge inside lightbox
  await p.locator(".tile:has(.tileorigin)").click();
  await p.waitForSelector("dialog .lightbar .origin");
  assert.match(await p.innerText("dialog .lightbar .origin"), /Only in 14 Jan 2026 export/);
  await p.click("#metadata");
  assert.match(await p.innerText("#properties"), /Only in 14 Jan 2026 export/);
  await p.keyboard.press("Escape");
  // Switch to latest single snapshot: 12 stories, no origin badges, missing hike0.png unavailable
  await p.selectOption("#snapshot", { index: 1 });
  await p.waitForFunction(() => document.querySelectorAll(".tile").length === 12);
  assert.equal(await p.locator(".tileorigin").count(), 0);
  assert.equal(await p.locator(".tile .unavailable").count(), 1);
  await p.reload();
  await p.waitForSelector(".tile");
  assert.equal(await p.locator(".tile").count(), 12);
  await p.click('nav a[href="#Messages"]');
  await p.getByText("Include earlier messages").click();
  await p.getByText("Show this snapshot only").waitFor();
  await p.locator(".chat").first().click();
  await p.waitForFunction(() => document.querySelectorAll(".message").length === 3);
  await p.getByText("Show this snapshot only").click();
  await p.getByText("Include earlier messages").waitFor();
  // Switch back to Combined
  await p.selectOption("#snapshot", "combined");
  await p.waitForFunction(() => document.querySelectorAll(".tile").length === 13);
  await p.reload();
  await p.waitForSelector(".tile");
  assert.equal(await p.inputValue("#snapshot"), "combined");
  assert.equal(await p.locator(".tile").count(), 13);
};
