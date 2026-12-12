"use client";
import { useEffect, useRef, type Ref } from "react";
import { Avatar as Engine, type AvatarOptions } from "@m00n/avatar-core";
export type Props = AvatarOptions & { className?: string; ref?: Ref<Engine> };
export function Avatar({
  ref,
  className,
  character,
  clip,
  speechProvider,
  ...options
}: Props) {
  const host = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | null>(null);
  const callbacks = useRef(options);
  useEffect(() => {
    callbacks.current = options;
  });
  useEffect(() => {
    const avatar = new Engine(host.current!, {
      character,
      clip,
      speechProvider,
      onPose: (p) => callbacks.current.onPose?.(p),
      onStatus: (m, on) => callbacks.current.onStatus?.(m, on),
    });
    engine.current = avatar;
    if (typeof ref === "function") ref(avatar);
    else if (ref) ref.current = avatar;
    return () => {
      if (typeof ref === "function") ref(null);
      else if (ref) ref.current = null;
      engine.current = null;
      avatar.destroy();
    };
  }, [character, clip, speechProvider, ref]);
  useEffect(() => engine.current?.configure(options));
  return <div className={className} ref={host} />;
}
