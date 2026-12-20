import { createSpeech, browserProvider } from "./speech.js";
import { createMotion } from "./motion.js";
export { cue, schedule } from "./lip-sync.js";
export const expressions = [
  "natural",
  "happy",
  "curious",
  "serious",
  "thinking",
] as const;
export type Expression = (typeof expressions)[number];
export interface Character {
  svg: string;
  labels: readonly string[];
  sets: readonly { name: string }[];
  draw: (
    pose: number,
    id: string,
    preview: boolean,
    set: number,
    surprise?: number,
  ) => string;
  createHair: (actor: SVGSVGElement) => {
    reset: () => void;
    moveHair: (
      time: number,
      dt: number,
      x: number,
      y: number,
      settings: { crown: number; bangs: number },
      shrug: number,
      headTilt?: number,
    ) => void;
  };
}
export interface Settings {
  hair?: { bangs?: number; crown?: number };
  body?: {
    bobbing?: boolean;
    eyebrows?: boolean;
    breathing?: boolean;
    followPointer?: boolean;
  };
  expression?: Expression;
  mouthSet?: number;
}
export interface AvatarOptions extends Settings {
  character: Character;
  speechProvider?: SpeechProvider;
  clip?: {
    src: string;
    text: string;
    segments?: readonly (readonly [string, number, number, number])[];
  };
  onStatus?: (message: string, playing: boolean) => void;
  onPose?: (pose: number) => void;
}
export interface SpeechOptions {
  speed?: number;
  voice?: string;
}
export interface SpeechRequest {
  text: string;
  speed: number;
  voice: string;
  signal: AbortSignal;
  onStart: () => void;
  onBoundary: (charIndex: number) => void;
  onEnd: () => void;
  onError: (error?: unknown) => void;
}
export interface SpeechProvider {
  startTimeoutMs?: number;
  speak(request: SpeechRequest): void | Promise<void>;
}
export const browserSpeechProvider: SpeechProvider = browserProvider;
export type TalkTiming =
  number | readonly (readonly [startMs: number, endMs: number])[];
function holdMilliseconds(seconds: number) {
  if (
    !Number.isFinite(seconds) ||
    seconds < 0 ||
    !Number.isFinite(seconds * 1000)
  )
    throw RangeError("유지 시간은 0초 이상의 숫자여야 합니다.");
  return seconds * 1000;
}
let nextInstance = 0;
export class Avatar {
  private readonly settings = {
    hair: { bangs: 2, crown: 2 },
    body: {
      bobbing: true,
      eyebrows: true,
      breathing: true,
      followPointer: true,
    },
    mood: 0,
  };
  private readonly root: HTMLElement;
  private readonly actor: SVGSVGElement;
  private readonly speech: ReturnType<typeof createSpeech>;
  private readonly motion: ReturnType<typeof createMotion>;
  private readonly prefix = "moon" + ++nextInstance + "-";
  private raf = 0;
  private disposed = false;
  private requestedPose = 0;
  private surpriseAmount = 0;
  private pose = -1;
  private set = 1;
  constructor(
    target: HTMLElement | string,
    private readonly options: AvatarOptions,
  ) {
    const root =
      typeof target === "string"
        ? document.querySelector<HTMLElement>(target)
        : target;
    if (!root) throw Error("아바타를 표시할 요소가 없습니다.");
    this.root = root;
    const prefix = this.prefix;
    // SVG와 입 모양은 신뢰하는 캐릭터 패키지에서만 가져온다.
    root.innerHTML = options.character.svg
      .replaceAll('id="', 'id="' + prefix)
      .replaceAll("url(#", "url(#" + prefix);
    this.actor = root.querySelector("svg")!;
    const element = (id: string) => root.querySelector("#" + prefix + id);
    this.configure(options);
    this.motion = createMotion(
      this.actor,
      element,
      this.settings,
      options.character.createHair(this.actor),
    );
    this.speech = createSpeech(
      options.clip,
      options.speechProvider,
      (p: number) => this.render(p),
      (m: string, on: boolean) => {
        if (!this.disposed) options.onStatus?.(m, on);
      },
    );
    this.render(0);
    const frame = (now: number) => {
      if (this.disposed) return;
      if (!this.root.contains(this.actor)) {
        this.destroy();
        return;
      }
      const speech = this.speech.frame(now);
      const reaction = this.motion.frame(now, this.requestedPose, speech);
      if (this.surpriseAmount !== reaction) {
        this.surpriseAmount = reaction;
        this.render(this.requestedPose, true);
      }
      if (!this.disposed) this.raf = requestAnimationFrame(frame);
    };
    this.raf = requestAnimationFrame(frame);
  }
  private render(p: number, force = false) {
    if (this.disposed) return;
    if (!Number.isInteger(p) || !this.options.character.labels[p])
      throw RangeError("잘못된 입 모양");
    this.requestedPose = p;
    if (this.surpriseAmount) p = 5;
    if (!force && p === this.pose) return;
    const changed = this.pose !== p;
    this.pose = p;
    const prefix = this.prefix;
    this.actor
      .querySelectorAll<SVGPathElement>(".base")
      .forEach(
        (path) => (path.style.clipPath = p ? "url(#" + prefix + "jaw)" : ""),
      );
    this.actor.querySelector("#" + prefix + "mouth")!.innerHTML = p
      ? this.options.character.draw(
          p,
          prefix + "live",
          false,
          this.set,
          this.surpriseAmount,
        )
      : "";
    if (changed) this.options.onPose?.(p);
  }
  configure({ hair, body, mouthSet, expression }: Settings) {
    Object.assign(this.settings.hair, hair);
    Object.assign(this.settings.body, body);
    if (expression) this.setExpression(expression);
    if (mouthSet !== undefined && mouthSet !== this.set) {
      if (!this.options.character.sets[mouthSet])
        throw RangeError("잘못된 입 모양 세트");
      this.set = mouthSet;
      if (this.pose >= 0) this.render(this.requestedPose, true);
    }
  }
  setExpression(value: Expression) {
    this.settings.mood = expressions.indexOf(value);
  }
  lookAt(x: number, y: number) {
    this.motion.lookAt(x, y);
  }
  blink() {
    this.motion.blink();
  }
  enter() {
    if (!this.disposed) this.motion.setVisible(true);
  }
  exit() {
    if (!this.disposed) this.motion.setVisible(false);
  }
  /** 어깨를 올린 뒤 유지할 시간(초). 기본값은 0.5초. */
  shrug(holdSeconds = 0.5) {
    if (!this.disposed) this.motion.shrug(holdMilliseconds(holdSeconds));
  }
  /** 놀람 유지 시간(기본 0.3초)과 강도(0.5~1, 기본 1). */
  surprise(holdSeconds = 0.3, intensity = 1) {
    if (this.disposed) return;
    if (!Number.isFinite(intensity) || intensity < 0.5 || intensity > 1)
      throw RangeError("놀람 강도는 0.5 이상 1 이하의 숫자여야 합니다.");
    this.motion.surprise(holdMilliseconds(holdSeconds), intensity);
  }
  showPose(p: number) {
    this.stop();
    this.render(p);
  }
  speak(text: string, options: SpeechOptions = {}) {
    if (!this.disposed && text.trim()) this.speech.speak(text, options);
  }
  talk(timing: TalkTiming) {
    if (!this.disposed) this.speech.talk(timing);
  }
  stop() {
    this.speech.stop();
  }
  destroy() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.motion.dispose();
    this.stop();
    this.actor.remove();
  }
}
