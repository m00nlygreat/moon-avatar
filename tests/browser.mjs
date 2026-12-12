import test from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { readFile } from "node:fs/promises";

test("독립 HTML과 SDK", { timeout: 40000 }, async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME_PATH });
  try {
    const p = await b.newPage({
      viewport: { width: 1240, height: 980 },
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(4000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 200));
    });
    await p.goto(
      new URL("../apps/playground/dist/index.html", import.meta.url).href,
    );
    await p.waitForSelector(".stage svg");
    assert.equal(await p.locator("#poses button").count(), 9);
    const mouth = p.locator('.stage [id$="-mouth"]');
    for (let i = 0; i < 4; i++) {
      await p.locator("#sets button").nth(i).click();
      for (const btn of await p.locator("#poses button").all())
        await btn.click();
    }
    await p.click("#reset");
    await p.click("#play");
    await p.waitForFunction(
      () => document.querySelector("#status")?.textContent === "말하는 중",
    );
    await p.waitForFunction(
      () =>
        document.querySelector('.stage [id$="-mouth"]')?.children.length > 0,
    );
    await p.click("#bob");
    await p.click("#play");
    assert.equal(await mouth.locator("path").count(), 0);
    await p.fill("#line", "Oh!");
    await p.selectOption("#voice", "silent");
    await p.click("#play");
    await p.waitForFunction(
      () => document.querySelector("#status").textContent === "대기 중",
    );
    await p.setViewportSize({ width: 375, height: 812 });
    assert(await p.evaluate(() => document.body.scrollWidth <= 375));
    assert.deepEqual(errors, []);
    await p.goto("about:blank");
    await p.setContent('<div id="a"></div><div id="b"></div>');
    const source = async (n) =>
      "data:text/javascript;base64," +
      (
        await readFile(new URL("../dist/" + n + "/index.js", import.meta.url))
      ).toString("base64");
    await p.evaluate(
      async ([a, b]) => {
        const { Avatar } = await import(a),
          { moon } = await import(b);
        const first = new Avatar("#a", { character: moon }),
          second = new Avatar("#b", { character: moon });
        first.showPose(3);
        second.showPose(4);
        const ids = Array.from(document.querySelectorAll("[id]"), (n) => n.id);
        if (new Set(ids).size !== ids.length) throw Error("중복 ID");
        first.destroy();
        if (
          document.querySelector("#a svg") ||
          !document.querySelector("#b svg")
        )
          throw Error("인스턴스 정리 오류");
        second.destroy();
      },
      [await source("core"), await source("moon")],
    );
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
});
