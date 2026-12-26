import type { Vec } from "../types";

const KEYS: Record<string, readonly [number, number]> = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

/** One direction from the keyboard or the on-screen pad. */
export class Input {
  private readonly held = new Set<string>();
  private pad: Vec = { x: 0, y: 0 };

  attach(): () => void {
    const down = (e: KeyboardEvent) => {
      if (!(e.code in KEYS) || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      this.held.add(e.code);
    };
    const up = (e: KeyboardEvent) => void this.held.delete(e.code);
    const clear = () => this.clear();
    addEventListener("keydown", down);
    addEventListener("keyup", up);
    addEventListener("blur", clear);
    document.addEventListener("visibilitychange", clear);
    return () => {
      removeEventListener("keydown", down);
      removeEventListener("keyup", up);
      removeEventListener("blur", clear);
      document.removeEventListener("visibilitychange", clear);
      clear();
    };
  }

  setPad(pad: Vec) {
    this.pad = pad;
  }

  clear() {
    this.held.clear();
    this.pad = { x: 0, y: 0 };
  }

  direction(): Vec {
    if (this.held.size === 0) return this.pad;
    let [x, y] = [0, 0];
    for (const code of this.held) {
      x += KEYS[code]![0];
      y += KEYS[code]![1];
    }
    [x, y] = [Math.sign(x), Math.sign(y)];
    const length = Math.hypot(x, y) || 1;
    return { x: x / length, y: y / length };
  }
}
