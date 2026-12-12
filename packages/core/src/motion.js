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

  let leanX = 0,
    leanY = 0,
    previousFrame = 0;
  // 입 모양과 발화 시점에 관계없이 같은 시선 목표를 상반신이 천천히 따라간다.
  function moveBody(now) {
    const dt = Math.min(50, now - previousFrame);
    previousFrame = now;
    if (reduced.matches) {
      actor.style.transform = "";
      return;
    }
    const ease = 1 - Math.pow(0.94, dt * 0.06);
    leanX += (dx - leanX) * ease;
    leanY += (dy - leanY) * ease;
    hair.moveHair(now, dt, leanX, leanY, options.hair);
    const breathe = options.body.breathing ? Math.sin(now / 900) * 0.006 : 0;
    const bob = options.body.bobbing
      ? 0.42 * Math.sin(now / 155) + 0.22 * Math.sin(now / 780)
      : 0;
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
    if (reduced.matches) hair.reset();
  }
  window.addEventListener("pointermove", pointer);
  reduced.addEventListener("change", reduce);
  function frame(now, pose, { accent, beat }) {
    const m = options.mood || accent;
    if (!options.body.followPointer && !manual) {
      dx = 0;
      dy = 0;
    }
    if (options.body.followPointer && now - last > 3500) {
      dx = 0.27 * Math.sin(now / 1100);
      dy = 0;
    }
    moveBody(now);
    x += (dx - x) * 0.1;
    y += (dy - y) * 0.1;
    if (now > blink + 300) blink = now + 2300 + Math.random() * 3100;
    const shut = reduced.matches
      ? 0
      : Math.max(0, 1 - Math.abs(now - blink - 150) / 150);
    tilt += ([0, -2, 4, 0][m] - tilt) * 0.13;
    lift +=
      ([0, -22, -16, 11][m] -
        (m === 0 && (pose === 8 || pose === 5) ? 15 : 0) -
        lift) *
      0.16;
    if (!options.body.bobbing || reduced.matches) beat = 0;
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
        (lift - tilt * 2 - beat * 4) +
        ") rotate(" +
        (-tilt * 2 + (m === 3 ? 8 : 0)) +
        " 620 350)",
    );
    $("leftBrow").setAttribute(
      "transform",
      "translate(0 " +
        (lift + tilt * 2 - beat * 3) +
        ") rotate(" +
        (m === 3 ? -8 : tilt * 2) +
        " 390 350)",
    );
  }
  return {
    lookAt,
    frame,
    blink() {
      blink = performance.now() + 150;
    },
    dispose() {
      window.removeEventListener("pointermove", pointer);
      reduced.removeEventListener("change", reduce);
    },
  };
}
