import type { Prop, StageData } from '../stages/StageData';

type G = CanvasRenderingContext2D;
const ink = '#100e1e';
const hash = (i: number, j: number) => {
  const v = Math.sin(i * 32.27 + j * 19.63) * 43758.5;
  return v - Math.floor(v);
};

/** All decoration is painted in world pixels relative to the existing floor. */
export class HideoutArt {
  private layer?: HTMLCanvasElement;
  private readonly desk: number;
  private readonly windows: number[];
  private readonly floor: number;
  private g!: G;
  constructor(private stage: StageData) {
    this.desk = stage.props!.find((p) => p.kind === 'desk')!.x;
    this.floor = stage.zones[0].spawn.y;
    this.windows = stage.props!.filter((p) => p.kind === 'window').map((p) => p.x);
  }
  private rect(c: string, x: number, y: number, w: number, h: number) {
    this.g.fillStyle = c;
    this.g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  private fade(x: number, y: number, w: number, h: number, ...colors: string[]) {
    const gradient = this.g.createLinearGradient(0, y, 0, y + h);
    colors.forEach((c, i) => gradient.addColorStop(i / (colors.length - 1), c));
    this.g.fillStyle = gradient;
    this.g.fillRect(x, y, w, h);
  }
  private light(x: number, y: number, w: number, h: number, c: string) {
    const g = this.g;
    g.save();
    g.translate(x, y);
    g.scale(w, h);
    const a = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    a.addColorStop(0, c);
    a.addColorStop(1, c.slice(0, 7) + '00');
    g.fillStyle = a;
    g.fillRect(-1, -1, 2, 2);
    g.restore();
  }
  private line(c: string, x: number, y: number, u: number, v: number, thick = 1) {
    const n = Math.max(1, Math.abs(x - u), Math.abs(y - v));
    for (let i = 0; i <= n; i++) this.rect(c, x + ((u - x) * i) / n, y + ((v - y) * i) / n, thick, thick);
  }
  private wall() {
    const r = this.rect.bind(this);
    this.fade(0, -464, this.stage.width, 464, '#0e0e20', '#24213a', '#35263d', '#161426');
    for (let j = 0; j < 46; j++) {
      for (let i = 0; i < 29; i++) {
        const x = i * 30 - (j % 2) * 15,
          y = -460 + j * 10;
        const t = hash(i, j);
        r(t > 0.78 ? '#ac637311' : t > 0.47 ? '#0d092335' : '#08091e22', x, y, 29, 9);
        r('#080a1c55', x, y + 9, 30, 1);
        r('#080a1c66', x, y, 1, 9);
        r('#ffb9be10', x + 2, y, Math.floor(t * 25), 1);
        r('#09081755', x + 4 + t * 19, y + 3 + t * 3, 3, 1);
      }
    }
    for (const x of this.windows) this.light(x, -152, 150, 165, '#475dd86e');
    // Riveted I-beams and the overhead pipe run.
    for (const x of [42, 252, 460, 706]) {
      r('#0c0a1944', x - 12, -464, 32, 464);
      r(ink, x - 8, -464, 16, 464);
      r('#312c48', x - 6, -464, 12, 464);
      r('#1b192d', x - 3, -464, 6, 464);
      r('#50415b', x - 6, -464, 1, 464);
      for (let y = -450; y < 0; y += 72) {
        r(ink, x - 9, y, 18, 11);
        r('#383149', x - 8, y, 16, 9);
        for (const k of [-6, 4]) {
          r(ink, x + k, y + 3, 2, 3);
          r('#74617a', x + k, y + 3, 2, 1);
        }
      }
      this.line('#100f21', x, -276, x + 65, -341, 6);
      this.line('#413656', x, -276, x + 65, -341);
    }
    for (const y of [-316, -267, -253, -77, -69]) {
      const h = y === -267 ? 11 : 5;
      this.fade(30, y, 770, h, '#0c0d19', '#4a3d59', '#282237', '#100e20');
      for (let x = 46; x < 800; x += 67) {
        r(ink, x, y - 1, 5, h + 2);
        r('#514059', x + 1, y, 2, h - 1);
      }
    }
    for (let i = 0; i < 7; i++) {
      const x = [42, 42, 252, 252, 460, 460, 706][i],
        w = i < 4 ? 209 : i < 6 ? 246 : 100;
      for (let a = 0; a <= w; a++) {
        const y = -262 + Math.round(Math.sin((a * Math.PI) / w) * [46, 33, 67, 56, 54, 29, 43][i]);
        r('#0e0c1b', x + a, y, 1, i % 2 ? 2 : 3);
      }
    }
    for (const x of [62, 269, 689]) {
      for (const k of [0, 7]) {
        r(ink, x + k, -250, 6, 250);
        r('#413853', x + 1 + k, -250, 3, 250);
        r('#645065', x + k + 1, -250, 1, 250);
        for (let y = -222; y < 0; y += 49) {
          r('#131224', x + k - 1, y, 8, 6);
          r('#55435e', x + k - 1, y, 8, 1);
        }
      }
    }
    // Floor behind the walkable edge.
    this.fade(32, -15, 768, 15, '#0d0c19', '#282338', '#433349');
    for (let x = 0; x < 800; x += 48) this.line('#110f20', x, -14, x - 8, 0);
    for (let i = 0; i < 300; i++) r('#a57a8d38', hash(i, 8) * 800, -1 - hash(i, 4) * 12, 1 + hash(4, i) * 6, 1);
  }

  private skyline(x: number) {
    const g = this.g,
      r = this.rect.bind(this);
    g.save();
    g.translate(x, -230);
    r('#0e0c1c', -51, -5, 102, 130);
    r('#62506d', -50, -5, 100, 2);
    g.save();
    g.beginPath();
    g.rect(-45, 0, 90, 115);
    g.clip();
    this.fade(-45, 0, 90, 115, '#24254e', '#675396', '#e87fa7', '#522e60');
    const moon = x === this.windows[0];
    if (moon) {
      this.light(16, 24, 33, 33, '#ffd5da97');
      for (let j = -9; j <= 9; j++) {
        const l = Math.round(Math.sqrt(86 - j * j));
        r(j < 3 ? '#ffeddf' : '#ffcfcc', 16 - l, 24 + j, l * 2 + 1, 1);
      }
    }
    for (let i = 0; i < 48; i++) r('#edbcff68', hash(x, i) * 90 - 45, hash(i, x) * 47, 1, 1);
    for (let i = 0; i < 20; i++)
      r('#fec3e030', hash(x + 13, i) * 110 - 70, 14 + hash(i, 30) * 41, 10 + hash(i, 84) * 29, 1 + (i % 2));
    for (let z = 0; z < 3; z++) {
      let a = -48;
      for (let i = 1; a < 46; i++) {
        const seed = x + i + z * 71;
        const b = Math.floor(7 + hash(11, seed) * (9 + z * 4));
        const y = Math.floor(36 + z * 17 + hash(seed, 3) * 30) - (z === 1 && i === 2 ? 23 : 0);
        const c = ['#785687', '#463f72', '#211f42'][z];
        r(c, a, y, b, 120 - y);
        r(c, a + 2, y - 4, b - 6, 6);
        r(['#966597', '#5b4981', '#373059'][z], a, y, 3, 120 - y);
        if (i % 2 === 0) {
          r(c, a + 4, y - 14, 1, 14);
          r('#ff809c', a + 4, y - 14, 1, 1);
        }
        for (let u = 2; u < b - 2; u += 4)
          for (let v = y + 4; v < 112; v += 5) {
            const q = hash(u + seed, v);
            if (q > 0.46) r(q > 0.86 ? '#ffd39c' : q > 0.7 ? '#f787bb' : '#8678bd', a + u, v, 2, 2);
          }
        if (z === 2 && i % 2) {
          const neon = i % 4 === 1 ? '#ff598e' : '#72cded';
          r(ink, a - 2, y + 4, 6, 24);
          r(neon, a - 1, y + 5, 4, 22);
          for (let k = 0; k < 4; k++) r('#fff2ec', a, y + 7 + k * 5, 2, 3);
          this.light(a, y + 16, 13, 22, neon + '70');
        }
        a += b + 1;
      }
    }
    for (let i = 0; i < 9; i++) this.line('#ded7ff0c', -5 + i * 2, 0, -67 + i * 2, 115, 2);
    this.fade(-45, 82, 90, 35, '#20173900', '#171528ca');
    g.restore();
    for (const a of [-47, -24, 0, 24, 46]) {
      r('#151528', a - 1, 0, 3, 116);
      r('#584b71', a + 1, 0, 1, 116);
    }
    for (const y of [0, 57, 114]) {
      r('#141126', -49, y, 98, 4);
      r('#786087', -48, y, 96, 1);
    }
    r(ink, -55, 118, 110, 8);
    r('#514464', -54, 118, 108, 4);
    r('#a67492', -53, 118, 106, 1);
    for (let y = 0; y < 104; y++) {
      for (let j = 0; j < 4; j++) r('#947dec12', -45 + j * 23 - Math.round(0.43 * y), 126 + y, 21, 1);
    }
    g.restore();
  }

  private furnish(p: Prop) {
    const g = this.g,
      r = this.rect.bind(this);
    g.save();
    g.translate(p.x, 0);
    switch (p.kind) {
      case 'board':
        this.light(0, -129, 122, 119, '#ff904d36');
        r(ink, -64, -161, 128, 8);
        r('#835551', -60, -159, 120, 2);
        r('#ffd28e', -53, -155, 106, 2);
        r('#fff6c7', -50, -155, 100, 1);
        this.light(0, -154, 72, 24, '#ffba554f');
        r('#af6f48', -57, -152, 114, 2);
        r('#995d47', -57, -91, 114, 2);
        r('#0e0b1b88', -58, -88, 116, 4);
        // The board still has exactly three crossed photos and the unlabelled file.
        this.fade(-56, -150, 112, 59, '#ffc07836', '#37142100', '#3113295c');
        for (const [a, b] of [
          [-50, -144],
          [-24, -140],
          [2, -145],
        ]) {
          r('#31172988', a + 1, b + 16, 18, 2);
          r('#30162b66', a + 18, b + 1, 1, 15);
          r('#ffe8bb', a, b + 13, 18, 2);
          r('#ffbb89', a + 8, b - 1, 1, 1);
        }
        for (const [a, b, w, h] of [
          [-32, -115, 12, 17],
          [0, -121, 17, 19],
          [34, -119, 15, 15],
        ]) {
          r('#3d213088', a + 2, b + 2, w, h);
          r('#ceb097', a, b, w, h);
          r('#ebccab', a, b, w, 2);
          for (let j = 4; j < h - 2; j += 3) r('#946859', a + 2, b + j, w - 4 - hash(a, j) * 4, 1);
          r('#ff7385', a + 4, b - 1, 2, 2);
        }
        for (const a of [-56, 54]) for (const y of [-150, -93]) r('#f8bf81', a, y, 2, 2);
        for (const [a, b] of [
          [-46, -116],
          [-16, -112],
          [20, -114],
        ]) {
          r('#9c6446', a, b + 6, 6, 1);
          r('#8c5344', a, b + 8, 9, 1);
          r('#ff6276', a + 5, b - 1, 2, 2);
        }
        this.line('#f15a77', -41, -117, -15, -140);
        this.line('#f15a77', -41, -117, -11, -113);
        this.line('#f15a77', -11, -113, 25, -115);
        this.line('#ff7891', 25, -115, 39, -141);
        break;
      case 'desk':
        this.light(0, -37, 74, 72, '#f99b5026');
        r('#814b42', -35, -30, 70, 4);
        r('#ce8460', -35, -31, 70, 1);
        for (const a of [-27, 25]) {
          r('#855047', a, -25, 2, 25);
          r('#1a1326', a - 2, -3, 7, 3);
        }
        for (let i = 0; i < 3; i++) {
          r('#7f4d43', 11, -25 + i * 6, 13, 5);
          r('#db9969', 16, -24 + i * 6, 4, 1);
        }
        r('#100e1b', -5, -50, 26, 19);
        r('#246287', -3, -48, 22, 14);
        for (let i = 0; i < 5; i++) r('#84eeef', -1, -46 + i * 2, 3 + hash(i, 2) * 12, 1);
        r('#615770', -10, -33, 31, 2);
        this.light(7, -41, 38, 32, '#4dcfff4d');
        for (let i = 0; i < 3; i++) {
          r('#ae8477', -27 + i, -34 - i * 3, 14, 3);
          r('#f1d0a7', -27 + i, -34 - i * 3, 14, 1);
        }
        r('#463044', 40, -38, 6, 21);
        r('#90605c', 40, -39, 6, 2);
        r('#714450', 29, -23, 13, 3);
        break;
      case 'sofa':
        r(ink, -40, -38, 80, 34);
        for (let i = 0; i < 3; i++) {
          const a = -36 + i * 24;
          this.fade(a, -37, 23, 21, '#935270', '#653452', '#311c37');
          r('#bc7188', a + 2, -37, 19, 1);
          r('#351e38', a + 10, -29, 2, 2);
          this.fade(a, -16, 23, 10, '#925272', '#49223c', '#29182c');
          r('#c6818e', a + 2, -16, 18, 1);
        }
        for (const a of [-41, 32]) {
          r(ink, a, -26, 10, 21);
          r('#743c56', a + 1, -25, 8, 18);
          r('#bf6b82', a + 1, -25, 8, 2);
        }
        break;
      case 'bed':
        r('#20182c', -37, -31, 3, 30);
        r('#aa7b7e', -37, -31, 2, 27);
        this.fade(-34, -28, 25, 8, '#ddbdaf', '#897690', '#433953');
        this.fade(-15, -26, 49, 15, '#bd657a', '#7c415d', '#43263f');
        for (const a of [-11, 6, 11, 27]) this.line('#522940', a, -23, a - 3, -12, 2);
        r('#dc8990', -12, -25, 45, 1);
        r('#b45169', -13, -14, 47, 2);
        break;
      case 'lamp':
        this.light(0, -55, 67, 83, '#ff863842');
        for (let i = 0; i < 14; i++) r(i < 4 ? '#bb6560' : '#eb8a56', -8 - i * 0.35, -87 + i, 16 + i * 0.7, 1);
        r('#fff4b4', -12, -74, 24, 2);
        r('#b37756', 0, -72, 1, 70);
        this.light(0, -74, 41, 33, '#ffc3567a');
        this.light(0, -3, 55, 11, '#ff993648');
        break;
      case 'locker':
        for (const a of [-14, 1]) {
          r('#62556e', a, -70, 1, 69);
          r('#87748a', a, -70, 12, 1);
          r('#b1a1a4', a + 3, -47, 6, 3);
          r('#c28f77', a + 4, -10, 5, 1);
        }
        break;
      case 'coatRack':
        this.line('#897390', -1, -87, -12, -79, 2);
        this.line('#544360', 1, -87, 12, -79, 2);
        this.line('#282239', -7, -80, -12, -52, 4);
        this.line('#31283f', 6, -80, 10, -53, 4);
        this.line('#57435d', -5, -81, -1, -69);
        this.line('#51435a', 5, -81, -1, -69);
        break;
      case 'shelf':
        for (const y of [-94, -64, -34]) r('#84718a', -22, y, 44, 1);
        for (const [a, y] of [
          [-18, -76],
          [-2, -78],
          [-16, -48],
          [0, -46],
        ]) {
          r('#ae866c', a, y, 13, 1);
          r('#907058', a + 6, y, 2, 11);
          r('#382c39', a, y + 2, 13, 1);
          r('#c1a083', a + 6, y + 2, 2, 3);
          r('#473347', a + 6, y + 3, 2, 1);
          r('#ccbba1', a + 1, y + 5, 4, 3);
          r('#c4987780', a, y + 1, 1, 10);
        }
        break;
      case 'door':
        this.light(0, -104, 56, 96, '#ff245943');
        for (const a of [-30, 26]) {
          r('#88526b', a, -111, 3, 111);
          for (let y = -88; y < -4; y += 12) this.line('#ed965f', a, y, a + 3, y + 4, 2);
        }
        for (let y = -105; y < 0; y += 8) r('#8b657459', -24, y, 48, 1);
        r('#ffb6c4', -9, -123, 18, 2);
        this.light(0, -121, 38, 22, '#ff226889');
        r('#ff5a88', -25, -2, 50, 2);
        break;
    }
    g.restore();
  }
  private deck() {
    const r = this.rect.bind(this);
    for (const s of this.stage.solids) {
      if (s.oneWay) {
        const y = s.y - this.floor;
        r('#8a7594', s.x, y, s.w, 1);
        r('#46819b', s.x + 5, y + 5, s.w - 10, 1);
        for (let i = 10; i < s.w - 8; i += 17) r('#91e9f7', s.x + i, y + 5, 9, 1);
        this.light(s.x + s.w / 2, y + 6, 83, 12, '#29cfff46');
      }
    }
    this.fade(32, 0, 768, 96, '#41354b', '#201b30', '#0f0f20', '#080916');
    for (let x = 32; x < 800; x += 64) {
      r(ink, x, 0, 1, 13);
      r('#70607a', x + 1, 0, 62, 1);
      r('#131322', x + 3, 4, 58, 6);
      r('#514457', x + 3, 10, 58, 1);
      for (let j = 5; j < 60; j += 5) r('#332c42', x + j, 5, 2, 4);
      r('#100e1d', x, 14, 64, 65);
      r('#241d34', x + 3, 16, 59, 59);
      r('#151224', x + 7, 20, 51, 52);
      this.line('#2c223b', x + 5, 18, x + 55, 68, 3);
    }
    for (const [y, c] of [
      [26, '#473048'],
      [39, '#35263e'],
    ] as const) {
      this.fade(32, y, 768, 12, '#0c0919', c, '#171225', '#0b0a13');
      for (let x = 42; x < 800; x += 87) {
        r(ink, x, y - 2, 7, 16);
        r('#46354c', x + 1, y - 2, 4, 12);
      }
    }
    const reflections: Partial<Record<Prop['kind'], string>> = {
      window: '#9778ee',
      lamp: '#ffa860',
      desk: '#ffaf78',
      sofa: '#70ceff',
      door: '#ff3273',
    };
    for (const { x, kind } of this.stage.props!) {
      const c = reflections[kind];
      if (!c) continue;
      this.light(x, 0, 68, 16, c + '44');
      r(c + 'aa', x - 22, 0, 44, 1);
    }
    this.fade(32, 16, 768, 74, '#06061500', '#070612');
  }

  draw(g: G, time: number, prop: (ctx: G, p: Prop) => void, terrain: (ctx: G) => void) {
    if (!this.layer) {
      this.layer = document.createElement('canvas');
      this.layer.width = this.stage.width;
      this.layer.height = this.stage.height;
      const ctx = (this.g = this.layer.getContext('2d')!);
      ctx.save();
      ctx.translate(0, this.floor);
      this.wall();
      for (const p of this.stage.props!) {
        if (p.kind === 'window') this.skyline(p.x);
        else {
          ctx.save();
          ctx.translate(0, -this.floor);
          prop(ctx, p);
          ctx.restore();
          this.furnish(p);
        }
      }
      ctx.restore();
      terrain(ctx);
      ctx.save();
      ctx.translate(0, this.floor);
      this.deck();
      ctx.restore();
    }
    g.drawImage(this.layer, 0, 0);
    g.save();
    g.translate(0, this.floor);
    for (const x of this.windows) {
      g.fillStyle = '#d1cbff59';
      for (let i = 1; i <= 33; i++) {
        const a = Math.floor(hash(x, i) * 88) - 44;
        const b = Math.floor((time * (52 + 32 * hash(i, x)) + i * 63) % 111);
        if (Math.abs(a) % 24 < 2 || Math.abs(b - 56) < 5) continue;
        g.fillRect(x + a, b - 227, 1, 2 + (i % 4));
      }
    }
    g.fillStyle = Math.sin(time * 4) > 0 ? '#ffcc88' : '#452944';
    g.fillRect(this.desk + 10, -38, 4, 1);
    g.restore();
  }
}
