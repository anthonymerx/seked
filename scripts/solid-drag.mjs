// Taking hold of the frustum, in Chromium and Firefox at 1440 and 390 px: a drag on the
// drawing's background turns the solid, a drag on a piece pulls the pieces apart, and the
// sliders stay in step.  Serves dist/ itself:
//   npm run build && node scripts/solid-drag.mjs        (SHOTS=<dir> saves mid-drag shots)
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium, firefox } from "playwright";

const PORT = 4398;
const URL = `http://127.0.0.1:${PORT}/seked/frustum.html?a=4&b=2&h=6&spread=0&turn=35&cut=50&part=all&step=0&source=100#pieces`;
const server = spawn(
  "npx",
  ["vite", "preview", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"],
  {
    stdio: "ignore",
    detached: true,
  },
);
const stop = () => {
  try {
    process.kill(-server.pid);
  } catch {}
};
process.on("exit", stop);
for (let i = 0; ; i++) {
  try {
    if ((await fetch(URL)).ok) break;
  } catch {}
  if (i > 100) throw new Error("vite preview did not start");
  await new Promise((r) => setTimeout(r, 200));
}
if (process.env.SHOTS) mkdirSync(process.env.SHOTS, { recursive: true });

for (const type of [chromium, firefox]) {
  const browser = await type.launch();
  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: width > 500 ? 900 : 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(URL);
    const turn = page.locator('[data-kit-drag][aria-label="Turn the solid"]');
    const pull = page.locator('[data-kit-drag][aria-label="Separate the pieces"]');
    const svg = page.locator("#solid-drawing svg");
    await svg.scrollIntoViewIfNeeded();
    assert.equal(await turn.getAttribute("aria-valuenow"), "35");
    assert.equal(await pull.getAttribute("aria-valuenow"), "0");

    // Turn: drag the background (a top corner of the drawing, away from every piece).
    let box = await svg.boundingBox();
    const from = { x: box.x + box.width * 0.12, y: box.y + box.height * 0.2 };
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + 80, from.y + 10, { steps: 8 });
    await page.mouse.up();
    assert.equal(
      await turn.getAttribute("aria-valuenow"),
      "55",
      "80 px of drag turns the solid 20 degrees",
    );
    assert.equal(await page.inputValue("#view-turn"), "55", "the turn slider follows");
    assert.equal(await pull.getAttribute("aria-valuenow"), "0", "turning does not separate");

    // Pull: take the knob on the outermost corner pyramid and drag it outward.
    await pull.scrollIntoViewIfNeeded();
    box = await svg.boundingBox();
    const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const k = await pull.boundingBox();
    const grip = { x: k.x + k.width / 2, y: k.y + k.height / 2 };
    const len = Math.hypot(grip.x - centre.x, grip.y - centre.y);
    const out = { x: (grip.x - centre.x) / len, y: (grip.y - centre.y) / len };
    await page.mouse.move(grip.x, grip.y);
    await page.mouse.down();
    await page.mouse.move(grip.x + out.x * 50, grip.y + out.y * 50, { steps: 6 });
    if (process.env.SHOTS)
      await page.screenshot({
        path: join(process.env.SHOTS, `${type.name()}-${width}-mid-drag.png`),
      });
    await page.mouse.up();
    const spread = Number(await pull.getAttribute("aria-valuenow"));
    assert.ok(spread >= 28 && spread <= 32, `50 px outward separates about 30 of 100 (${spread})`);
    assert.equal(await page.inputValue("#spread"), String(spread), "the separate slider follows");
    const translated = await page.evaluate(
      () => document.querySelector("#solid-drawing svg").dataset.spread,
    );
    assert.equal(translated, String(spread), "the drawing shows the pieces apart");

    // Drag a piece itself (not the knob): any piece pulls.
    const piece = page.locator("#solid-drawing .piece.wedges").first();
    const pb = await piece.boundingBox();
    const pc = { x: pb.x + pb.width / 2, y: pb.y + pb.height / 2 };
    const before = Number(await pull.getAttribute("aria-valuenow"));
    const pl = Math.hypot(pc.x - centre.x, pc.y - centre.y) || 1;
    await page.mouse.move(pc.x, pc.y);
    await page.mouse.down();
    await page.mouse.move(
      pc.x - ((pc.x - centre.x) / pl) * 30,
      pc.y - ((pc.y - centre.y) / pl) * 30,
      { steps: 5 },
    );
    await page.mouse.up();
    assert.ok(
      Number(await pull.getAttribute("aria-valuenow")) < before,
      "dragging a piece inward closes the solid",
    );

    await turn.focus();
    await page.keyboard.press("Home");
    assert.equal(await page.inputValue("#view-turn"), "10", "Home turns to the first view");
    await page.fill("#spread", "0");
    await page.dispatchEvent("#spread", "input");
    assert.equal(await pull.getAttribute("aria-valuenow"), "0", "the slider moves the knob");
    assert.deepEqual(errors, [], "no page errors");
    console.log(
      `${type.name()}-${width}: turn by dragging, pull by dragging, keys and sliders in step passed`,
    );
    await page.close();
  }
  await browser.close();
}
stop();
