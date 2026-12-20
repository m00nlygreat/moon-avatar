const armLift = 54;
const sleeveLift = 92;

// 어깨 끝은 소매와 함께 올리고, 목의 앞쪽은 턱 아래에서만 움직인다.
function shoulderLift(x, y) {
  const clamp = (v) => Math.max(0, Math.min(1, v));
  // 옷깃의 안쪽과 바깥쪽 곡선은 같은 거리만큼 평행 이동한다.
  const lift =
    17 +
    (armLift - 17) * clamp((390 - x) / 33) +
    45 * clamp((x - 510) / 190) +
    (sleeveLift - 62) * clamp((x - 855) / 145);
  const clearance = x < 700 ? (y - 780) * 0.85 : (y - 660) * 0.62;
  return Math.min(lift * clamp((1254 - y) / 210), Math.max(0, clearance));
}

export function createHair(actor) {
  const face = actor.querySelector("[data-face]");
  const jaw = face.querySelector("[data-jaw]");
  function rotateFace(degrees) {
    const transform = `rotate(${degrees} 585 710)`;
    face.setAttribute("transform", transform);
    jaw.setAttribute("transform", transform);
  }
  const armCup = actor.querySelector("[data-arm-cup]");
  const sleeve = actor.querySelector("[data-outer-sleeve]");
  function moveArms(amount) {
    armCup.setAttribute(
      "transform",
      `translate(${-18 * amount} ${-armLift * amount})`,
    );
    sleeve.setAttribute("transform", `translate(0 ${-sleeveLift * amount})`);
  }
  // 원본의 검은 외곽선, 이마, 머리색이 경로를 공유하므로 같은 좌표에는 같은 변위를 적용한다.
  function preparePath(path, includeShoulders, includeHead = false) {
    const original = path.getAttribute("d");
    if (!/^[MLCZ0-9.\s]+$/.test(original)) return null;
    const fragments = [],
      points = [];
    const fade = (v) => Math.min(1, Math.max(0, v));
    let cursor = 0;
    for (const match of original.matchAll(/(\d+(?:\.\d+)?) (\d+(?:\.\d+)?)/g)) {
      const x = +match[1],
        y = +match[2];
      const crown =
        fade((175 - y) / 140) * (0.75 + 0.5 * fade((x - 600) / 180));
      const fringe =
        fade((y - 125) / 145) * fade((325 - y) / 42) * fade((850 - x) / 150);
      const shoulder = includeShoulders ? shoulderLift(x, y) : 0;
      // 목에서 옷깃까지 회전량을 줄여 몸과 컵은 제자리에 둔다.
      const head = includeHead ? fade((765 - y) / 65) : 0;
      if (!crown && !fringe && !shoulder && !head) continue;
      fragments.push(original.slice(cursor, match.index));
      points.push({
        x,
        y,
        crown,
        fringe,
        shoulder,
        head,
        arc: (x - 510) / 400,
      });
      cursor = match.index + match[0].length;
    }
    if (!points.length) return null;
    fragments.push(original.slice(cursor));
    return { path, original, fragments, points };
  }
  const paths = Array.from(actor.querySelectorAll(":scope > path"));
  const hairPaths = paths
    .map((path) => preparePath(path, false))
    .filter(Boolean);
  const shrugPaths = paths
    .map((path) => preparePath(path, true))
    .filter(Boolean);
  const headPaths = paths
    .map((path) => preparePath(path, true, true))
    .filter(Boolean);
  let lastTilt = 0;
  let lastShrug = 0;
  const crown = { x: 0, y: 0, vx: 0, vy: 0 };
  const fringe = { x: 0, y: 0, vx: 0, vy: 0 };
  function spring(part, frequency, dt, leanX, leanY) {
    const step = dt / 1000 / 3;
    for (let n = 0; n < 3; n++) {
      part.vx +=
        ((leanX - part.x) * frequency ** 2 - 1.38 * frequency * part.vx) * step;
      part.vy +=
        ((leanY - part.y) * frequency ** 2 - 1.38 * frequency * part.vy) * step;
      part.x += part.vx * step;
      part.y += part.vy * step;
    }
  }
  let lastHairShift = null;
  function moveHair(now, dt, leanX, leanY, options, shrug = 0, headTilt = 0) {
    spring(crown, 19, dt, leanX, leanY);
    spring(fringe, 12, dt, leanX, leanY);
    const cx = 17 * (crown.x - leanX) + 1.5 * Math.sin(now / 1360);
    const cy = 8 * (crown.y - leanY) + 1.2 * Math.cos(now / 960);
    const fx = 23 * (fringe.x - leanX) + 2.6 * Math.sin(now / 1360 - 0.55);
    const fy = 12 * (fringe.y - leanY) + 1.8 * Math.cos(now / 960 - 0.6);
    // 정지에 가까울 때는 보이지 않는 작은 차이로 SVG를 다시 그리지 않는다.
    const shiftNow = [cx, cy, fx, fy, options.crown, options.bangs];
    if (
      headTilt === lastTilt &&
      shrug === lastShrug &&
      lastHairShift &&
      shiftNow.every((v, i) => Math.abs(v - lastHairShift[i]) < 0.16)
    )
      return;
    lastHairShift = shiftNow;
    const activePaths =
      headTilt || lastTilt
        ? headPaths
        : shrug || lastShrug
          ? shrugPaths
          : hairPaths;
    const degrees = headTilt * 4.5;
    const radians = (degrees * Math.PI) / 180;
    const cos = Math.cos(radians) - 1,
      sin = Math.sin(radians);
    if (headTilt !== lastTilt) rotateFace(degrees);
    lastTilt = headTilt;
    if (shrug !== lastShrug) moveArms(shrug);
    lastShrug = shrug;
    for (const { path, fragments, points } of activePaths) {
      let d = fragments[0];
      for (let i = 0; i < points.length; i++) {
        const p = points[i];
        const shift =
          options.crown * p.crown * cx + options.bangs * p.fringe * fx;
        const rise =
          options.crown * p.crown * cy +
          options.bangs * p.fringe * fy -
          p.arc * shift * 0.35 -
          p.shoulder * shrug;
        const x = p.x + shift,
          y = p.y + rise;
        const rx = x - 585,
          ry = y - 710;
        d +=
          (x + p.head * (rx * cos - ry * sin)).toFixed(2) +
          " " +
          (y + p.head * (rx * sin + ry * cos)).toFixed(2) +
          fragments[i + 1];
      }
      path.setAttribute("d", d);
    }
  }
  function reset() {
    moveArms(0);
    lastHairShift = null;
    lastShrug = 0;
    lastTilt = 0;
    rotateFace(0);
    for (const { path, original } of headPaths)
      path.setAttribute("d", original);
  }
  return { moveHair, reset };
}
