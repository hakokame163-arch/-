import { useRef, useState, type PointerEvent } from "react";
import type { Input } from "../engine/input/input";

const DEAD_ZONE = 0.22;

/** Drag anywhere on the pad to walk. The knob shows the direction. */
export function VirtualPad({ input }: { input: Input }) {
  const pointer = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (pointer.current !== e.pointerId) return;
    const box = e.currentTarget.getBoundingClientRect();
    let x = (e.clientX - box.left - box.width / 2) / (box.width / 2);
    let y = (e.clientY - box.top - box.height / 2) / (box.height / 2);
    const length = Math.hypot(x, y);
    if (length > 1) [x, y] = [x / length, y / length];
    setKnob({ x, y });
    const power = length < DEAD_ZONE ? 0 : 1 / length;
    input.setPad({ x: ((e.clientX - box.left) / box.width * 2 - 1) * power, y: ((e.clientY - box.top) / box.height * 2 - 1) * power });
  };
  const release = (e: PointerEvent<HTMLDivElement>) => {
    if (pointer.current !== e.pointerId) return;
    pointer.current = null;
    setKnob({ x: 0, y: 0 });
    input.setPad({ x: 0, y: 0 });
  };

  return (
    <div
      className="pad"
      aria-label="移動パッド"
      onPointerDown={(e) => {
        if (pointer.current !== null) return;
        pointer.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      }}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
    >
      <i className="pad-knob" style={{ transform: `translate(${knob.x * 38}px, ${knob.y * 38}px)` }} />
    </div>
  );
}
