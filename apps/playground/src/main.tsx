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
const moods = ["자연스럽게", "신나게", "궁금하게", "진지하게", "갸웃"];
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
  const [timed, setTimed] = useState(false);
  const [seconds, setSeconds] = useState(3);
  const [intensity, setIntensity] = useState(1);
  const [surpriseHold, setSurpriseHold] = useState("0.3");
  const [hold, setHold] = useState("0.5");
  const [playing, setPlaying] = useState(false);
  const [message, setMessage] = useState("대기 중");
  const [voice, setVoice] = useState("auto");
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [zoom, setZoom] = useState(false);
  const [pose, setPose] = useState(0);
  const [mood, setMood] = useState(0);
  const [mouth, setMouth] = useState(1);
  const [speed, setSpeed] = useState(1);
  const [bob, setBob] = useState(true);
  const [eyebrows, setEyebrows] = useState(true);
  const [bangs, setBangs] = useState(2);
  const [crown, setCrown] = useState(2);
  const [follow, setFollow] = useState(true);
  const [breath, setBreath] = useState(true);
  useEffect(() => engine.current?.enter(), []);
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
    engine.current?.enter();
    stop();
    setMood(0);
    setMouth(1);
    setSpeed(1);
    setVoice("auto");
    setZoom(false);
    setText(clip.text);
    setTimed(false);
    setSeconds(3);
    setHold("0.5");
    setSurpriseHold("0.3");
    setIntensity(1);
    setBob(true);
    setEyebrows(true);
    setBangs(2);
    setCrown(2);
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
              body={{
                bobbing: bob,
                eyebrows,
                breathing: breath,
                followPointer: follow,
              }}
              onStatus={(msg, on) => {
                setPlaying(on);
                setMessage(msg);
              }}
              onPose={setPose}
            />
            <span id="status" role="status" className={playing ? "active" : ""}>
              {message}
            </span>
            <div className="actions">
              <div className="action-controls presence">
                <button id="enter" onClick={() => engine.current?.enter()}>
                  등장
                </button>
                <button id="exit" onClick={() => engine.current?.exit()}>
                  퇴장
                </button>
              </div>
              <div className="action-controls">
                <label className="intensity">
                  놀람 강도
                  <input
                    type="range"
                    aria-label="놀람 강도"
                    min="0.5"
                    max="1"
                    step="0.05"
                    value={intensity}
                    onChange={(e) => setIntensity(e.target.valueAsNumber)}
                  />
                  <output>{intensity.toFixed(2)}</output>
                </label>
              </div>
              {(
                [
                  ["surprise", "놀람", surpriseHold, setSurpriseHold],
                  ["shrug", "어깨 으쓱", hold, setHold],
                ] as const
              ).map(([action, label, value, update]) => (
                <div key={action} className="action-controls">
                  <label>
                    유지
                    <input
                      type="number"
                      min="0"
                      step="0.1"
                      aria-label={`${action === "shrug" ? "으쓱" : label} 유지 시간(초)`}
                      value={value}
                      onChange={(e) => update(e.target.value)}
                    />
                    초
                  </label>
                  <button
                    id={action}
                    disabled={
                      !value ||
                      Number(value) < 0 ||
                      !Number.isFinite(Number(value) * 1000)
                    }
                    onClick={() =>
                      action === "surprise"
                        ? engine.current?.surprise(Number(value), intensity)
                        : engine.current?.shrug(Number(value))
                    }
                  >
                    {label}
                  </button>
                </div>
              ))}
            </div>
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
          <div className="choices" role="group" aria-label="말하기 방식">
            {[false, true].map((withoutText) => (
              <button
                key={String(withoutText)}
                aria-pressed={timed === withoutText}
                onClick={() => {
                  if (timed === withoutText) return;
                  stop();
                  setTimed(withoutText);
                }}
              >
                {withoutText ? "대사 없이 말하기" : "대사로 말하기"}
              </button>
            ))}
          </div>
          {timed ? (
            <>
              <label className="row" htmlFor="duration">
                말하기 시간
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
              <div className="row">
                <label htmlFor="line">대사</label>
                <span id="count">{text.length} / 160</span>
              </div>
              <textarea
                id="line"
                placeholder="말할 대사를 입력하세요."
                maxLength={160}
                value={text}
                onChange={(e) => {
                  stop();
                  setText(e.target.value);
                }}
              />
            </>
          )}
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
          {!timed && (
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
            말할 때 들썩임
            <input
              type="checkbox"
              role="switch"
              id="bob"
              checked={bob}
              onChange={(e) => setBob(e.target.checked)}
            />
          </label>
          <label className="row motion">
            자동 눈썹 움직임
            <input
              type="checkbox"
              role="switch"
              id="eyebrows"
              checked={eyebrows}
              onChange={(e) => setEyebrows(e.target.checked)}
            />
          </label>
          <button
            id="play"
            disabled={!timed && !text.trim()}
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
