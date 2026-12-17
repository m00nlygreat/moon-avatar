export function createMotion(actor, $, options, hair) {
  let x = 0,
    y = 0,
    dx = 0,
    dy = 0,
    last = 0,
    blink = 2600,
    tilt = 0,
    lift = 0;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const riseMs = 230,
    fallMs = 430;
  let shrugStart = -Infinity,
    releaseAt = -Infinity,
    shrugFrom = 0,
    shrug = 0;
  function shrugAt(now) {
    if (now >= releaseAt + fallMs) return 0;
    const smooth = (t) => t * t * (3 - 2 * t);
    const elapsed = Math.max(0, now - shrugStart);
    if (elapsed < riseMs)
      return shrugFrom + (1 - shrugFrom) * smooth(elapsed / riseMs);
    if (now < releaseAt) return 1;
    return 1 - smooth((now - releaseAt) / fallMs);
  }

  let leanX = 0,
    leanY = 0,
    previousFrame = 0;
  let lastNod = -Infinity,
    strength = 0,
    previousBeat = 0;
  let lastBrow = -Infinity,
    browMood = 0,
    browScale = 1,
    previousAccent = 0;
  function moveBody(now, beat, emphasis) {
    const dt = Math.min(50, now - previousFrame);
    previousFrame = now;
    if (reduced.matches) {
      strength = 0;
      actor.style.transform = "";
      return;
    }
    const ease = 1 - Math.pow(0.94, dt * 0.06);
    leanX += (dx - leanX) * ease;
    leanY += (dy - leanY) * ease;
    shrug = shrugAt(now);
    hair.moveHair(now, dt, leanX, leanY, options.hair, shrug);
    const breathe = options.body.breathing ? Math.sin(now / 900) * 0.006 : 0;
    // 음절마다 흔들리지 않도록 간격을 두고, 강세에서는 더 크게 반응한다.
    const onset = beat >= 0.35 && previousBeat < 0.35;
    previousBeat = beat;
    if (!options.body.bobbing) strength = 0;
    else if (emphasis || (onset && now - lastNod >= 300)) {
      lastNod = now;
      strength = emphasis ? 0.85 : 0.48;
    }
    const phase = Math.min(1, (now - lastNod) / 300);
    const bob = strength * Math.sin(phase * 2 * Math.PI) * (1 - phase) ** 2;
    actor.style.transform =
      `translate(${leanX * 2}%, ${leanY * 1.2 + bob}%) perspective(900px) ` +
      `rotateY(${leanX * 12}deg) rotateX(${-leanY * 7}deg) rotate(${leanX * 2.5}deg) ` +
      `scale(${1 + breathe * 0.5}, ${1 + breathe})`;
  }

  function lookAt(clientX, clientY) {
    manual = true;
    const r = actor.getBoundingClientRect();
    dx = Math.tanh((clientX - r.left - r.width * 0.41) / 240);
    dy = Math.tanh((clientY - r.top - r.height * 0.37) / 220);
    last = performance.now();
  }

  let manual = false;
  function pointer(e) {
    if (options.body.followPointer) {
      lookAt(e.clientX, e.clientY);
      manual = false;
    }
  }
  function reduce() {
    if (reduced.matches) {
      releaseAt = -Infinity;
      shrug = 0;
      hair.reset();
    }
  }
  window.addEventListener("pointermove", pointer);
  reduced.addEventListener("change", reduce);
  function frame(now, pose, { accent, beat, raiseBrow, speaking }) {
    const emphasis = accent && accent !== previousAccent;
    previousAccent = accent;
    if (!options.body.eyebrows) lastBrow = -Infinity;
    else if ((emphasis || raiseBrow) && now - lastBrow >= 1000) {
      lastBrow = now;
      browMood = raiseBrow ? 1 : accent;
      browScale = raiseBrow ? 0.65 : 1;
    }
    const m = options.mood || (now - lastBrow < 240 ? browMood : 0);
    if (!options.body.followPointer && !manual) {
      dx = 0;
      dy = 0;
    }
    if (options.body.followPointer && now - last > 3500) {
      dx = 0.27 * Math.sin(now / 1100);
      dy = 0;
    }
    moveBody(now, beat, emphasis);
    x += (dx - x) * 0.1;
    y += (dy - y) * 0.1;
    if (now > blink + 300) blink = now + 2300 + Math.random() * 3100;
    const shut = reduced.matches
      ? 0
      : Math.max(0, 1 - Math.abs(now - blink - 150) / 150);
    tilt += ([0, -2, 4, 0][m] - tilt) * 0.13;
    lift +=
      ([0, -22, -16, 11][m] * (options.mood ? 1 : browScale) -
        (options.body.eyebrows &&
        !speaking &&
        m === 0 &&
        (pose === 8 || pose === 5)
          ? 15
          : 0) -
        lift) *
      0.16;
    for (const side of [0, 1]) {
      $("pupil" + side).setAttribute(
        "transform",
        "translate(" + x * 29 + " " + (y > 0 ? y * 18 : y * 8) + ")",
      );
      $("lid" + side).setAttribute(
        "transform",
        "translate(0 " +
          (shut * 86 + (1 - shut) * (lift - (side ? tilt * 3 : 0))) +
          ")",
      );
    }
    $("brow").setAttribute(
      "transform",
      "translate(0 " +
        (lift - tilt * 2) +
        ") rotate(" +
        (-tilt * 2 + (m === 3 ? 8 : 0)) +
        " 620 350)",
    );
    $("leftBrow").setAttribute(
      "transform",
      "translate(0 " +
        (lift + tilt * 2) +
        ") rotate(" +
        (m === 3 ? -8 : tilt * 2) +
        " 390 350)",
    );
  }
  return {
    lookAt,
    frame,
    shrug(holdMs) {
      if (reduced.matches) return;
      shrugFrom = shrug;
      shrugStart = performance.now() - (shrug === 1 ? riseMs : 0);
      releaseAt = shrugStart + riseMs + holdMs;
    },
    blink() {
      blink = performance.now() + 150;
    },
    dispose() {
      window.removeEventListener("pointermove", pointer);
      reduced.removeEventListener("change", reduce);
    },
  };
}
