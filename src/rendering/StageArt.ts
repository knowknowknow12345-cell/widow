import { blank, loadArt, usable } from './ArtLoader';

/** Vite emits fingerprinted sheets. All are asked for at boot; what fails is asked for again (`loadArt`). */
const urls = import.meta.glob(['../../assets/characters/stage01/*.png', '../../assets/characters/stage02/*.png', '../../assets/characters/stage03/*.png', '../../assets/characters/stage04/*.png', '../../assets/characters/interlude02/*.png', '../../assets/scenes/*/*.png'], {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;
const sheets = new Map<string, HTMLImageElement>();
let loading: Promise<void> | undefined;
let version = 0;
/** Goes up when a sheet arrives: what was painted and kept while one was missing has to be painted again. */
export const artVersion = (): number => version;

export function readySheet(name: string): HTMLImageElement | undefined {
  const image = sheets.get(name);
  return usable(image) ? image : undefined;
}

/** Never rejects. The bar has its own stand-in, so nothing waits for it. */
export function preloadStageArt(): Promise<void> {
  return (loading ??= Promise.all(
    Object.entries(urls).map(async ([path, url]) => {
      const name = path.slice(path.lastIndexOf('/') + 1), image = new Image();
      const job = loadArt(image, url, () => { sheets.set(name, image); version++; });
      if (!path.includes('/scenes/bar/')) await job;
    }),
  ).then(() => undefined));
}

/** A sheet to draw from. One that has not arrived draws nothing until it does; it never throws (that stood the game still). */
export function sheet(name: string): HTMLImageElement {
  return readySheet(name) ?? blank();
}
