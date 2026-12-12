import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  browserSpeechProvider,
  expressions,
  type Avatar as Engine,
} from "@m00n/avatar-core";
import { Avatar } from "@m00n/avatar-react";
import { moon } from "@m00n/avatar-moon";
import intro from "./intro.wav";
import logo from "./header.svg?raw";
import "./style.css";

const clip = {
  src: intro,
  segments: [
    ["안녕하세요", 90, 1000, 1],
    ["배문형입니다", 1110, 2110, 0],
    ["오늘은어떤이야기를해볼까요", 2220, 4320, 2],
  ] as const,
  text: "안녕하세요! 배문형입니다. 오늘은 어떤 이야기를 해 볼까요?",
};
const moods = ["자연스럽게", "신나게", "궁금하게", "진지하게"];
const poseOrder = [0, 1, 2, 3, 4, 8, 5, 6, 7];
const preview = (pose: number, set: number, id: string) => (
  <svg
    viewBox="316 582 430 204"
    aria-hidden="true"
    dangerouslySetInnerHTML={{ __html: moon.draw(pose, id, true, set) }}
  />
);
function App() {
  const engine = useRef<Engine | null>(null);
  const [text, setText] = useState(clip.text);
  const timed = !text.trim();
  const [seconds, setSeconds] = useState(3);
  const [playing, setPlaying] = useState(false);
  const [message, setMessage] = useState("대기 중");
  const [voice, setVoice] = useState("auto");
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [zoom, setZoom] = useState(false);
  const [pose, setPose] = useState(0);
  const [mood, setMood] = useState(0);
  const [mouth, setMouth] = useState(1);
  const [speed, setSpeed] = useState(1);
  const [bob, setBob] = useState(false);
  const [bangs, setBangs] = useState(1);
  const [crown, setCrown] = useState(1);
  const [follow, setFollow] = useState(true);
  const [breath, setBreath] = useState(true);
  useEffect(() => {
    const synth = window.speechSynthesis;
    if (!synth) return;
    const sync = () =>
      setVoices(synth.getVoices().filter((v) => /^ko/i.test(v.lang)));
    sync();
    synth.addEventListener("voiceschanged", sync);
    return () => synth.removeEventListener("voiceschanged", sync);
  }, []);
  const stop = () => engine.current?.stop();
  function reset() {
    stop();
    setMood(0);
    setMouth(1);
    setSpeed(1);
    setVoice("auto");
    setZoom(false);
    setText(clip.text);
    setSeconds(3);
    setBob(false);
    setBangs(1);
    setCrown(1);
    setFollow(true);
    setBreath(true);
  }
  return (
    <main>
      <header>
        <div className="brand">
          <span dangerouslySetInnerHTML={{ __html: logo }} />
          Moon Voice Lab
        </div>
        <small>M00N.PRO</small>
      </header>
      <section>
        <div className="preview">
          <div className={zoom ? "stage zoom" : "stage"}>
            <Avatar
              ref={engine}
              character={moon}
              className="stage-actor"
              clip={clip}
              speechProvider={browserSpeechProvider}
              mouthSet={mouth}
              expression={expressions[mood]}
              hair={{ bangs, crown }}
              body={{ bobbing: bob, breathing: breath, followPointer: follow }}
              onStatus={(msg, on) => {
                setPlaying(on);
                setMessage(msg);
              }}
              onPose={setPose}
            />
            <span id="status" role="status" className={playing ? "active" : ""}>
              {message}
            </span>
            <button id="zoom" onClick={() => setZoom(!zoom)}>
              {zoom ? "전체 보기" : "얼굴 확대"}
            </button>
          </div>
          <div id="sets" role="group" aria-label="입 모양 세트">
            {moon.sets.map(({ name }, i) => (
              <button
                key={name}
                aria-pressed={mouth === i}
                onClick={() => setMouth(i)}
              >
                {preview(i === 3 ? 2 : 3, i, "set" + i)}
                {name}
              </button>
            ))}
          </div>
        </div>
        <aside>
          <h1>아바타 목소리</h1>
          <div className="row">
            <label htmlFor="line">대사</label>
            <span id="count">{text.length} / 160</span>
          </div>
          <textarea
            id="line"
            placeholder="대사를 비우면 지정한 시간 동안 입을 움직입니다."
            maxLength={160}
            value={text}
            onChange={(e) => {
              stop();
              setText(e.target.value);
            }}
          />
          <b>표정</b>
          <div className="choices" id="mood">
            {moods.map((label, i) => (
              <button
                key={label}
                onClick={() => setMood(i)}
                aria-pressed={mood === i}
              >
                {label}
              </button>
            ))}
          </div>
          {timed ? (
            <>
              <label className="row" htmlFor="duration">
                대사 없이 말하기
                <output>{seconds.toFixed(1)}초</output>
              </label>
              <input
                id="duration"
                type="range"
                min="0.5"
                max="30"
                step="0.5"
                value={seconds}
                onChange={(e) => {
                  stop();
                  setSeconds(+e.target.value);
                }}
              />
            </>
          ) : (
            <>
              <label htmlFor="voice">목소리</label>
              <select
                id="voice"
                value={voice}
                onChange={(e) => {
                  stop();
                  setVoice(e.target.value);
                }}
              >
                <option value="auto">한국어 · 자동</option>
                <option value="silent">무음</option>
                {voices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name}
                  </option>
                ))}
              </select>
              <div className="row">
                <label htmlFor="rate">말하기 속도</label>
                <output>{speed.toFixed(1)}×</output>
              </div>
              <input
                type="range"
                min=".5"
                max="1.6"
                step=".1"
                value={speed}
                id="rate"
                onChange={(e) => {
                  stop();
                  setSpeed(+e.target.value);
                }}
              />
            </>
          )}
          <label className="row motion">
            위아래 떨림
            <input
              type="checkbox"
              role="switch"
              id="bob"
              checked={bob}
              onChange={(e) => setBob(e.target.checked)}
            />
          </label>
          <button
            id="play"
            className={playing ? "running" : ""}
            onClick={() =>
              playing
                ? stop()
                : timed
                  ? engine.current?.talk(seconds * 1000)
                  : engine.current?.speak(text, { speed, voice })
            }
          >
            {playing ? "정지" : "말하기"}
          </button>
        </aside>
      </section>
      <footer>
        <div className="row">
          <b>입 모양</b>
          <button id="reset" onClick={reset}>
            ↺ 초기화
          </button>
        </div>
        <div className="choices" id="poses">
          {poseOrder.map((i) => (
            <button
              key={i}
              aria-pressed={pose === i}
              onClick={() => {
                engine.current?.showPose(i);
                setMessage(moon.labels[i]);
              }}
            >
              {preview(i, mouth, "p" + i)}
              {moon.labels[i]}
            </button>
          ))}
        </div>
        <details>
          <summary>움직임</summary>
          <label>
            앞머리 · {Math.round(bangs * 100)}%
            <input
              type="range"
              min="0"
              max="2"
              step=".1"
              value={bangs}
              onChange={(e) => setBangs(+e.target.value)}
            />
          </label>
          <label>
            윗머리 · {Math.round(crown * 100)}%
            <input
              type="range"
              min="0"
              max="2"
              step=".1"
              value={crown}
              onChange={(e) => setCrown(+e.target.value)}
            />
          </label>
          <label>
            시선 추적
            <input
              type="checkbox"
              checked={follow}
              onChange={(e) => setFollow(e.target.checked)}
            />
          </label>
          <label>
            호흡
            <input
              type="checkbox"
              checked={breath}
              onChange={(e) => setBreath(e.target.checked)}
            />
          </label>
        </details>
      </footer>
    </main>
  );
}
createRoot(document.getElementById("app")!).render(<App />);
