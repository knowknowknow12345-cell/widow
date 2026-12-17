/** Vite emits fingerprinted sheets. Decode each exactly once, before the loop starts. */
const urls = import.meta.glob('../../assets/characters/stage01/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;
const sheets = new Map<string, HTMLImageElement>();
let loading: Promise<void> | undefined;
export function preloadStageArt(): Promise<void> {
  return (loading ??= Promise.all(
    Object.entries(urls).map(async ([path, url]) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      sheets.set(path.slice(path.lastIndexOf('/') + 1), image);
    }),
  ).then(() => undefined));
}

export function sheet(name: string): HTMLImageElement {
  const image = sheets.get(name);
  if (!image) throw new Error('Undecoded STAGE 01 sheet ' + name);
  return image;
}
