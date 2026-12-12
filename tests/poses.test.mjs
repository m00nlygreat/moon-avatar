import test from "node:test";
import assert from "node:assert/strict";
import { schedule, cue } from "../packages/core/src/lip-sync.js";
import { draw, labels, sets } from "../packages/character-moon/src/mouth.js";
test("한글 음절과 오의 시작 모양", () => {
  assert.deepEqual(cue("맘"), [1, 3, 1]);
  assert.deepEqual(cue("우"), [6, 6, 6]);
  const { frames } = schedule("오오!");
  assert.deepEqual(
    frames.map((f) => f.a),
    [8, 5, 0],
  );
  assert.equal(frames[0].accent, 1);
});
test("모든 세트와 입 모양의 SVG 좌표", () => {
  assert.equal(sets.length, 4);
  assert.equal(labels.length, 9);
  for (const i of sets.keys())
    for (const j of labels.keys()) {
      const svg = draw(j, "test", false, i);
      assert.match(svg, /<path/);
      assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
    }
});
