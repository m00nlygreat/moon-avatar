import type { ReactNode } from "react";

import {
  avatarArt,
  eyeLid,
  eyeLidLine,
  eyeWhite,
} from "../../character-moon/src/landing-art";
import { AvatarCharacterMotion } from "./landing-motion.js";

/** 커피 김(22·23번 경로)은 천천히 하늘거린다. */
const steamClass: Record<number, string> = {
  22: "anim-steam",
  23: "anim-steam anim-steam-b",
};

/** 원본 눈동자 자리를 덮는 흰자 조각 (좌·우) */
const patch = {
  left: { x: 390, y: 457.5, width: 36, height: 29 },
  right: { x: 597, y: 457, width: 37, height: 29 },
} as const;

/** 눈동자 기본 위치 (원본 SVG 좌표) */
const pupil = {
  left: { cx: 408, cy: 467 },
  right: { cx: 615, cy: 466.5 },
} as const;

const lidFill = {
  left: { x: 300, width: 190 },
  right: { x: 505, width: 200 },
} as const;

const sides = ["left", "right"] as const;

/**
 * 커서를 바라보는 캐릭터 아바타.
 * 그림은 서버에서 SVG로 그리고, 시선·기울기·깜빡임만 클라이언트에서 움직인다.
 */
export function LandingAvatar({
  className,
  background,
}: {
  className?: string;
  background?: ReactNode;
}) {
  return (
    <AvatarCharacterMotion className={className} background={background}>
      <svg
        viewBox="0 0 1254 1254"
        role="img"
        aria-label="배문형 캐릭터 아바타"
        style={{
          display: "block",
          width: "100%",
          height: "100%",
          overflow: "visible",
        }}
      >
        <defs>
          {sides.map((side) => (
            <clipPath key={`white-${side}`} id={`avatar-eye-white-${side}`}>
              <path d={eyeWhite[side]} />
              <rect {...patch[side]} />
            </clipPath>
          ))}
          {sides.map((side) => (
            <clipPath key={`all-${side}`} id={`avatar-eye-${side}`}>
              <path d={eyeLid[side]} />
              <polygon points={eyeLidLine[side]} />
              <path d={eyeWhite[side]} />
              <rect {...patch[side]} />
            </clipPath>
          ))}
        </defs>

        {avatarArt.map(([fill, d], i) => (
          <path key={i} d={d} fill={fill} className={steamClass[i]} />
        ))}

        {/* 원본 눈동자를 지우고 움직이는 눈동자를 그린 뒤, 원래 눈꺼풀을 그 위에 다시 올린다. */}
        {sides.map((side) => (
          <g key={side} clipPath={`url(#avatar-eye-${side})`}>
            <g clipPath={`url(#avatar-eye-white-${side})`}>
              <rect {...patch[side]} fill="#fee5bd" />
              <circle
                data-avatar-pupil={side}
                {...pupil[side]}
                r="15"
                fill="#060606"
              />
            </g>
            <g data-avatar-lid={side}>
              <rect
                x={lidFill[side].x}
                y="300"
                width={lidFill[side].width}
                height="145"
                fill="#fec50d"
              />
              <path d={eyeLid[side]} fill="#fec50d" />
              <polygon points={eyeLidLine[side]} fill="#060606" />
            </g>
          </g>
        ))}
      </svg>
    </AvatarCharacterMotion>
  );
}
