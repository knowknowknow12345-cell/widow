/**
 * Standing illustrations, shared by every character: a body, a head joined to it at the neck, and expressions.
 * `assets/portraits/<dir>/portrait_config.json` with `"system": "standing"`. A new character, expression, outfit or
 * hair style is files + JSON only, no code. Two ways to give the head, one way to draw it (`lookOf`):
 *
 * - whole heads: `body` + `head` + `expressions` (`expressions/<file>`, one picture per expression);
 * - a fixed head per era and parts per expression: `bodies` + `eras`, and `<era>/expression_config.json` lists the
 *   parts of each expression (file, place in the head base's px, order, visible). Only the parts ever change.
 *
 * Pure data and pure functions (no DOM); drawing is rendering/StandingRenderer.
 */
export interface BodyConfig { file: string; width: number; height: number; neck: [number, number] }
/** `scale` = body px per head px (uniform); `neck` = the head's px that lies on the body's neck joint. */
export interface HeadConfig { width: number; height: number; neck: [number, number]; scale: number }
/** One picture of an expression, in px of the head's canvas; drawn by `z`, lowest first. */
export interface PartConfig { part: string; file: string; x: number; y: number; w: number; h: number; z: number; visible: boolean }
export interface EraConfig extends HeadConfig {
  /** The picture all expressions of the era share (null: each expression is a whole head). */
  base: string | null;
  defaultExpression: string;
  /** The body of this era (left out: the character's default one). A line can still ask for another. */
  body?: string;
  expressions: Record<string, PartConfig[]>;
  /** The head in pieces instead of one base (`<era>/head_layers.json`): each strand of hair with its own place in the order. */
  layers?: LayerConfig[];
}
/** A piece of the head all expressions share. `behind`: drawn before the body (hair down the back, the neck in its collar). */
export interface LayerConfig extends PartConfig { behind?: boolean }

export interface StandingConfig {
  system: 'standing';
  id: string;
  /** Folder under assets/portraits (default: the id). */
  dir: string;
  displayName: string;
  /** The default body and the default era's head: they decide where the figure stands on the screen. */
  body: BodyConfig;
  head: HeadConfig;
  /** Of the default era: expression id -> file. */
  expressions: Record<string, string>;
  defaultExpression: string;
  bodies: Record<string, BodyConfig>;
  defaultBody: string;
  eras: Record<string, EraConfig>;
  defaultEra: string;
  /** Which way the art looks. It is mirrored when that would look off the screen. */
  facing: 'left' | 'right';
  /** On a 1920x1080 screen: px per body px, body canvas left edge, gap above the hair. */
  screen: { side: 'left' | 'right'; scale: number; x: number; hairTop: number; /** Where the figure ends, as a share of the screen height (default: behind the dialogue box). 1 when it is wider than the box. */ cut?: number };
  /** `amplitude`: neck travel in 1080p px. Seconds for the rest. */
  breath: BreathConfig & { enabled: boolean; amplitude: number };
  fade: { enabled: boolean; seconds: number };
}
export interface BreathConfig { inhale: number; hold: number; exhale: number; rest: number; variation: number }

const FILES = import.meta.glob('../../assets/portraits/*/portrait_config.json', { eager: true, import: 'default' }) as Record<string, Partial<StandingConfig>>;
const PARTS = import.meta.glob('../../assets/portraits/*/*/expression_config.json', { eager: true, import: 'default' }) as Record<string, Record<string, PartConfig[]>>;

const LAYERS = import.meta.glob('../../assets/portraits/*/*/head_layers.json', { eager: true, import: 'default' }) as Record<string, LayerConfig[]>;

/** Fills in what a config leaves out, so that both kinds read the same. */
function complete(raw: Partial<StandingConfig>): StandingConfig {
  const c = { ...raw, dir: raw.dir ?? raw.id! } as StandingConfig;
  if (raw.eras) {
    c.eras = Object.fromEntries(Object.entries(raw.eras).map(([era, e]) =>
      [era, { ...e, expressions: PARTS[`../../assets/portraits/${c.dir}/${era}/expression_config.json`] ?? {}, layers: LAYERS[`../../assets/portraits/${c.dir}/${era}/head_layers.json`] }]));
    c.head = c.eras[c.defaultEra];
    c.body = c.bodies[c.defaultBody];
    c.defaultExpression = c.eras[c.defaultEra].defaultExpression;
    c.expressions = Object.fromEntries(Object.keys(c.eras[c.defaultEra].expressions).map((n) => [n, n]));
  } else {
    const { width: w, height: h } = c.head;
    c.bodies = { default: c.body };
    c.defaultBody = 'default';
    c.defaultEra = 'default';
    c.eras = { default: {
      ...c.head, base: null, defaultExpression: c.defaultExpression,
      expressions: Object.fromEntries(Object.entries(c.expressions).map(([n, file]) =>
        [n, [{ part: 'head', file: `expressions/${file}`, x: 0, y: 0, w, h, z: 0, visible: true }]])),
    } };
  }
  return c;
}

