/**
 * 2D affine transform (column-major like Canvas setTransform(a,b,c,d,e,f)).
 * | a c e |
 * | b d f |
 * | 0 0 1 |
 */
export class Transform2D {
  constructor(
    public a = 1, public b = 0, public c = 0,
    public d = 1, public e = 0, public f = 0,
  ) {}

  static identity(): Transform2D { return new Transform2D(); }

  /** Translation, then rotation, then (non-uniform) scale. */
  static fromTRS(x: number, y: number, rot: number, sx = 1, sy = 1): Transform2D {
    const cs = Math.cos(rot), sn = Math.sin(rot);
    return new Transform2D(cs * sx, sn * sx, -sn * sy, cs * sy, x, y);
  }

  /** this * other (apply `other` first, then `this`). */
  multiply(o: Transform2D): Transform2D {
    return new Transform2D(
      this.a * o.a + this.c * o.b,
      this.b * o.a + this.d * o.b,
      this.a * o.c + this.c * o.d,
      this.b * o.c + this.d * o.d,
      this.a * o.e + this.c * o.f + this.e,
      this.b * o.e + this.d * o.f + this.f,
    );
  }

  apply(x: number, y: number): { x: number; y: number } {
    return { x: this.a * x + this.c * y + this.e, y: this.b * x + this.d * y + this.f };
  }

  /** Inverse transform (rig rest-pose conversions). */
  invert(): Transform2D {
    const det = this.a * this.d - this.b * this.c || 1e-9;
    const a = this.d / det, b = -this.b / det, c = -this.c / det, d = this.a / det;
    return new Transform2D(a, b, c, d, -(a * this.e + c * this.f), -(b * this.e + d * this.f));
  }

  /** Rotation angle of the x basis vector. */
  rotation(): number { return Math.atan2(this.b, this.a); }
  /** Determinant sign tells whether the transform is mirrored. */
  determinant(): number { return this.a * this.d - this.b * this.c; }
}
