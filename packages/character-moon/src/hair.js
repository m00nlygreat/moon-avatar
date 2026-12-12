export function createHair(actor) {
  // 원본의 검은 외곽선, 이마, 머리색이 경로를 공유하므로 같은 좌표에는 같은 변위를 적용한다.
  function prepareHair(path) {
    const original = path.getAttribute("d");
    if (!/^[MLCZ0-9.\s]+$/.test(original)) return null;
    const fragments = [],
      points = [];
    const fade = (v) => Math.min(1, Math.max(0, v));
    let cursor = 0;
    for (const match of original.matchAll(/(\d+\.\d+) (\d+\.\d+)/g)) {
      const x = +match[1],
        y = +match[2];
      const crown =
        fade((175 - y) / 140) * (0.75 + 0.5 * fade((x - 600) / 180));
      const fringe =
        fade((y - 125) / 145) * fade((325 - y) / 42) * fade((850 - x) / 150);
      if (!crown && !fringe) continue;
      fragments.push(original.slice(cursor, match.index));
      points.push({ x, y, crown, fringe, arc: (x - 510) / 400 });
      cursor = match.index + match[0].length;
    }
    if (!points.length) return null;
    fragments.push(original.slice(cursor));
    return { path, original, fragments, points };
  }
  const hairPaths = Array.from(
    actor.querySelectorAll(":scope > path"),
    prepareHair,
  ).filter(Boolean);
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
  function moveHair(now, dt, leanX, leanY, options) {
    spring(crown, 19, dt, leanX, leanY);
    spring(fringe, 12, dt, leanX, leanY);
    const cx = 17 * (crown.x - leanX) + 1.5 * Math.sin(now / 1360);
    const cy = 8 * (crown.y - leanY) + 1.2 * Math.cos(now / 960);
    const fx = 23 * (fringe.x - leanX) + 2.6 * Math.sin(now / 1360 - 0.55);
    const fy = 12 * (fringe.y - leanY) + 1.8 * Math.cos(now / 960 - 0.6);
    // 정지에 가까울 때는 보이지 않는 작은 차이로 SVG를 다시 그리지 않는다.
    const shiftNow = [cx, cy, fx, fy, options.crown, options.bangs];
    if (
      lastHairShift &&
      shiftNow.every((v, i) => Math.abs(v - lastHairShift[i]) < 0.16)
    )
      return;
    lastHairShift = shiftNow;
    for (const { path, fragments, points } of hairPaths) {
      let d = fragments[0];
      for (let i = 0; i < points.length; i++) {
        const p = points[i];
        const shift =
          options.crown * p.crown * cx + options.bangs * p.fringe * fx;
        const rise =
          options.crown * p.crown * cy +
          options.bangs * p.fringe * fy -
          p.arc * shift * 0.35;
        d +=
          (p.x + shift).toFixed(2) +
          " " +
          (p.y + rise).toFixed(2) +
          fragments[i + 1];
      }
      path.setAttribute("d", d);
    }
  }
  function reset() {
    lastHairShift = null;
    for (const { path, original } of hairPaths)
      path.setAttribute("d", original);
  }
  return { moveHair, reset };
}