export const STANDINGS: Record<string, StandingConfig> = Object.fromEntries(
  Object.values(FILES).filter((c) => c.system === 'standing').map((c) => [c.id, complete(c)]),
);

/** Global switches (debug panel); each character also has its own in the config. */
export const STANDING_SETTINGS = { breathe: true, fade: true };

const has = (o: object, k: string) => Object.hasOwn(o, k);

/** Expression that will really be shown: unknown ids fall back to the era's default one (unknown eras to the default era). */
export function expressionOf(c: StandingConfig, id: string, era = ''): string {
  const e = c.eras[has(c.eras, era) ? era : c.defaultEra];
  return has(e.expressions, id) ? id : e.defaultExpression;
}

/** What to draw for a line's body, era and expression; everything unknown falls back to its default. */
export interface StandingLook { bodyId: string; era: string; expression: string; body: BodyConfig; head: EraConfig; /** Over the body, then under it: lowest first. */ parts: PartConfig[]; behind: PartConfig[] }
export function lookOf(c: StandingConfig, expression: string, era = '', bodyId = ''): StandingLook {
  const e = has(c.eras, era) ? era : c.defaultEra, b = has(c.bodies, bodyId) ? bodyId : c.eras[e].body ?? c.defaultBody;
  const head = c.eras[e], x = expressionOf(c, expression, e);
  const order = (l: PartConfig[]) => l.filter((p) => p.visible).sort((p, q) => p.z - q.z), layers = head.layers ?? [];
  return { bodyId: b, era: e, expression: x, body: c.bodies[b], head, parts: order([...layers.filter((p) => !p.behind), ...head.expressions[x]]), behind: order(layers.filter((p) => p.behind)) };
}

/** Every picture of a character (preloading). */
export function filesOf(c: StandingConfig): string[] {
  const eras = Object.values(c.eras);
  return [...new Set([
    ...Object.values(c.bodies).map((b) => b.file), ...eras.flatMap((e) => (e.base ? [e.base] : [])),
    ...eras.flatMap((e) => (e.layers ?? []).map((p) => p.file)),
    ...eras.flatMap((e) => Object.values(e.expressions).flat().map((p) => p.file)),
  ])];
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
 * Places body and head for a screen `width` px wide (16:9). `breath` 0..1 lifts the neck by the amplitude:
 * the body stretches from its soles (they never leave the floor) and the head rides on the neck joint.
 * The default body and era set the place, so another hair style or outfit never moves or scales the figure.
 */
export function standingLayout(c: StandingConfig, width: number, breath = 0, side = c.screen.side, zoom = 1, look: { body: BodyConfig; head: HeadConfig } = c): StandingLayout {
  const u = width / 1920, s = c.screen.scale * u * zoom, hs = look.head.scale * s;
  const [bnx, bny] = look.body.neck, [hnx, hny] = look.head.neck;
  const lift = breath * c.breath.amplitude * u;
  const neckX = c.screen.x * u + c.body.neck[0] * s;
  const restY = c.screen.hairTop * u + c.head.neck[1] * c.head.scale * s;
  const bottom = restY + (look.body.height - bny) * s;
  const neckY = restY - lift;
  const top = bottom - (bottom - neckY) * (look.body.height / (look.body.height - bny));
  return {
    mirror: (side === 'left') !== (c.facing === 'right'),
    body: { x: neckX - bnx * s, y: top, w: look.body.width * s, h: bottom - top },
    head: { x: neckX - hnx * hs, y: neckY - hny * hs, w: look.head.width * hs, h: look.head.height * hs },
    neck: { x: neckX, y: neckY },
  };
}

const smooth = (k: number) => k * k * (3 - 2 * k);
const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/** Breath amount 0 (rest) .. 1 (full inhale) at time t (s), with per-cycle variation. */
export function breathAt(t: number, b: BreathConfig): number {
  const cycle = b.inhale + b.hold + b.exhale + b.rest;
  const n = Math.floor(t / cycle);
  let u = t - n * cycle;
  const amp = 1 + (hash(n) * 2 - 1) * b.variation;
  let v: number;
  if (u < b.inhale) v = smooth(u / b.inhale);
  else if ((u -= b.inhale) < b.hold) v = 1;
  else if ((u -= b.hold) < b.exhale) v = 1 - smooth(u / b.exhale);
  else v = 0;
  return v * amp;
}
