import { createSpeech, browserProvider } from "./speech.js";
import { createMotion } from "./motion.js";
export { cue, schedule } from "./lip-sync.js";
export const expressions = ["natural", "happy", "curious", "serious"] as const;
export type Expression = (typeof expressions)[number];
export interface Character {
  svg: string;
  labels: readonly string[];
  sets: readonly { name: string }[];
  draw: (pose: number, id: string, preview: boolean, set: number) => string;
  createHair: (actor: SVGSVGElement) => {
    reset: () => void;
    moveHair: (
      time: number,
      dt: number,
      x: number,
      y: number,
      settings: { crown: number; bangs: number },
      shrug: number,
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
      this.motion.frame(now, this.pose, speech);
      if (!this.disposed) this.raf = requestAnimationFrame(frame);
    };
    this.raf = requestAnimationFrame(frame);
  }
  private render(p: number, force = false) {
    if (this.disposed || (!force && p === this.pose)) return;
    if (!Number.isInteger(p) || !this.options.character.labels[p])
      throw RangeError("잘못된 입 모양");
    this.pose = p;
    const prefix = this.prefix;
    this.actor
      .querySelectorAll<SVGPathElement>(".base")
      .forEach(
        (path) => (path.style.clipPath = p ? "url(#" + prefix + "jaw)" : ""),
      );
    this.actor.querySelector("#" + prefix + "mouth")!.innerHTML = p
      ? this.options.character.draw(p, prefix + "live", false, this.set)
      : "";
    this.options.onPose?.(p);
  }
  configure({ hair, body, mouthSet, expression }: Settings) {
    Object.assign(this.settings.hair, hair);
    Object.assign(this.settings.body, body);
    if (expression) this.setExpression(expression);
    if (mouthSet !== undefined && mouthSet !== this.set) {
      if (!this.options.character.sets[mouthSet])
        throw RangeError("잘못된 입 모양 세트");
      this.set = mouthSet;
      if (this.pose >= 0) this.render(this.pose, true);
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
  /** 어깨를 올린 뒤 유지할 시간(초). 기본값은 0.5초. */
  shrug(holdSeconds = 0.5) {
    if (this.disposed) return;
    if (
      !Number.isFinite(holdSeconds) ||
      holdSeconds < 0 ||
      holdSeconds > Number.MAX_VALUE / 1000
    )
      throw RangeError("으쓱 유지 시간은 0초 이상의 숫자여야 합니다.");
    this.motion.shrug(holdSeconds * 1000);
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
