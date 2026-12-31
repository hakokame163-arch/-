import { useEffect, useRef, useState } from "react";
import type { Images } from "../engine/assets/images";
import { Input } from "../engine/input/input";
import { enter, type Place } from "../engine/map/atlas";
import { moodFor } from "../engine/map/map";
import { Renderer } from "../engine/map/renderer";
import { World } from "../engine/map/world";
import { writeSave } from "../engine/state/save";
import { snapshot, useGame } from "../engine/state/store";
import { VirtualPad } from "./VirtualPad";

const AUTOSAVE_SECONDS = 5;
const FADE_MS = 240; // same as .fade in style.css

type Props = { images: Images; place: Place; onTitle: () => void };

export function Field({ images, place, onTitle }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [input] = useState(() => new Input());
  const [world, setWorld] = useState(() => new World(place.map, place.at));
  const { map } = world;
  const [leaving, setLeaving] = useState(false);
  const [menu, setMenu] = useState(false);
  const [message, setMessage] = useState("");
  const paused = useRef(false);
  paused.current = menu;

  const save = () => writeSave(snapshot(world.position()));

  useEffect(() => input.attach(), [input]);

  useEffect(() => {
    const renderer = new Renderer(canvas.current!, images, map);
    const resize = () => renderer.resize(innerWidth, innerHeight, devicePixelRatio || 1);
    resize();
    addEventListener("resize", resize);
    const autosave = () => void writeSave(snapshot(world.position()));
    const onHide = () => document.hidden && autosave();
    addEventListener("pagehide", autosave);
    document.addEventListener("visibilitychange", onHide);
    let last = performance.now();
    let sinceSave = 0;
    let left = false;
    let arrival = 0;
    autosave();
    let frame = requestAnimationFrame(function tick(now) {
      const seconds = Math.max(0, (now - last) / 1000);
      last = now;
      if (!paused.current && !left) {
        world.update(input.direction(), seconds);
        const exit = world.exit(useGame.getState().flags);
        if (exit) {
          left = true;
          setLeaving(true);
          arrival = window.setTimeout(() => {
            const next = enter(exit.to, exit.spawn);
            setWorld(new World(next.map, next.at));
            setLeaving(false);
          }, FADE_MS);
        }
        sinceSave += seconds;
        if (sinceSave > AUTOSAVE_SECONDS) {
          sinceSave = 0;
          autosave();
        }
      }
      renderer.render(world, moodFor(map, useGame.getState().flags), now / 1000);
      frame = requestAnimationFrame(tick);
    });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(arrival);
      removeEventListener("resize", resize);
      removeEventListener("pagehide", autosave);
      document.removeEventListener("visibilitychange", onHide);
      autosave();
    };
  }, [images, input, map, world]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Escape" || e.repeat) return;
      input.clear();
      setMessage("");
      setMenu((open) => !open);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [input]);

  return (
    <main className="field">
      <canvas ref={canvas} aria-label={map.name} />
      <i className={leaving ? "fade dark" : "fade"} />
      <p className="place" key={map.id}>{map.name}</p>
      <button
        className="menu-button"
        onClick={() => {
          input.clear();
          setMessage("");
          setMenu(true);
        }}
      >
        メニュー
      </button>
      {!menu && <VirtualPad input={input} />}
      {menu && (
        <div className="veil">
          <section className="window" role="dialog" aria-label="メニュー">
            <button autoFocus onClick={() => setMenu(false)}>ゲームに戻る</button>
            <button onClick={() => setMessage(save() ? "記録しました。" : "このブラウザでは記録できません。")}>記録する</button>
            <button onClick={onTitle}>タイトルへ</button>
            <p role="status">{message || "歩いている間は自動でも記録されます。"}</p>
          </section>
        </div>
      )}
    </main>
  );
}
