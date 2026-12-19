"use client";

import { useEffect, useRef } from "react";

const VIEWBOX = 1254;
/** 두 눈 사이 (SVG 좌표): 시선 방향을 재는 기준점 */
const FACE = { x: 512, y: 467 };
const PUPIL_BASE = {
  left: { x: 408, y: 467 },
  right: { x: 615, y: 466.5 },
} as const;
/** 눈동자 이동 한계 (SVG 좌표). 위쪽은 눈꺼풀 아래로 살짝만 숨는다. */
const PUPIL_RANGE = { left: 36, right: 30, up: 9, down: 20 };
/** 눈을 다 감을 때 눈꺼풀이 내려오는 거리 */
const LID_TRAVEL = 84;
const BLINK_MS = 180;
/** 포인터 입력이나 센서 데이터가 이 시간 동안 끊기면 두리번거린다 */
const IDLE_MS = 4000;
/** 이 각도만큼 기울이면 눈동자 이동 범위 끝에 닿는다 */
const MAX_DEVICE_TILT = 24;
/** 캐릭터를 키워 원 안 상단 여백을 절반 정도로 줄이고, 몸 아래는 자연스럽게 맞춘다 */
const BODY_SCALE = 0.95;
const BODY_DROP = 2;
const BODY_REST = `translateY(${BODY_DROP}%) scale(${BODY_SCALE})`;
/** 배경은 몸과 반대로 조금 움직여 깊이감을 준다 */
const BG_SCALE = 1.08;
const BG_REST = `scale(${BG_SCALE})`;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

type DeviceOrientationConstructor = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<"granted" | "denied">;
};

/** 아바타를 누른 사용자 동작 안에서 iOS의 센서 권한 요청을 시작한다. */
function requestOrientationPermission() {
  if (
    !window.matchMedia("(any-pointer: coarse)").matches ||
    typeof DeviceOrientationEvent === "undefined"
  )
    return;
  const orientation = DeviceOrientationEvent as DeviceOrientationConstructor;
  if (typeof orientation.requestPermission === "function") {
    void orientation.requestPermission().catch(() => undefined);
  }
}

/**
 * 데스크톱에서는 커서, 모바일에서는 기기 기울기를 따라간다.
 * 모션 감소 설정에서는 눈동자만 입력을 따라가고, 기울기·숨쉬기·자동 깜빡임은 끈다.
 */
