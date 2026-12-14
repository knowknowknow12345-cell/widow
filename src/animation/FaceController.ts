import type { CharacterRig } from './CharacterRig';
import exprJson from '../../assets/characters/protagonist/expressions.json';

export interface Expression { eyes: 'open' | 'closed'; mouth: string; browY: number; browRot: number; eyeY: number }
export interface ExpressionData {
  default: string;
  blink: { minInterval: number; maxInterval: number; duration: number; doubleChance: number };
  expressions: Record<string, Expression>;
}
export const EXPRESSIONS = exprJson as unknown as ExpressionData;

/** Small deterministic RNG (mulberry32) so blinks are irregular but reproducible in tests. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Face layer: expression (smug by default, focus / effort while fighting, wince when
 * hurt, eyes closed on death) and irregular blinking. Writes part visibility, the
 * mouth image and eyebrow offsets; never touches gameplay.
 */
export class FaceController {
  expression: string;
  /** seconds until the next blink */
  nextBlink: number;
  /** remaining blink time (eyes shut) */
  blinkLeft = 0;
  private pendingDouble = false;
  blinks = 0;
  private rand: () => number;

  constructor(readonly data: ExpressionData = EXPRESSIONS, seed = 7) {
    this.rand = rng(seed);
    this.expression = data.default;
    this.nextBlink = this.interval();
  }

  private interval(): number {
    const b = this.data.blink;
    return b.minInterval + this.rand() * (b.maxInterval - b.minInterval);
  }

  /** Pick the expression: dead > hurt > clip face > default. */
  static choose(move: string, clipFace: string | null, def: string): string {
    if (move === 'dead') return 'dead';
    if (move === 'hurt') return 'hurt';
    return clipFace ?? def;
  }

  update(dt: number, expression: string): void {
    this.expression = this.data.expressions[expression] ? expression : this.data.default;
    const ex = this.data.expressions[this.expression];
    if (ex.eyes === 'closed') { this.blinkLeft = 0; return; }
    if (this.blinkLeft > 0) {
      this.blinkLeft -= dt;
      if (this.blinkLeft <= 0 && this.pendingDouble) { this.pendingDouble = false; this.nextBlink = 0.12; }
      return;
    }
    this.nextBlink -= dt;
    if (this.nextBlink <= 0) {
      this.blinkLeft = this.data.blink.duration;
      this.blinks++;
      this.pendingDouble = this.rand() < this.data.blink.doubleChance;
      this.nextBlink = this.interval();
    }
  }

  get eyesClosed(): boolean {
    return this.data.expressions[this.expression].eyes === 'closed' || this.blinkLeft > 0;
  }

  apply(rig: CharacterRig): void {
    const ex = this.data.expressions[this.expression];
    const closed = this.eyesClosed;
    for (const p of rig.parts) {
      switch (p.name) {
        case 'eye_near': case 'eye_far': p.visible = !closed; p.offsetY = ex.eyeY; break;
        case 'eye_closed_near': case 'eye_closed_far': p.visible = closed; break;
        case 'mouth': p.imageOverride = ex.mouth; break;
        case 'eyebrow_near': case 'eyebrow_far':
          p.offsetY = ex.browY;
          p.rotation = (ex.browRot * Math.PI / 180) * (p.name === 'eyebrow_far' ? -1 : 1);
          break;
      }
    }
  }
}
