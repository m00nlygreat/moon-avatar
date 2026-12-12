import { schedule } from "./lip-sync.js";
export function createSpeech(clip, show, status) {
  const audio = new Audio(),
    synth = window.speechSynthesis;
  let session = null,
    voice = "auto";
  function stop() {
    const prev = session;
    session = null;
    if (prev?.utterance && prev.mode !== "silent") synth.cancel();
    audio.pause();
    audio.onended = null;
    show(0);
    status("대기 중", false);
  }
  function silent(s) {
    if (session !== s) return;
    s.start = performance.now();
    s.mode = "silent";
    status(voice === "silent" ? "무음 재생" : "음성 미지원 · 무음 재생", true);
  }
  function speak(value, options = {}) {
    if (session) stop();
    voice = options.voice ?? "auto";
    const text = value.trim().replace(/\boh+\b/gi, "오"),
      bundled = voice === "auto" && clip && text === clip.text;
    const s = (session = {
      ...schedule(text, bundled ? clip.segments : undefined),
      mode: "waiting",
      speed: Math.max(0.5, Math.min(1.6, options.speed || 1)),
      start: performance.now(),
    });
    status("준비 중", true);
    if (bundled) {
      audio.src = clip.src;
      audio.currentTime = 0;
      audio.playbackRate = s.speed;
      audio.onended = () => {
        if (session === s) stop();
      };
      audio
        .play()
        .then(() => {
          if (session === s) {
            s.mode = "audio";
            status("말하는 중", true);
          }
        })
        .catch(() => silent(s));
      return;
    }
    if (!synth || voice === "silent") return silent(s);
    const u = (s.utterance = new SpeechSynthesisUtterance(text));
    u.lang = "ko-KR";
    u.rate = s.speed;
    u.voice =
      synth.getVoices().find((v) => v.voiceURI === voice) ||
      synth.getVoices().find((v) => /^ko/i.test(v.lang)) ||
      null;
    u.onstart = () => {
      if (session === s && s.mode === "waiting") {
        s.mode = "speech";
        s.start = performance.now();
        status("말하는 중", true);
      }
    };
    u.onboundary = (e) => {
      if (session !== s || s.mode !== "speech" || e.name !== "word") return;
      const f = s.frames[e.charIndex];
      if (f) s.start = performance.now() - f.start / s.speed;
    };
    u.onend = () => {
      if (session === s && s.mode !== "silent") stop();
    };
    u.onerror = () => silent(s);
    synth.speak(u);
  }

  function frame(now) {
    let accent = 0,
      beat = 0;
    const s = session;
    if (s) {
      const t =
        s.mode === "audio"
          ? audio.currentTime * 1000
          : (now - s.start) * s.speed;
      if (s.mode === "waiting") {
        if (now - s.start > 4000) {
          silent(s);
          if (s.utterance) synth.cancel();
        }
      } else if (
        (s.mode === "silent" && t > s.time) ||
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
          accent = f.accent;
          beat = Math.sin(p * Math.PI);
        } else show(1);
      }
    }

    return { accent, beat };
  }
  return { frame, speak, stop };
}
