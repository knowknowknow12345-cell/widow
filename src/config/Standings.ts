/**
 * Standing illustrations made of two parts (body + a whole head per expression), shared by every
 * character: `assets/portraits/<id>/portrait_config.json` with `"system": "standing"`, `body.png` and
 * `expressions/<expression>.png`. A new character or expression is files + JSON only, no code.
 * Pure data and pure functions (no DOM); drawing is rendering/StandingRenderer.
 * (Widow keeps her own multi-part breathing portrait, rendering/PortraitRenderer.)
 */
export interface StandingConfig {
  system: 'standing';
  id: string;
  displayName: string;
  /** Canvas size and neck joint (px of body.png). */
  body: { file: string; width: number; height: number; neck: [number, number] };
  /** Every expression image uses this same canvas and neck joint; `scale` = body px per head px (uniform). */
  head: { width: number; height: number; neck: [number, number]; scale: number };
  expressions: Record<string, string>;
  defaultExpression: string;
  /** Which way the art looks. It is mirrored when that would look off the screen. */
  facing: 'left' | 'right';
  /** On a 1920x1080 screen: px per body px, body canvas left edge, gap above the hair. */
  screen: { side: 'left' | 'right'; scale: number; x: number; hairTop: number };
  /** `amplitude`: neck travel in 1080p px. Seconds for the rest. */
  breath: { enabled: boolean; amplitude: number; inhale: number; hold: number; exhale: number; rest: number; variation: number };
  fade: { enabled: boolean; seconds: number };
}

const FILES = import.meta.glob('../../assets/portraits/*/portrait_config.json', { eager: true, import: 'default' }) as Record<string, { system?: string }>;

export const STANDINGS: Record<string, StandingConfig> = Object.fromEntries(
  Object.values(FILES).filter((c): c is StandingConfig => c.system === 'standing').map((c) => [c.id, c]),
);

/** Global switches (debug panel); each character also has its own in the config. */
export const STANDING_SETTINGS = { breathe: true, fade: true };

/** Expression that will really be shown: unknown ids fall back to the default one. */
export function expressionOf(c: StandingConfig, id: string): string {
  return Object.hasOwn(c.expressions, id) ? id : c.defaultExpression;
}

export interface StandingLayout {
  mirror: boolean;
  /** Screen px (unmirrored; the caller flips the whole figure when `mirror`). */
  body: { x: number; y: number; w: number; h: number };
  head: { x: number; y: number; w: number; h: number };
  /** Where both neck joints meet. */
  neck: { x: number; y: number };
}

/**
 * Places both parts for a screen `width` px wide (16:9). `breath` 0..1 lifts the neck by the amplitude:
 * the body stretches from its soles (they never leave the floor) and the head rides on the neck joint.
 */
export function standingLayout(c: StandingConfig, width: number, breath = 0, side = c.screen.side, zoom = 1): StandingLayout {
  const u = width / 1920, s = c.screen.scale * u * zoom, hs = c.head.scale * s;
  const [bnx, bny] = c.body.neck, [hnx, hny] = c.head.neck;
  const lift = breath * c.breath.amplitude * u;
  const neckX = c.screen.x * u + bnx * s;
  const restY = c.screen.hairTop * u + hny * hs;
  const bottom = restY + (c.body.height - bny) * s;
  const neckY = restY - lift;
  const top = bottom - (bottom - neckY) * (c.body.height / (c.body.height - bny));
  return {
    mirror: (side === 'left') !== (c.facing === 'right'),
    body: { x: neckX - bnx * s, y: top, w: c.body.width * s, h: bottom - top },
    head: { x: neckX - hnx * hs, y: neckY - hny * hs, w: c.head.width * hs, h: c.head.height * hs },
    neck: { x: neckX, y: neckY },
  };
}