export function AvatarCharacterMotion({
  children,
  background,
  className,
}: {
  children: React.ReactNode;
  background?: React.ReactNode;
  className?: string;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const bgRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const body = bodyRef.current;
    const bg = bgRef.current;
    if (!root || !body || !bg) return;

    const sides = ["left", "right"] as const;
    const pupils = sides.map((side) =>
      root.querySelector<SVGCircleElement>(`[data-avatar-pupil="${side}"]`),
    );
    const lids = sides.map((side) =>
      root.querySelector<SVGGElement>(`[data-avatar-lid="${side}"]`),
    );
    if (pupils.some((p) => !p) || lids.some((l) => !l)) return;

    const reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduce = reduceQuery.matches;
    const rest = () => {
      body.style.transform = BODY_REST;
      bg.style.transform = BG_REST;
    };
    const onReduceChange = () => {
      reduce = reduceQuery.matches;
      if (reduce) rest();
    };
    reduceQuery.addEventListener("change", onReduceChange);

    const pointer = { x: 0, y: 0, last: -Infinity };
    const orientation = { x: 0, y: 0, last: -Infinity };
    const look = { x: 0, y: 0 };
    const lean = { x: 0, y: 0 };
    let idleTarget = { x: 0, y: 0 };
    let nextIdle = 0;
    let blinkStart = -1;
    let nextBlink = performance.now() + 2500;
    let visible = true;
    let raf = 0;
    let prev = performance.now();
    let orientationReference: { beta: number; gamma: number } | null = null;
    let orientationListening = false;
    const orientationConstructor =
      typeof DeviceOrientationEvent === "undefined"
        ? null
        : (DeviceOrientationEvent as DeviceOrientationConstructor);
    const orientationEnabled = Boolean(
      window.matchMedia("(any-pointer: coarse)").matches &&
      orientationConstructor,
    );

    const onOrientation = (event: DeviceOrientationEvent) => {
      if (event.beta === null || event.gamma === null) return;
      orientation.last = performance.now();
      if (!orientationReference) {
        orientationReference = { beta: event.beta, gamma: event.gamma };
        return;
      }

      const deltaX = event.gamma - orientationReference.gamma;
      const deltaY = event.beta - orientationReference.beta;
      const angle = ((window.screen.orientation?.angle ?? 0) * Math.PI) / 180;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      orientation.x = Math.max(
        -1,
        Math.min(1, (deltaX * cos + deltaY * sin) / MAX_DEVICE_TILT),
      );
      orientation.y = Math.max(
        -1,
        Math.min(1, (-deltaX * sin + deltaY * cos) / MAX_DEVICE_TILT),
      );
    };

    const syncOrientationListener = () => {
      const shouldListen = orientationEnabled && visible && !document.hidden;
      if (shouldListen && !orientationListening) {
        orientationReference = null;
        orientation.x = 0;
        orientation.y = 0;
        orientation.last = -Infinity;
        window.addEventListener("deviceorientation", onOrientation, {
          passive: true,
        });
        orientationListening = true;
      } else if (!shouldListen && orientationListening) {
        window.removeEventListener("deviceorientation", onOrientation);
        orientationReference = null;
        orientationListening = false;
      }
    };

    const onScreenOrientationChange = () => {
      orientationReference = null;
      orientation.x = 0;
      orientation.y = 0;
    };
    window.addEventListener("orientationchange", onScreenOrientationChange, {
      passive: true,
    });
    syncOrientationListener();

    const onPointer = (e: PointerEvent) => {
      if (orientationEnabled || e.pointerType === "touch") return;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.last = performance.now();
    };
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("pointerdown", onPointer, { passive: true });

    const frame = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      // 프레임레이트와 무관한 보간 계수
      const ease = (t: number) => (reduce ? 1 : 1 - Math.pow(1 - t, dt * 60));

      // 시선 목표 (-1..1)
      let gx = 0;
      let gy = 0;
      if (orientationEnabled && now - orientation.last < IDLE_MS) {
        gx = orientation.x;
        gy = orientation.y;
      } else if (now - pointer.last < IDLE_MS) {
        const box = root.getBoundingClientRect();
        const s = box.width / VIEWBOX;
        const dx = pointer.x - (box.left + FACE.x * s);
        const dy = pointer.y - (box.top + FACE.y * s);
        const d = Math.hypot(dx, dy) || 1;
        const m = Math.min(1, d / Math.max(240, box.width * 1.4));
        gx = (dx / d) * m;
        gy = (dy / d) * m;
      } else if (!reduce) {
        if (now > nextIdle) {
          idleTarget =
            Math.random() < 0.4
              ? { x: 0, y: 0 }
              : {
                  x: (Math.random() * 2 - 1) * 0.8,
                  y: (Math.random() * 2 - 1) * 0.5,
                };
          nextIdle = now + 1200 + Math.random() * 2200;
        }
        gx = idleTarget.x;
        gy = idleTarget.y;
      }
      look.x = lerp(look.x, gx, ease(0.18));
      look.y = lerp(look.y, gy, ease(0.18));
      lean.x = lerp(lean.x, gx, ease(0.06));
      lean.y = lerp(lean.y, gy, ease(0.06));

      // 깜빡임: 원래 눈꺼풀이 통째로 내려와 눈동자를 덮는다
      let blink = 0;
      if (!reduce && blinkStart < 0 && now > nextBlink) blinkStart = now;
      if (blinkStart >= 0) {
        const t = (now - blinkStart) / BLINK_MS;
        blink = t < 1 ? t : t < 2 ? 2 - t : 0;
        if (t >= 2) {
          blinkStart = -1;
          nextBlink = now + 2200 + Math.random() * 3500;
        }
      }

      const ox = look.x * (look.x > 0 ? PUPIL_RANGE.right : PUPIL_RANGE.left);
      const oy = look.y * (look.y > 0 ? PUPIL_RANGE.down : PUPIL_RANGE.up);
      const lidY = blink * LID_TRAVEL + (1 - blink) * Math.min(0, oy);
      sides.forEach((side, i) => {
        pupils[i]!.setAttribute("cx", (PUPIL_BASE[side].x + ox).toFixed(2));
        pupils[i]!.setAttribute("cy", (PUPIL_BASE[side].y + oy).toFixed(2));
        lids[i]!.setAttribute(
          "transform",
          `translate(0 ${lidY.toFixed(2)})`,
        );
      });

      if (!reduce) {
        const breathe = Math.sin(now / 900) * 0.006;
        body.style.transform =
          `translate(${(lean.x * 2).toFixed(2)}%, ${(BODY_DROP + lean.y * 1.2).toFixed(2)}%) ` +
          `rotateY(${(lean.x * 12).toFixed(2)}deg) rotateX(${(-lean.y * 7).toFixed(2)}deg) ` +
          `rotate(${(lean.x * 2.5).toFixed(2)}deg) ` +
          `scale(${(BODY_SCALE + breathe * 0.5).toFixed(4)}, ${(BODY_SCALE + breathe).toFixed(4)})`;
        bg.style.transform = `translate(${(-lean.x * 2).toFixed(2)}%, ${(-lean.y * 1.5).toFixed(2)}%) ${BG_REST}`;
      }

      if (visible && !document.hidden) raf = requestAnimationFrame(frame);
    };

    const start = () => {
      if (!raf && visible && !document.hidden) {
        prev = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    // 화면 밖이거나 탭이 숨겨지면 멈춘다
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncOrientationListener();
      start();
    });
    io.observe(root);
    const onVisibility = () => {
      syncOrientationListener();
      start();
    };
    document.addEventListener("visibilitychange", onVisibility);
    start();

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener(
        "orientationchange",
        onScreenOrientationChange,
      );
      if (orientationListening)
        window.removeEventListener("deviceorientation", onOrientation);
      reduceQuery.removeEventListener("change", onReduceChange);
    };
  }, []);

  return (
    <div
      ref={rootRef}
      className={className}
      style={{ position: "relative", perspective: 900 }}
      onClick={requestOrientationPermission}
    >
      {/* 배경은 움직여도 원 가장자리가 비지 않도록 조금 키워 둔다 */}
      <div
        ref={bgRef}
        aria-hidden
        style={{
          position: "absolute",
          inset: 0,
          willChange: "transform",
          transform: BG_REST,
        }}
      >
        {background}
      </div>
      <div
        ref={bodyRef}
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          transformOrigin: "bottom",
          willChange: "transform",
          transform: BODY_REST,
        }}
      >
        {children}
      </div>
    </div>
  );
}
