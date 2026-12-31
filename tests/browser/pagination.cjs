const assert = require("node:assert/strict");

module.exports = async function pagination(p) {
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
};
