import { check, type Flags } from "../state/flags";
import { TILE, type Facing, type Rect, type Vec } from "../types";
import type { Exit, GameMap, Spawn } from "./map";

const SPEED = 150; // pixels per second
const STRIDE = 21; // pixels walked per animation frame
const PARTNER_GAP = 58;
/** The part of the body that touches things, around the feet. */
const BODY = { left: 11, right: 11, up: 11, down: 2 };

export type Walker = Vec & { facing: Facing; moving: boolean; walked: number };

export function isBlocked(map: Pick<GameMap, "width" | "height" | "solids">, x: number, y: number): boolean {
  const [l, r, t, b] = [x - BODY.left, x + BODY.right, y - BODY.up, y + BODY.down];
  if (l < 0 || t < 0 || r > map.width || b > map.height) return true;
  return map.solids.some(([sx, sy, w, h]: Rect) => r > sx && l < sx + w && b > sy && t < sy + h);
}

export const stepIndex = (w: Walker) => (w.moving ? 1 + Math.floor(w.walked / STRIDE) : 0);

/** Keeps the current facing on diagonals so that the sprite does not flicker. */
function face(current: Facing, { x, y }: Vec): Facing {
  const horizontal: Facing = x < 0 ? "left" : "right";
  const vertical: Facing = y < 0 ? "up" : "down";
  const lead = Math.abs(x) - Math.abs(y);
  if (Math.abs(lead) < 0.25 && (current === horizontal || current === vertical)) return current;
  return lead > 0 ? horizontal : vertical;
}

export class World {
  hero: Walker;
  partner: Walker;
  private trail: Vec[];

  constructor(readonly map: GameMap, { at: [tx, ty], facing }: Spawn) {
    this.hero = { x: tx * TILE, y: ty * TILE, facing, moving: false, walked: 0 };
    this.partner = { ...this.hero };
    this.trail = [{ x: this.hero.x, y: this.hero.y }];
    this.placePartner();
  }

  /** Puts the partner beside the hero when there is room. */
  private placePartner() {
    const { x, y } = this.hero;
    const spots: [number, number][] = [[-38, 0], [38, 0], [0, 38], [0, -38]];
    const spot = spots.find(([dx, dy]) => !isBlocked(this.map, x + dx, y + dy));
    if (!spot) return;
    this.partner.x += spot[0];
    this.partner.y += spot[1];
    this.trail.unshift({ x: this.partner.x, y: this.partner.y });
  }

  /** direction: length 0 to 1. seconds: time since the last call. */
  update(direction: Vec, seconds: number) {
    // Long pauses are cut and long frames split, so nobody passes through a wall.
    let left = Math.min(seconds, 0.25);
    while (left > 0) {
      const dt = Math.min(left, 1 / 60);
      this.moveHero(direction, dt);
      this.movePartner(dt);
      left -= dt;
    }
  }

  private moveHero(direction: Vec, dt: number) {
    const hero = this.hero;
    const length = Math.hypot(direction.x, direction.y);
    if (length < 0.01) {
      hero.moving = false;
      hero.walked = 0;
      return;
    }
    hero.facing = face(hero.facing, direction);
    const reach = (SPEED * dt) / Math.max(1, length);
    const from = { x: hero.x, y: hero.y };
    // One axis at a time, so the hero slides along walls.
    if (!isBlocked(this.map, hero.x + direction.x * reach, hero.y)) hero.x += direction.x * reach;
    if (!isBlocked(this.map, hero.x, hero.y + direction.y * reach)) hero.y += direction.y * reach;
    const moved = Math.hypot(hero.x - from.x, hero.y - from.y);
    hero.moving = moved > 0.01;
    if (!hero.moving) {
      hero.walked = 0;
      return;
    }
    hero.walked += moved;
    const last = this.trail[this.trail.length - 1]!;
    if (Math.hypot(hero.x - last.x, hero.y - last.y) >= 4) this.trail.push({ x: hero.x, y: hero.y });
  }

  /** The partner walks the hero's own path, which is always free of obstacles. */
  private movePartner(dt: number) {
    const p = this.partner;
    let gap = 0;
    let previous: Vec = p;
    for (const point of [...this.trail, this.hero]) {
      gap += Math.hypot(point.x - previous.x, point.y - previous.y);
      previous = point;
    }
    let reach = Math.min(gap - PARTNER_GAP, SPEED * 1.25 * dt);
    if (reach <= 0.05) {
      p.moving = false;
      p.walked = 0;
      return;
    }
    p.moving = true;
    while (reach > 0 && this.trail.length > 0) {
      const next = this.trail[0]!;
      const [dx, dy] = [next.x - p.x, next.y - p.y];
      const distance = Math.hypot(dx, dy);
      if (distance <= reach) {
        this.trail.shift();
        p.x = next.x;
        p.y = next.y;
        p.walked += distance;
        reach -= distance;
      } else {
        p.x += (dx / distance) * reach;
        p.y += (dy / distance) * reach;
        p.walked += reach;
        reach = 0;
      }
      if (distance > 0.5) p.facing = face(p.facing, { x: dx / distance, y: dy / distance });
    }
    if (this.trail.length === 0) this.trail.push({ x: this.hero.x, y: this.hero.y });
  }

  /** The way out the hero is standing in, if any. */
  exit(flags: Flags): Exit | undefined {
    const { x, y, facing } = this.hero;
    return this.map.exits.find(({ area: [ax, ay, w, h], ...exit }) =>
      x >= ax && x <= ax + w && y >= ay && y <= ay + h &&
      (exit.facing === undefined || exit.facing === facing) && check(exit.when, flags));
  }

  position() {
    const { x, y, facing } = this.hero;
    const at: [number, number] = [+(x / TILE).toFixed(3), +(y / TILE).toFixed(3)];
    return { map: this.map.id, at, facing };
  }
}
