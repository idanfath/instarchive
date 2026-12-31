const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { createInterface } = require("node:readline");

module.exports = async function singleSnapshot(browser) {
  // Verify single-snapshot account looks and behaves unchanged (no Combined option)
  const single = spawn(
    "python3",
    [
      "-c",
      "import tempfile; from pathlib import Path; from demo import sample; from archive.importer import build; from archive.server import server\n" +
        "with tempfile.TemporaryDirectory() as t:\n" +
        "  r = Path(t); sample(r, 'zora'); build(r)\n" +
        "  with server(r, 0) as h:\n" +
        "    print(f'http://127.0.0.1:{h.server_port}', flush=True)\n" +
        "    try: h.serve_forever()\n" +
        "    except KeyboardInterrupt: pass\n",
    ],
    { stdio: ["ignore", "pipe", "inherit"] },
  );
  try {
    let singleUrl;
    for await (const line of createInterface({ input: single.stdout }))
      if (line.startsWith("http://")) {
        singleUrl = line;
        break;
      }
    const sp = await browser.newPage();
    sp.setDefaultTimeout(8000);
    const sErrors = [];
    sp.on("pageerror", (e) => sErrors.push(e.message));
    sp.on("response", (r) => {
      if (r.status() >= 400) sErrors.push(String(r.status()));
    });
    await sp.goto(singleUrl);
    await sp.waitForSelector("#snapshot");
    assert.equal(await sp.locator("#snapshot").isDisabled(), true);
    assert.equal(await sp.locator("#snapshot option").count(), 1);
    assert.equal(await sp.locator('#snapshot option[value="combined"]').count(), 0);
    await sp.click('nav a[href="#Connections"]');
    await sp.waitForSelector("#network");
    assert.equal(await sp.locator(".scope-note").count(), 0);
    await sp.click('nav a[href="#Messages"]');
    await sp.waitForSelector(".chat");
    assert.equal(await sp.getByText("Include earlier messages").count(), 0);
    assert.deepEqual(sErrors, []);
    await sp.close();
  } finally {
    if (single.exitCode === null) {
      const stopped = once(single, "exit");
      single.kill("SIGINT");
      await stopped;
    }
  }
};
