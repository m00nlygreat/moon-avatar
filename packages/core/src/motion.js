function createGesture(riseMs, fallMs) {
  let start = -Infinity,
    release = -Infinity,
    peak = 1,
    from = 0,
    amount = 0;
  const smooth = (t) => t * t * (3 - 2 * t);
  return {
    play(holdMs, intensity = 1) {
      peak = intensity;
      from = amount;
      start = performance.now() - (from === peak ? riseMs : 0);
      release = start + riseMs + holdMs;
    },
    sample(now) {
      const elapsed = Math.max(0, now - start);
      if (now >= release + fallMs) amount = 0;
      else if (elapsed < riseMs)
        amount = from + (peak - from) * smooth(elapsed / riseMs);
      else if (now < release) amount = peak;
      else amount = peak * (1 - smooth((now - release) / fallMs));
      return amount;
    },
    reset() {
      release = -Infinity;
      amount = 0;
    },
  };
}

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
  const shrug = createGesture(230, 430);
  const surprise = createGesture(120, 260);
  let offset = 0,
    from = 0,
    target = 0,
    started = 0,
    duration = 0;
  function slide(now) {
    const t = duration
      ? Math.min(1, Math.max(0, (now - started) / duration))
      : 1;
    // 등장할 때 살짝 솟았다가 내려앉고 퇴장할 때는 아래로 가속한다.
    const ease = target ? t * t : 1 - (1 - t) ** 2 * (1 - 1.5 * t);
    offset = from + (target - from) * ease;
    actor.style.translate = offset ? `0 ${offset}%` : "";
    actor.style.visibility = t === 1 && target ? "hidden" : "";
    if (t === 1) duration = 0;
  }
  function setVisible(show) {
    if (duration && show === !target) return;
    from = show && !duration ? 110 : offset;
    target = show ? 0 : 110;
    started = performance.now();
    duration = reduced.matches || from === target ? 0 : show ? 420 : 280;
    slide(started);
  }

  let headProgress = 0,
    leanX = 0,
    leanY = 0,
    previousFrame = 0;
  let lastNod = -Infinity,
    strength = 0,
    previousBeat = 0;
  let lastBrow = -Infinity,
    browMood = 0,
    browScale = 1,
    previousAccent = 0;
  function moveBody(now, beat, emphasis, reaction) {
    const dt = Math.min(50, now - previousFrame);
    previousFrame = now;
    if (reduced.matches) {
      headProgress = 0;
      strength = 0;
      actor.style.transform = "";
      return;
    }
    const ease = 1 - Math.pow(0.94, dt * 0.06);
    leanX += (dx - leanX) * ease;
    leanY += (dy - leanY) * ease;
    const shoulders = Math.max(shrug.sample(now), reaction * 0.22);
    headProgress = Math.max(
      0,
      Math.min(1, headProgress + dt / (options.mood === 4 ? 420 : -280)),
    );
    const headTilt = headProgress ** 2 * (3 - 2 * headProgress);
    hair.moveHair(now, dt, leanX, leanY, options.hair, shoulders, headTilt);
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
      `scale(${1 + breathe * 0.5}, ${1 + breathe + reaction * 0.013})`;
  }

  function lookAt(clientX, clientY) {
    manual = true;
    const r = (offset ? actor.parentElement : actor).getBoundingClientRect();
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
      duration = 0;
      slide(performance.now());
      shrug.reset();
      surprise.reset();
      hair.reset();
    }
  }
  window.addEventListener("pointermove", pointer);
  reduced.addEventListener("change", reduce);
  function frame(now, pose, { accent, beat, raiseBrow, speaking }) {
    if (duration) slide(now);
    const emphasis = accent && accent !== previousAccent;
    previousAccent = accent;
    if (!options.body.eyebrows) lastBrow = -Infinity;
    else if ((emphasis || raiseBrow) && now - lastBrow >= 1000) {
      lastBrow = now;
      browMood = raiseBrow ? 1 : accent;
      browScale = raiseBrow ? 0.65 : 1;
    }
    const m =
      options.mood === 4
        ? 2
        : options.mood || (now - lastBrow < 240 ? browMood : 0);
    if (!options.body.followPointer && !manual) {
      dx = 0;
      dy = 0;
    }
    if (options.body.followPointer && now - last > 3500) {
      dx = 0.27 * Math.sin(now / 1100);
      dy = 0;
    }
    const reaction = surprise.sample(now);
    moveBody(now, beat, emphasis, reaction);
    x += (dx - x) * 0.1;
    y += (dy - y) * 0.1;
    if (now > blink + 300) blink = now + 2300 + Math.random() * 3100;
    const shut =
      reduced.matches || reaction > 0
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
    if (Math.abs(lift) < 0.001) lift = 0;
    const browY = lift + (-35 - lift) * reaction;
    // 최소 강도에서도 기존 표정과 관계없이 눈꺼풀 높이를 일정하게 맞춘다.
    const lidLift = reaction * (34 + 48 * reaction);
    const restingLidWeight = Math.max(0, 1 - 2 * reaction);
    const openLid = lift + Math.min(0, y) * 8;
    const angle = tilt * (1 - reaction);
    for (const side of [0, 1]) {
      $("pupil" + side).setAttribute(
        "transform",
        "translate(" + x * 29 + " " + (y > 0 ? y * 18 : y * 8) + ")",
      );
      $("lid" + side).setAttribute(
        "transform",
        "translate(0 " +
          (restingLidWeight *
            (shut * 86 + (1 - shut) * (openLid - (side ? tilt * 3 : 0))) -
            lidLift) +
          ")",
      );
    }
    $("brow").setAttribute(
      "transform",
      "translate(0 " +
        (browY - angle * 2) +
        ") rotate(" +
        (-angle * 2 + (m === 3 ? 8 * (1 - reaction) : 0)) +
        " 620 350)",
    );
    $("leftBrow").setAttribute(
      "transform",
      "translate(0 " +
        (browY + angle * 2) +
        ") rotate(" +
        (m === 3 ? -8 * (1 - reaction) : angle * 2) +
        " 390 350)",
    );
    return reaction;
  }
  return {
    setVisible,
    lookAt,
    frame,
    shrug(holdMs) {
      if (!reduced.matches) shrug.play(holdMs);
    },
    surprise(holdMs, intensity) {
      if (!reduced.matches) surprise.play(holdMs, intensity);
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
