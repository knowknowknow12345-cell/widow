import GALMURI_URL from '../../assets/fonts/galmuri/Galmuri11.woff2?url';
import GALMURI_BOLD_URL from '../../assets/fonts/galmuri/Galmuri11-Bold.woff2?url';

/**
 * Korean pixel font for dialogue / tutorial UI: Galmuri11 (SIL OFL 1.1,
 * assets/fonts/galmuri/LICENSE-OFL.md). Drawn at its pixel size (12 px) on the
 * 640x360 canvas so the glyphs stay on the pixel grid.
 */
export const FONT = '12px Galmuri11, monospace';
export const FONT_BOLD = '12px Galmuri11Bold, Galmuri11, monospace';

let loaded = false;
export const fontsReady = (): boolean => loaded;

export function loadFonts(): Promise<void> {
  if (typeof FontFace === 'undefined' || typeof document === 'undefined') return Promise.resolve();
  const faces = [new FontFace('Galmuri11', `url(${GALMURI_URL})`), new FontFace('Galmuri11Bold', `url(${GALMURI_BOLD_URL})`)];
  return Promise.all(faces.map((f) => f.load().then((ff) => { document.fonts.add(ff); }).catch(() => undefined)))
    .then(() => { loaded = true; });
}
