import { atlasSources, catalog } from "./catalog";

export type Images = ReadonlyMap<string, HTMLImageElement>;

/** Images that are missing or fail to load are left out, and placeholders are drawn for them. */
export async function loadImages(onProgress: (done: number, total: number) => void): Promise<Images> {
  const sources = [...new Set([
    ...atlasSources,
    ...Object.values(catalog.characters).map((c) => c.src),
    ...Object.values(catalog.tilesets).map((t) => t.src),
    ...Object.values(catalog.ground).map((g) => g.src),
  ])].filter((src) => src !== null);
  const images = new Map<string, HTMLImageElement>();
  let done = 0;
  await Promise.all(
    sources.map(async (src) => {
      const image = new Image();
      image.src = src;
      try {
        await image.decode();
        images.set(src, image);
      } catch {
        console.warn(`Image not loaded, using a placeholder: ${src}`);
      }
      onProgress(++done, sources.length);
    }),
  );
  return images;
}
