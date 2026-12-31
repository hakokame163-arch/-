import { catalog, character } from "../assets/catalog";
import type { Images } from "../assets/images";
import { TILE, type Facing } from "../types";
import type { GameMap, Mood } from "./map";
import { stepIndex, type Walker, type World } from "./world";

const CRUMB = 3;

/** Repeatable noise from 0 to 1, so the ground looks the same on every visit. */
function noise(x: number, y: number) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

/** Chooses a whole number of screen pixels per game pixel, so the art stays sharp. */
export function pickZoom(screenWidth: number, screenHeight: number) {
  return Math.max(1, Math.floor(Math.min(screenWidth / 340, screenHeight / 300)));
}

export class Renderer {
  private readonly context: CanvasRenderingContext2D;
  private readonly ground: HTMLCanvasElement;
  private readonly shade = document.createElement("canvas");
  private readonly shadeContext: CanvasRenderingContext2D;
  private readonly standing: { y: number; draw: () => void }[];

  constructor(private readonly canvas: HTMLCanvasElement, private readonly images: Images, private readonly map: GameMap) {
    this.context = canvas.getContext("2d", { alpha: false })!;
    this.shadeContext = this.shade.getContext("2d")!;
    this.ground = this.paintGround();
    this.standing = [
      ...map.props.filter((p) => !p.flat).map((p) => ({
        y: p.base,
        draw: () => p.parts.forEach((part) => this.drawPart(this.context, part)),
      })),
      ...map.npcs.map((n) => ({
        y: n.at[1] * TILE,
        draw: () => this.drawCharacter(n.character, n.at[0] * TILE, n.at[1] * TILE, n.facing, 0, n.action),
      })),
    ];
  }

  resize(screenWidth: number, screenHeight: number, pixelRatio: number) {
    const zoom = pickZoom(screenWidth * pixelRatio, screenHeight * pixelRatio);
    const width = Math.ceil((screenWidth * pixelRatio) / zoom);
    const height = Math.ceil((screenHeight * pixelRatio) / zoom);
    for (const c of [this.canvas, this.shade]) {
      c.width = width;
      c.height = height;
    }
    this.canvas.style.width = `${(width * zoom) / pixelRatio}px`;
    this.canvas.style.height = `${(height * zoom) / pixelRatio}px`;
    this.context.imageSmoothingEnabled = false;
  }

  render(world: World, mood: Mood, time: number) {
    const { context: c, canvas, map } = this;
    const { hero, partner } = world;
    const camera = {
      x: follow(hero.x, canvas.width, map.width),
      y: follow(hero.y - 24, canvas.height, map.height),
    };
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = "#0d0b10";
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.translate(-camera.x, -camera.y);
    c.save();
    c.beginPath();
    c.rect(0, 0, map.width, map.height); // long walls may run past the edge of the map
    c.clip();
    c.drawImage(this.ground, 0, 0);
    const walker = (id: string, w: Walker) => ({
      y: w.y,
      draw: () => this.drawCharacter(id, w.x, w.y, w.facing, stepIndex(w)),
    });
    [...this.standing, walker("partner", partner), walker("hero", hero)]
      .sort((a, b) => a.y - b.y)
      .forEach((item) => item.draw());
    c.restore();
    this.drawMood(mood, camera, time);
  }

