const assert = require("node:assert/strict");

module.exports = async function search(p) {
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
};
