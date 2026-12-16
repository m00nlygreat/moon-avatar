import { schedule } from "./lip-sync.js";

export const browserProvider = {
  speak({ text, speed, voice, signal, onStart, onBoundary, onEnd, onError }) {
    const synth = window.speechSynthesis;
    if (!synth || !window.SpeechSynthesisUtterance) return onError();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "ko-KR";
    u.rate = speed;
    const voices = synth.getVoices();
    u.voice =
      voices.find((v) => v.voiceURI === voice) ||
      voices.find((v) => /^ko/i.test(v.lang)) ||
      null;
    const cancel = () => synth.cancel();
    signal.addEventListener("abort", cancel, { once: true });
    u.onstart = onStart;
    u.onboundary = (e) => {
      if (e.name === "word") onBoundary(e.charIndex);
    };
    u.onend = () => {
      signal.removeEventListener("abort", cancel);
      onEnd();
    };
    u.onerror = (e) => {
      signal.removeEventListener("abort", cancel);
      onError(e);
    };
    synth.speak(u);
  },
};

// 짧은 음절과 긴 음절을 섞고, 긴 구간에는 숨을 고르는 틈을 둔다.
const rhythm = [
  [165, 1, 3, 7],
  [145, 7, 2, 2],
  [225, 8, 5, 5],
  [170, 2, 4, 1],
  [205, 1, 6, 6],
  [155, 6, 2, 7],
  [235, 7, 3, 1],
  [120, 0, 0, 0],
];
const cycle = rhythm.reduce((sum, [length]) => sum + length, 0);

function timedPose(elapsed, index, show) {
  let offset = elapsed % cycle;
  for (let i = 0; i < rhythm.length; i++) {
    const [length, a, b, c] = rhythm[(i + index * 2) % rhythm.length];
    if (offset < length) {
      const p = offset / length;
      show(p < 0.2 ? a : p < 0.8 ? b : c);
      return b ? Math.sin(p * Math.PI) : 0;
    }
    offset -= length;
  }
  return 0;
}

export function createSpeech(clip, provider, show, status) {
  let session = null;
  function release(s) {
    if (s.audio) {
      s.audio.onended = s.audio.onerror = null;
      s.audio.pause();
    }
    s.controller?.abort();
  }
  function stop() {
    const prev = session;
    session = null;
    if (prev) release(prev);
    show(0);
    status("대기 중", false);
  }
  function talk(timing) {
    const ranges = typeof timing === "number" ? [[0, timing]] : timing;
    let time = 0;
    const windows = ranges.map(([start, end]) => {
      if (
        !Number.isFinite(start) ||
        !Number.isFinite(end) ||
        start < time ||
        end <= start
      )
        throw new RangeError(
          "발화 구간은 0ms부터 시간순으로 겹치지 않게 지정하세요.",
        );
      time = end;
      return { start, end };
    });
    if (!windows.length) return stop();
    if (session) stop();
    session = {
      windows,
      index: 0,
      nextBrow: windows[0].start + 600,
      start: performance.now(),
      time,
      mode: "timed",
    };
    status("무음 재생", true);
  }
  function speak(value, options = {}) {
    if (session) stop();
    const voice = options.voice ?? "auto";
    const text = value.trim().replace(/\boh+\b/gi, "오"),
      bundled = voice === "auto" && clip && text === clip.text;
    const s = (session = {
      ...schedule(text, bundled ? clip.segments : undefined),
      mode: "waiting",
      speed: Math.max(0.5, Math.min(1.6, options.speed || 1)),
      start: performance.now(),
    });
    const fallback = () => {
      if (session !== s || s.mode === "silent") return;
      s.mode = "silent";
      s.start = performance.now();
      release(s);
      status("음성 미지원 · 무음 재생", true);
    };
    s.fallback = fallback;
    if (!bundled && (!provider || voice === "silent")) {
      s.mode = "silent";
      status("무음 재생", true);
      return;
    }
    status("준비 중", true);
    if (session !== s) return;
    const onEnd = () => {
      if (session === s && s.mode !== "silent") stop();
    };
    try {
      if (bundled) {
        const audio = (s.audio = new Audio(clip.src));
        audio.playbackRate = s.speed;
        audio.onended = onEnd;
        audio.onerror = fallback;
        audio
          .play()
          .then(() => {
            if (session === s && s.mode === "waiting") {
              s.mode = "audio";
              status("말하는 중", true);
            }
          })
          .catch(fallback);
        return;
      }
      s.controller = new AbortController();
      const result = provider.speak({
        text,
        speed: s.speed,
        voice,
        signal: s.controller.signal,
        onStart() {
          if (session !== s || s.mode !== "waiting") return;
          s.mode = "speech";
          s.start = performance.now();
          status("말하는 중", true);
        },
        onBoundary(charIndex) {
          if (session !== s || s.mode !== "speech") return;
          const f = s.frames[charIndex];
          if (f) s.start = performance.now() - f.start / s.speed;
        },
        onEnd,
        onError: fallback,
      });
      Promise.resolve(result).catch(fallback);
    } catch {
      fallback();
    }
  }

  function frame(now) {
    let accent = 0,
      raiseBrow = false,
      beat = 0;
    const s = session;
    if (s?.mode === "timed") {
      const t = now - s.start;
      while (s.windows[s.index]?.end <= t) s.index++;
      const range = s.windows[s.index];
      if (!range) stop();
      else if (t < range.start) show(0);
      else {
        beat = timedPose(t - range.start, s.index, show);
        // 발음이 열리는 순간에만 눈썹을 올리고, 상반신의 강세는 바꾸지 않는다.
        if (t >= s.nextBrow && beat >= 0.5) {
          raiseBrow = true;
          s.nextBrow = t + 2200 + Math.random() * 1000;
        }
      }
    } else if (s) {
      const t =
        s.mode === "audio"
          ? s.audio.currentTime * 1000
          : (now - s.start) * s.speed;
      if (s.mode === "waiting") {
        if (now - s.start > (provider?.startTimeoutMs ?? 4000)) s.fallback();
      } else if (
        (s.mode === "silent" && t >= s.time) ||
        (s.mode === "speech" && t > s.time * 3 + 5000)
      )
        stop();
      else {
        const f = s.frames.find((f) => t >= f.start && t < f.end);
        if (f) {
          const p = (t - f.start) / (f.end - f.start);
          show(
            (p < (f.a === 8 ? 0.33 : 0.29) ? f.a : p > 0.76 ? f.c : f.b) || 1,
          );
          if (f.b) {
            accent = f.accent;
            beat = Math.sin(p * Math.PI);
          }
        } else show(1);
      }
    }
    return { accent, beat, raiseBrow, speaking: !!session };
  }
  return { frame, speak, talk, stop };
}
