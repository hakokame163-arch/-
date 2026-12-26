import { useEffect, useState } from "react";
import lowerTown from "../data/chapter1/maps/lower_town.json";
import { loadImages, type Images } from "../engine/assets/images";
import { parseMap } from "../engine/map/map";
import { loadSave, type SaveData } from "../engine/state/save";
import { useGame } from "../engine/state/store";
import { Field } from "./Field";

const map = parseMap(lowerTown);

export function App() {
  const [images, setImages] = useState<Images>();
  const [progress, setProgress] = useState("");
  const [playing, setPlaying] = useState<{ position?: SaveData["position"] }>();
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    void loadImages((done, total) => setProgress(`読み込み中 ${done}/${total}`)).then(setImages);
  }, []);

  if (images && playing) {
    return <Field images={images} map={map} position={playing.position} onTitle={() => setPlaying(undefined)} />;
  }

  const save = loadSave();
  const start = (from: SaveData | null) => {
    useGame.getState().restore(from);
    setConfirming(false);
    setPlaying(from?.position.map === map.id ? { position: from.position } : {});
  };

  return (
    <main className="title">
      <h1>最下層の技術者</h1>
      <p>第1章　灯りのない町</p>
      <div className="cast" aria-hidden="true">
        <i style={{ backgroundImage: "url(assets/characters/hero.png)" }} />
        <i style={{ backgroundImage: "url(assets/characters/partner.png)" }} />
      </div>
      {!images ? (
        <p role="status">{progress || "読み込み中"}</p>
      ) : confirming ? (
        <section className="window">
          <p>今の記録は上書きされます。</p>
          <button autoFocus onClick={() => setConfirming(false)}>やめる</button>
          <button onClick={() => start(null)}>はじめから始める</button>
        </section>
      ) : (
        <section className="window">
          {save && <button autoFocus onClick={() => start(save)}>つづきから</button>}
          <button autoFocus={!save} onClick={() => (save ? setConfirming(true) : start(null))}>はじめから</button>
        </section>
      )}
      <p className="help">矢印キー・WASD、または画面のパッドで歩く</p>
    </main>
  );
}
