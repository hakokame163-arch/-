import { useEffect, useRef, useState } from "react";
import type { Images } from "../engine/assets/images";
import { Input } from "../engine/input/input";
import { moodFor, type GameMap } from "../engine/map/map";
import { Renderer } from "../engine/map/renderer";
import { World } from "../engine/map/world";
import { writeSave, type SaveData } from "../engine/state/save";
import { snapshot, useGame } from "../engine/state/store";
import { VirtualPad } from "./VirtualPad";

const AUTOSAVE_SECONDS = 5;

type Props = { images: Images; map: GameMap; position?: SaveData["position"]; onTitle: () => void };

export function Field({ images, map, position, onTitle }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [input] = useState(() => new Input());
  const [world] = useState(() => new World(map, position));
  const [menu, setMenu] = useState(false);
  const [message, setMessage] = useState("");
  const paused = useRef(false);
  paused.current = menu;

  const save = () => writeSave(snapshot(world.position()));

  useEffect(() => {
    const renderer = new Renderer(canvas.current!, images, map);
    const detach = input.attach();
    const resize = () => renderer.resize(innerWidth, innerHeight, devicePixelRatio || 1);
    resize();
    addEventListener("resize", resize);
    const autosave = () => void writeSave(snapshot(world.position()));
    const onHide = () => document.hidden && autosave();
    addEventListener("pagehide", autosave);
    document.addEventListener("visibilitychange", onHide);
    let last = performance.now();
    let sinceSave = 0;
    let frame = requestAnimationFrame(function tick(now) {
      const seconds = Math.max(0, (now - last) / 1000);
      last = now;
      if (!paused.current) {
        world.update(input.direction(), seconds);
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
      detach();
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
      <p className="place">{map.name}</p>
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
            <button autoFocus onClick={() => setMenu(false)}>町に戻る</button>
            <button onClick={() => setMessage(save() ? "記録しました。" : "このブラウザでは記録できません。")}>記録する</button>
            <button onClick={onTitle}>タイトルへ</button>
            <p role="status">{message || "歩いている間は自動でも記録されます。"}</p>
          </section>
        </div>
      )}
    </main>
  );
}