  private paintGround() {
    const { map, images } = this;
    const layer = document.createElement("canvas");
    layer.width = map.width;
    layer.height = map.height;
    const c = layer.getContext("2d")!;
    const [columns, rows] = [map.ground[0]!.length, map.ground.length];
    /** The nearest ground inside the map, so that nothing happens along its edge. */
    const kind = (x: number, y: number) => {
      const row = map.ground[Math.min(rows - 1, Math.max(0, Math.floor(y / TILE)))]!;
      return map.legend[row[Math.min(columns - 1, Math.max(0, Math.floor(x / TILE)))]!]!;
    };
    const paint = (name: string, x: number, y: number, size: number) => {
      const texture = catalog.ground[name];
      if (!texture) return c.clearRect(x, y, size, size); // void
      const image = texture.src === null ? undefined : images.get(texture.src);
      if (image) {
        const [tx, ty] = texture.at;
        c.drawImage(image, tx + (x % texture.size), ty + (y % texture.size), size, size, x, y, size, size);
      } else {
        c.fillStyle = texture.color;
        c.fillRect(x, y, size, size);
      }
    };
    /** Built floors end in a straight line, and so does everything but rock against the dark. */
    const mixes = (a: string, b: string) =>
      a !== b && ![a, b].some((name) => name === "wood_floor" || name === "iron_floor") &&
      (![a, b].includes("void") || [a, b].includes("rock_floor"));
    for (let y = 0; y < map.height; y += TILE) {
      for (let x = 0; x < map.width; x += TILE) paint(kind(x, y), x, y, TILE);
    }
    // Where two kinds of ground meet, crumbs of one spill over the other so the border is not a straight line.
    for (let ty = 0; ty < map.height; ty += TILE) {
      for (let tx = 0; tx < map.width; tx += TILE) {
        const own = kind(tx, ty);
        const around = [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => kind(tx + dx * TILE, ty + dy * TILE)));
        if (!around.some((name) => mixes(own, name))) continue;
        for (let y = ty; y < ty + TILE; y += CRUMB) {
          for (let x = tx; x < tx + TILE; x += CRUMB) {
            const reach = 3 + noise(x >> 3, y >> 3) * 11;
            const angle = noise(x, y) * Math.PI * 2;
            const other = kind(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
            if (mixes(own, other)) paint(other, x, y, CRUMB);
          }
        }
      }
    }
    map.props.filter((p) => p.flat).forEach((p) => p.parts.forEach((part) => this.drawPart(c, part)));
    return layer;
  }

  private drawPart(c: CanvasRenderingContext2D, { art, x, y }: GameMap["props"][number]["parts"][number]) {
    const [sx, sy, w, h] = art.rect;
    const image = art.src === null ? undefined : this.images.get(art.src);
    if (image) c.drawImage(image, sx, sy, w, h, x, y, w, h);
    else {
      c.fillStyle = "#6b5a48";
      c.fillRect(x + 2, y + 2, w - 4, h - 4);
    }
  }

  private drawCharacter(id: string, px: number, py: number, facing: Facing, step: number, action?: string) {
    const c = this.context;
    const { frame: [w, h], foot, rows, walk } = catalog.characterSheet;
    const info = character(id);
    const [x, y] = [Math.round(px), Math.round(py)];
    c.fillStyle = "rgba(8, 6, 12, 0.38)";
    c.beginPath();
    c.ellipse(x, y - 1, 15, 5, 0, 0, Math.PI * 2);
    c.fill();
    const image = info.src === null ? undefined : this.images.get(info.src);
    if (!image) {
      c.fillStyle = info.placeholder ?? "#8a7a9a";
      c.fillRect(x - 13, y - 58, 26, 58);
      return;
    }
    const cycle = info.walk?.[facing] ?? walk[facing];
    const column = action === undefined ? cycle[step % cycle.length]! : info.actions[action]!;
    const row = action === undefined ? rows[facing] : rows.action;
    c.drawImage(image, column * w, row * h, w, h, x - foot[0], y - foot[1], w, h);
  }

  /** Tints the town and opens warm holes in the dark around the lights. */
  private drawMood(mood: Mood, camera: { x: number; y: number }, time: number) {
    const s = this.shadeContext;
    const { width, height } = this.shade;
    s.globalCompositeOperation = "source-over";
    s.clearRect(0, 0, width, height);
    s.globalAlpha = mood.alpha;
    s.fillStyle = mood.overlay;
    s.fillRect(0, 0, width, height);
    s.globalAlpha = 1;
    const c = this.context;
    c.setTransform(1, 0, 0, 1, 0, 0);
    const lights = this.map.lights.map((light) => {
      const flicker = 1 + Math.round(Math.sin(time * 7) + Math.sin(time * 11.3)) * 0.015;
      return {
        x: light.at[0] * TILE - camera.x,
        y: light.at[1] * TILE - camera.y,
        r: light.radius * TILE * flicker,
        color: light.color,
      };
    });
    s.globalCompositeOperation = "destination-out";
    for (const { x, y, r } of lights) {
      const g = s.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, "rgba(0,0,0,0.95)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      s.fillStyle = g;
      s.fillRect(x - r, y - r, r * 2, r * 2);
    }
    c.drawImage(this.shade, 0, 0);
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = 0.22;
    for (const { x, y, r, color } of lights) {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, "#000");
      c.fillStyle = g;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = "source-over";
  }
}

/** Camera edge: centred on the target, inside the map, or centring a map smaller than the screen. */
function follow(target: number, view: number, size: number) {
  if (size <= view) return Math.round((size - view) / 2);
  return Math.round(Math.min(size - view, Math.max(0, target - view / 2)));
}
