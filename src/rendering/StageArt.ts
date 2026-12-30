/** Vite emits fingerprinted sheets. Start decoding all at boot, with nonblocking retries for the bar. */
const urls = import.meta.glob(['../../assets/characters/stage01/*.png', '../../assets/characters/stage02/*.png', '../../assets/characters/stage03/*.png', '../../assets/characters/interlude02/*.png', '../../assets/scenes/*/*.png'], {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;
const sheets = new Map<string, HTMLImageElement>();
let loading: Promise<void> | undefined;
async function decodeSheet(name: string, url: string): Promise<void> {
  const image = new Image();
  image.src = url;
  await image.decode();
  if (!image.naturalWidth || !image.naturalHeight) throw new Error('Empty stage sheet ' + name);
  sheets.set(name, image);
}

// The bar can render while the network recovers. Never start requests from the frame loop.
async function loadBar(name: string, url: string): Promise<void> {
  for (const delay of [0, 600, 3000, 12000]) {
    if (delay) await new Promise(resolve => setTimeout(resolve, delay));
    try {
      await decodeSheet(name, url);
      return;
    } catch (error) {
      console.warn('Bar image unavailable', name, error);
    }
  }
}

export function readySheet(name: string): HTMLImageElement | undefined {
  const image = sheets.get(name);
  return image?.complete && image.naturalWidth && image.naturalHeight ? image : undefined;
}

export function preloadStageArt(): Promise<void> {
  return (loading ??= Promise.all(
    Object.entries(urls).map(async ([path, url]) => {
      const name = path.slice(path.lastIndexOf('/') + 1);
      if (path.includes('/scenes/bar/')) {
        void loadBar(name, url);
        return;
      }
      await decodeSheet(name, url);
    }),
  ).then(() => undefined));
}

export function sheet(name: string): HTMLImageElement {
  const image = sheets.get(name);
  if (!image) throw new Error('Undecoded stage sheet ' + name);
  return image;
}
