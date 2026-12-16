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
    for (const toggle of ["#bob", "#eyebrows"]) {
      assert.ok(await p.isChecked(toggle));
      await p.click(toggle);
      assert.ok(!(await p.isChecked(toggle)));
    }
    const hair = p.locator('details input[type="range"]');
    const hairValues = () =>
      hair.evaluateAll((sliders) => sliders.map((s) => s.value));
    assert.deepEqual(await hairValues(), ["2", "2"]);
    await p.click("details summary");
    for (const slider of await hair.all()) await slider.press("Home");
    assert.deepEqual(await hairValues(), ["0", "0"]);
    await p.click("details summary");
    assert.equal(await p.locator("#poses button").count(), 9);
    const mouth = p.locator('.stage [id$="-mouth"]');
    for (let i = 0; i < 4; i++) {
      await p.locator("#sets button").nth(i).click();
      for (const btn of await p.locator("#poses button").all())
        await btn.click();
    }
    await p.click("#reset");
    assert.ok(await p.isChecked("#bob"));
    assert.ok(await p.isChecked("#eyebrows"));
    assert.deepEqual(await hairValues(), ["2", "2"]);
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
    await p.getByRole("button", { name: "대사 없이 말하기" }).click();
    assert.equal(await p.inputValue("#duration"), "3");
    await p.click("#play");
    await p.waitForFunction(
      () => document.querySelector("#play").textContent === "정지",
    );
    await p.getByRole("button", { name: "대사로 말하기" }).click();
    assert.equal(await p.inputValue("#line"), "Oh!");
    assert.equal(await p.textContent("#play"), "말하기");
    await p.selectOption("#voice", "silent");
    await p.click("#play");
    await p.waitForFunction(
      () => document.querySelector("#status").textContent === "대기 중",
    );
    await p.setViewportSize({ width: 375, height: 812 });
    assert(await p.evaluate(() => document.body.scrollWidth <= 375));
    assert.deepEqual(errors, []);
    await p.goto("about:blank");
    await p.emulateMedia({ reducedMotion: "no-preference" });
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
        second.configure({ body: { bobbing: false, eyebrows: false } });
        first.talk(2500);
        second.talk(2500);
        const sample = (id) => [
          document.querySelector(id + " svg").style.transform.split(")")[0],
          document
            .querySelector(id + ' [id$="-brow"]')
            .getAttribute("transform"),
        ];
        const values = [new Set(), new Set(), new Set(), new Set()];
        const start = performance.now();
        while (performance.now() - start < 1500) {
          await new Promise(requestAnimationFrame);
          [...sample("#a"), ...sample("#b")].forEach((v, i) =>
            values[i].add(v),
          );
        }
        if (
          values[0].size < 2 ||
          values[1].size < 2 ||
          values[2].size !== 1 ||
          values[3].size !== 1
        )
          throw Error("들썩임 또는 눈썹 설정 오류");
        first.stop();
        second.stop();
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
