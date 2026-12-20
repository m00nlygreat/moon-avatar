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
    await p.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
    await p.goto(
      new URL("../apps/playground/dist/index.html", import.meta.url).href,
    );
    await p.waitForSelector(".stage svg");
    const actor = p.locator(".stage svg").first();
    await p.click("#exit");
    assert.ok(await actor.isHidden());
    await p.click("#enter");
    assert.ok(await actor.isVisible());
    const shoulder = p.locator('.stage svg > path[fill="#232d59"]').first();
    const rest = await shoulder.getAttribute("d");
    const trigger = p.getByRole("button", { name: "어깨 으쓱" });
    await trigger.click();
    await p.evaluate(() => new Promise(requestAnimationFrame));
    assert.equal(await shoulder.getAttribute("d"), rest);
    await p.emulateMedia({ reducedMotion: "no-preference" });
    await p.clock.pauseAt(new Date("2026-01-01T00:01:00Z"));
    const hold = p.getByLabel("으쓱 유지 시간(초)");
    assert.equal(await hold.inputValue(), "0.5");
    const after = async (ms) => {
      await p.clock.fastForward(ms);
      return shoulder.getAttribute("d");
    };
    const face = actor.locator("[data-face]");
    const selectMood = (name) =>
      p
        .getByRole("button", { name, exact: true })
        .evaluate((button) => button.click());
    await selectMood("갸웃");
    await p.clock.runFor(500);
    assert.equal(await face.getAttribute("transform"), "rotate(4.5 585 710)");
    assert.equal(await after(5100), rest);
    assert.equal(await face.getAttribute("transform"), "rotate(4.5 585 710)");
    await selectMood("자연스럽게");
    await p.clock.runFor(350);
    assert.equal(await face.getAttribute("transform"), "rotate(0 585 710)");
    await trigger.evaluate((button) => button.click());
    const peak = await after(250);
    assert.notEqual(peak, rest);
    assert.equal(await after(450), peak);
    assert.notEqual(await after(100), peak);
    assert.equal(await after(400), rest);
    await hold.fill("1.5");
    await trigger.evaluate((button) => button.click());
    assert.equal(await after(1700), peak);
    assert.equal(await after(500), rest);
    const surprise = p.locator("#surprise");
    const duration = p.getByLabel("놀람 유지 시간(초)");
    const opening = p.locator('.stage [id$="-mouth"] > g > path:first-child');
    assert.equal(await duration.inputValue(), "0.3");
    await surprise.evaluate((button) => button.click());
    const mouthWidth = () =>
      opening.evaluate((el) => el.getBoundingClientRect().width);
    await after(20);
    const contour = p.locator('.stage [id$="-mouth"] > path').last();
    const smallContour = await contour.getAttribute("d");
    const small = await mouthWidth();
    await after(40);
    const middle = await mouthWidth();
    const raised = await after(70);
    assert.ok(small > 0 && small < middle && middle < (await mouthWidth()));
    assert.notEqual(await contour.getAttribute("d"), smallContour);
    const fullWidth = await mouthWidth();
    assert.notEqual(raised, rest);
    assert.notEqual(raised, peak);
    assert.equal(await opening.count(), 1);
    assert.equal(
      await p.locator('.stage [id$="-lid0"]').getAttribute("transform"),
      "translate(0 -82)",
    );
    assert.equal(await after(280), raised);
    assert.notEqual(await after(100), raised);
    assert.equal(await after(200), rest);
    assert.equal(await opening.count(), 0);
    await duration.fill("1.2");
    await surprise.evaluate((button) => button.click());
    assert.equal(await after(1300), raised);
    assert.equal(await after(300), rest);
    const intensity = p.getByLabel("놀람 강도", { exact: true });
    assert.equal(await intensity.inputValue(), "1");
    await intensity.fill("0.5");
    await surprise.evaluate((button) => button.click());
    const mild = await after(150);
    assert.notEqual(mild, rest);
    assert.notEqual(mild, raised);
    assert.ok((await mouthWidth()) < fullWidth);
    assert.equal(
      await p.locator('.stage [id$="-lid0"]').getAttribute("transform"),
      "translate(0 -29)",
    );
    assert.equal(await after(1100), mild);
    assert.equal(await after(400), rest);
    const offset = () =>
      actor.evaluate((el) =>
        parseFloat(el.style.translate.split(" ")[1] || "0"),
      );
    await p.locator("#exit").evaluate((button) => button.click());
    await after(140);
    assert.ok((await offset()) > 0 && (await offset()) < 110);
    await after(160);
    assert.ok(await actor.isHidden());
    await p.locator("#enter").evaluate((button) => button.click());
    await after(100);
    assert.ok(await actor.isVisible());
    assert.ok((await offset()) > 0 && (await offset()) < 110);
    await after(350);
    assert.equal(await offset(), 0);
    await p.clock.resume();
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.mouse.move(200, 0);
    await p.waitForFunction(
      () =>
        document
          .querySelector('.stage [id$="-lid0"]')
          .transform.baseVal.getItem(0).matrix.f < -2,
    );
    await p.mouse.move(200, 950);
    await p.waitForFunction(
      () =>
        document
          .querySelector('.stage [id$="-lid0"]')
          .transform.baseVal.getItem(0).matrix.f === 0,
    );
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
    assert.equal(await hold.inputValue(), "0.5");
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
    await p.close();
    // 발화 동작은 가상 시계의 영향을 받지 않는 새 컨텍스트에서 검증한다.
    const sdk = await b.newPage({ reducedMotion: "no-preference" });
    await sdk.setContent('<div id="a"></div><div id="b"></div>');
    const source = async (n) =>
      "data:text/javascript;base64," +
      (
        await readFile(new URL("../dist/" + n + "/index.js", import.meta.url))
      ).toString("base64");
    await sdk.evaluate(
      async ([a, b]) => {
        const { Avatar } = await import(a),
          { moon } = await import(b);
        const host = document.querySelector("#a");
        host.innerHTML = moon.svg;
        const actor = host.querySelector("svg");
        const motion = moon.createHair(actor);
        const parts = ["arm", "cup", "outerSleeve"].map((id) =>
          actor.querySelector("#" + id),
        );
        const bounds = () =>
          parts.map((part) => {
            const { x, y, width, height } = part.getBBox();
            const matrix = part.getCTM();
            return {
              x: x + matrix.e / matrix.a,
              y: y + matrix.f / matrix.d,
              width,
              height,
            };
          });
        const original = bounds();
        const jaw = () =>
          Array.from(actor.querySelectorAll(".base"), (path) =>
            Array.from(
              path.getAttribute("d").matchAll(/(\d+\.\d+) (\d+\.\d+)/g),
            )
              .filter(([, x, y]) => x < 700 && y >= 600 && y <= 780)
              .map(([point]) => point)
              .join(" "),
          ).join(" ");
        const originalJaw = jaw();
        const collarPoints = () =>
          Array.from(
            actor
              .querySelector('svg > path[fill="#232d59"]')
              .getAttribute("d")
              .matchAll(/(\d+\.\d+) (\d+\.\d+)/g),
            ([, x, y]) => [+x, +y],
          ).filter(([x]) => x >= 700);
        const originalCollar = collarPoints();
        for (const s of [0.5, 1, 0.25, 0]) {
          motion.moveHair(0, 16, 0, 0, { crown: 0, bangs: 0 }, s);
          const positions = bounds();
          const near = (a, b) => Math.abs(a - b) < 0.01;
          positions.forEach(({ width, height, y }, i) => {
            if (
              !near(width, original[i].width) ||
              !near(height, original[i].height) ||
              (s ? y >= original[i].y : !near(y, original[i].y))
            )
              throw Error("팔, 컵 또는 소매의 길이와 이동 오류");
          });
          for (const axis of ["x", "y"]) {
            if (
              !near(
                positions[0][axis] - positions[1][axis],
                original[0][axis] - original[1][axis],
              )
            )
              throw Error("손과 컵이 분리됨");
          }
          if (!originalJaw || jaw() !== originalJaw) throw Error("턱 변형");
          const collar = collarPoints();
          const lift = originalCollar[0][1] - collar[0][1];
          if (
            originalCollar.some(
              ([x, y], i) =>
                x !== collar[i][0] || !near(y - collar[i][1], lift),
            )
          )
            throw Error("오른쪽 옷깃 변형");
        }
        const first = new Avatar("#a", { character: moon }),
          second = new Avatar("#b", { character: moon });
        second.configure({ body: { bobbing: false, eyebrows: false } });
        first.talk(2500);
        second.talk(2500);
        const collar = (id) =>
          document
            .querySelector(id + ' svg > path[fill="#232d59"]')
            .getAttribute("d");
        const rest = collar("#b");
        first.shrug();
        let retriggered = false;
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
          if (collar("#b") !== rest) throw Error("다른 아바타의 어깨가 움직임");
          if (!retriggered && collar("#a") !== rest) {
            first.shrug(0);
            retriggered = true;
          }
          [...sample("#a"), ...sample("#b")].forEach((v, i) =>
            values[i].add(v),
          );
        }
        if (!retriggered || collar("#a") !== rest)
          throw Error("어깨 으쓱 재생 오류");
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
