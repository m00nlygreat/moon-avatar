import test from "node:test";
import assert from "node:assert/strict";
import { createSpeech } from "../packages/core/src/speech.js";

test("대사 없는 눈썹 동작은 발화 중에만 간격을 두고 발생한다", () => {
  const speech = createSpeech(
    null,
    null,
    () => {},
    () => {},
  );
  speech.talk([
    [0, 1500],
    [5000, 13000],
  ]);
  const start = performance.now();
  const cues = [];
  for (let t = 0; t <= 13500; t += 16) {
    const frame = speech.frame(start + t);
    if (!frame.raiseBrow) continue;
    assert.ok(frame.beat >= 0.5);
    assert.equal(frame.accent, 0);
    assert.ok(t < 1500 || (t >= 5000 && t < 13000));
    if (cues.length) assert.ok(t - cues.at(-1) >= 2200);
    cues.push(t);
  }
  assert.ok(cues[0] >= 600 && cues[0] < 900);
  assert.ok(cues.length >= 4);
});
