import type { GameWorld } from '../core/GameWorld';
import { drawAttrObjects } from './AttrObjectRenderer';
import { cyclePhase, emitterBeam } from '../gimmicks/GimmickData';

/**
 * Draws the environment gimmicks (STAGE 01 명세 12–16, 17): industrial pixel art, read-only.
 * Fairness rule: every telegraph is drawn on exactly the rect that will hurt (crusher shadow = head
 * width, emitter outline = beam rect, floor strip = strip), and every warning starts before damage.
 */
export class GimmickRenderer {
  t = 0;
  /** Belts, platforms, presses, emitters and pits are the stage renderer's own (STAGE 03). */
  private readonly plain: boolean;
  constructor(private w: GameWorld) { this.plain = w.stage.id !== 'foundry' && w.stage.id !== 'biolab'; }

  private F(g: CanvasRenderingContext2D, c: string, x: number, y: number, w: number, h: number): void {
    g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  private visible(x: number, y: number, w: number, h: number): boolean {
    const c = this.w.camera;
    return x + w > c.x - 40 && x < c.x + c.viewW + 40 && y + h > c.y - 40 && y < c.y + c.viewH + 40;
  }

  draw(g: CanvasRenderingContext2D, now: number): void {
    this.t = now;
    const gs = this.w.gimmicks, time = gs.time;
    const F = (c: string, x: number, y: number, w: number, h: number) => this.F(g, c, x, y, w, h);
    const blink = (hz: number) => Math.floor(this.t * hz) % 2 === 0;

    drawAttrObjects(g, this.w, now);
    // ---- conveyors: moving chevrons show direction and speed
    for (const c of this.plain ? gs.conveyors : []) {
      if (!this.visible(c.x, c.y - 10, c.w, 20)) continue;
      F('#1a1f28', c.x, c.y - 4, c.w, 6); F('#3a4250', c.x, c.y - 4, c.w, 1);
      const dir = Math.sign(c.speed), off = ((time * c.speed) % 16 + 16) % 16;
      for (let x = c.x - 16 + off; x < c.x + c.w; x += 16) {
        if (x < c.x || x + 8 > c.x + c.w) continue;
        // chevron pointing the way it moves
        for (let k = 0; k < 3; k++) F('#c8a020', x + (dir > 0 ? k : 4 - k), c.y - 3 + k, 2, 1);
        for (let k = 0; k < 2; k++) F('#c8a020', x + (dir > 0 ? 1 - k : 3 + k), c.y + k, 2, 1);
      }
      F('#0e1626',c.x,c.y+2,c.w,12);
      for (let j=6; j<c.w-4; j+=12) {
        const x=c.x+j, a=time*c.speed/5;
        F('#414c67',x-4,c.y+4,9,7); F('#687792',x-3,c.y+3,7,2);
        F('#1c2639',x-2,c.y+5,5,5);
        F('#98a1ad',x+Math.cos(a)*3,c.y+7+Math.sin(a)*3,2,2);
      }
      F('#596176',c.x,c.y+13,c.w,1);
      // end rollers
      F('#4a5668', c.x - 3, c.y - 5, 6, 8); F('#4a5668', c.x + c.w - 3, c.y - 5, 6, 8);
    }

    // ---- moving platforms: the rail (whole path) is always visible, then the platform
    for (const pl of this.plain ? gs.platforms : []) {
      const s = pl.spec, path = s.path;
      g.strokeStyle = 'rgba(200,160,32,0.45)'; g.lineWidth = 1; g.setLineDash([3, 3]);
      g.beginPath(); g.moveTo(path[0].x, path[0].y + 3);
      for (let i = 1; i < path.length; i++) g.lineTo(path[i].x, path[i].y + 3);
      g.stroke(); g.setLineDash([]);
      for (const pt of path) F('#c8a020', pt.x - 2, pt.y + 1, 4, 4);
      const b = pl.solid;
      if (!this.visible(b.x, b.y, b.w, 20)) continue;
      F('#2a3240', b.x, b.y, b.w, 8); F('#e6ecf2', b.x, b.y, b.w, 1);
      for (let x = b.x; x < b.x + b.w; x += 8) F(Math.floor((x - b.x) / 8) % 2 ? '#c8a020' : '#1b1b16', x, b.y + 2, 8, 2);
      F('#111925',b.x+1,b.y+5,b.w-2,6);
      F('#536985',b.x+3,b.y+6,b.w-6,2);
      for (const x of [b.x,b.x+b.w-8]) {
        F('#2e394e',x,b.y,8,13); F('#e0faff',x,b.y,8,2); F('#98b0bf',x+2,b.y+5,4,3);
      }
      F('#1b2230', b.x + b.w / 2 - 6, b.y + 8, 12, 6);
      const sx=Math.sign(pl.dx), sy=Math.sign(pl.dy);
      if (sx || sy) for (let j=-3;j<=3;j++) {
        const k=4-Math.abs(j);
        for (const offset of [-17,17]) F('#96ffff',b.x+b.w/2+offset+sx*k+sy*j,b.y+7+sy*k+sx*j,2,2);
      }
      F(pl.wait > 0 ? '#3ad070' : '#c8a020', b.x + b.w / 2 - 1, b.y + 10, 2, 2);
    }

    // ---- crushers: piston, warning lamp, head; warn = red shadow on the floor of exactly the head width
    for (const c of this.plain ? gs.crushers : []) {
      const s = c.spec, h = c.head;
      if (!this.visible(s.x, s.top - s.h - 120, s.w, s.bottom - s.top + s.h + 140)) continue;
      const anchor = s.columnTop ?? s.top - s.h - 80; // the press beam (stage)
      if (s.columnTop !== undefined) {
        // solid column (collision = column + head): ram housing the width of the head
        F('#1b2230', h.x, anchor, h.w, h.y - anchor); F('#3a4250', h.x + 2, anchor, h.w - 4, h.y - anchor);
        F('#5a6472', h.x + 2, anchor, 2, h.y - anchor); F('#232b38', h.x + h.w - 6, anchor, 4, h.y - anchor);
        for (let y = anchor + 10; y < h.y - 4; y += 18) F('#2a3240', h.x + 4, y, h.w - 8, 2);
      } else { F('#3a4250', h.x + h.w / 2 - 5, anchor, 10, h.y - anchor); F('#5a6472', h.x + h.w / 2 - 5, anchor, 2, h.y - anchor); }
      for (const xx of [h.x+6,h.x+h.w-14]) {
        F('#151826',xx,anchor,9,h.y-anchor);
        F('#88919c',xx+1,anchor,6,h.y-anchor);
        F('#cad2ce',xx+2,anchor,2,h.y-anchor);
        F('#1c2b3c',xx-2,h.y-10,13,10);
        F('#748391',xx-2,h.y-9,13,2);
      }
      if (c.phase === 'warn') {
        const a = 0.25 + 0.25 * (blink(10) ? 1 : 0);
        F(`rgba(255,40,60,${a})`, h.x, s.bottom - 3, h.w, 3);
        g.fillStyle = `rgba(255,40,60,${a * 0.35})`; g.fillRect(h.x, h.y + h.h, h.w, s.bottom - h.y - h.h);
      }
      F('#2a3240', h.x, h.y, h.w, h.h); F('#4a5668', h.x, h.y, h.w, 2);
      for (let x = h.x; x < h.x + h.w; x += 8) F(Math.floor((x - h.x) / 8) % 2 ? '#c8a020' : '#1b1b16', x, h.y + h.h - 6, 8, 6);
      F('#151b2c',h.x+4,h.y+4,h.w-8,h.h-15);
      F('#596678',h.x+6,h.y+5,h.w-12,h.h-19);
      F('#374357',h.x+7,h.y+8,h.w-14,h.h-24);
      F('#101627',h.x+9,h.y+13,h.w-18,h.h-30);
      const warning = c.phase==='warn' || c.phase==='down';
      for (let k=0;k<3;k++) for(let j=-7;j<=7;j++) {
        const lit = warning && Math.floor(time*9)%3===k;
        F(lit?'#ffedb0':warning?'#ef4535':'#536483',h.x+h.w/2+j,h.y+21+k*8-Math.abs(j)*.56,1,3);
      }
      for (const x of [h.x+2,h.x+h.w-5]) {
        F('#9eabb5',x,h.y+4,3,h.h-12);
        F('#343846',x,h.y+9,3,4); F('#343846',x,h.y+h.h-16,3,4);
        if(warning) F('#ff4037',x,h.y+15,3,h.h-33);
      }
      if(warning) for(const x of [h.x,h.x+h.w-2]) F('#ff4639',x,s.bottom-10,2,10);
      const lamp = c.phase === 'warn' ? (blink(10) ? '#ff3a46' : '#5a1820') : c.phase === 'down' || c.phase === 'hold' ? '#ff3a46' : '#3ad070';
      F(lamp, h.x + h.w / 2 - 3, h.y + 6, 6, 4);
      if (c.phase==='hold' && c.k<.74) {
        for (let i=0;i<12;i++) {
          const side=i%2 ? 1 : -1;
          F(i%3?'#96909e9c':'#fdd29d',h.x+h.w/2+side*(h.w/2+c.k*(12+i*3)),s.bottom-3-Math.sin(c.k*4)*(i+1),5,2);
        }
      }
    }

    // ---- electric floors: off (dark plates), warn (amber blink + small sparks), on (arcs)
    for (const f of gs.floors) {
      if (!this.visible(f.x, f.y - 30, f.w, 40)) continue;
      const ph = cyclePhase(f.cycle, time);
      const hot=ph.phase==='on', warn=ph.phase==='warn';
      const light=hot?'#c5fbff':warn?'#ffb32e':'#525872';
      F('#101828', f.x, f.y-3, f.w, 13);
      for(let x=f.x+3;x<f.x+12*Math.floor(f.w/12);x+=12){
        F('#353e54',x,f.y,8,8); F(light,x+1,f.y+2,6,3);
      }
      for(const x of [f.x,f.x+f.w-3]) F(light,x,f.y-6,3,15);
      for (let x = f.x + 2; x < f.x + f.w - 2; x += 12) F('#2f3a48', x, f.y - 3, 8, 1);
      F('#c8a020', f.x, f.y - 3, 2, 3); F('#c8a020', f.x + f.w - 2, f.y - 3, 2, 3);
      if (ph.phase === 'warn') {
        F(blink(8) ? 'rgba(255,200,60,0.85)' : 'rgba(255,200,60,0.3)', f.x, f.y - 3, f.w, 2);
        for (let i = 0; i < 4; i++) {
          const sx = f.x + ((i * 37 + Math.floor(this.t * 20) * 13) % f.w);
          F('#fff0a0', sx, f.y - 5 - (i % 2) * 2, 1, 2);
        }
      } else if (ph.phase === 'on') {
        F('rgba(200,240,255,0.9)', f.x, f.y - 3, f.w, 2);
        this.arcs(g, f.x, f.y - 2, f.w, 14, 9);
        g.fillStyle = 'rgba(160,220,255,0.12)'; g.fillRect(f.x, f.y - 16, f.w, 14);
      }
    }

    // ---- emitters: device, warn = dotted outline of the exact beam + glow, on = full beam
    for (const e of this.plain ? gs.emitters : []) {
      const b = emitterBeam(e);
      if (!this.visible(b.x, b.y, b.w, b.h)) continue;
      const ph = cyclePhase(e.cycle, time);
      const vertical = e.dir === 'down' || e.dir === 'up';
      // device
      if (vertical) { F('#2a3240', e.x - 12, e.y - (e.dir === 'down' ? 8 : -2), 24, 8); F('#4a5668', e.x - 12, e.y - (e.dir === 'down' ? 8 : -2), 24, 1); }
      else { F('#2a3240', e.x - (e.dir === 'left' ? 0 : 8), e.y - 12, 8, 24); F('#4a5668', e.x - (e.dir === 'left' ? 0 : 8), e.y - 12, 1, 24); }
      const lamp = ph.phase === 'on' ? '#e6f6ff' : ph.phase === 'warn' ? (blink(10) ? '#ffe070' : '#5a4a18') : '#1d3a3c';
      if (vertical) F(lamp, e.x - 4, e.y + (e.dir === 'down' ? -4 : 0), 8, 3); else F(lamp, e.x + (e.dir === 'left' ? 1 : -4), e.y - 4, 3, 8);
      if (ph.phase === 'warn') {
        F('#ffb13423',b.x,b.y,b.w,b.h);
        if (vertical) F('#ffcb47',b.x,b.y+b.h-4,b.w,4);
        else F('#ffcb47',b.x,b.y,3,b.h);
        g.strokeStyle = blink(8) ? 'rgba(255,220,90,0.8)' : 'rgba(255,220,90,0.35)';
        g.setLineDash([4, 4]); g.lineWidth = 1;
        g.strokeRect(Math.round(b.x) + 0.5, Math.round(b.y) + 0.5, Math.round(b.w) - 1, Math.round(b.h) - 1);
        g.setLineDash([]);
      } else if (ph.phase === 'on') {
        g.fillStyle = 'rgba(150,220,255,0.22)'; g.fillRect(b.x, b.y, b.w, b.h);
        g.save();
        g.beginPath(); g.rect(b.x,b.y,b.w,b.h); g.clip();
        if (vertical) {
          F('#68d6ff',b.x,b.y,1,b.h); F('#68d6ff',b.x+b.w-1,b.y,1,b.h);
        } else {
          F('#68d6ff',b.x,b.y,b.w,1); F('#68d6ff',b.x,b.y+b.h-1,b.w,1);
        }
        if (vertical) this.vArcs(g, b.x, b.y, b.w, b.h); else this.arcs(g, b.x, b.y + b.h / 2, b.w, b.h / 2, 3);
        g.restore();
        g.fillStyle = 'rgba(230,250,255,0.7)';
        if (vertical) g.fillRect(Math.round(b.x + b.w / 2 - 1), b.y, 2, b.h); else g.fillRect(b.x, Math.round(b.y + b.h / 2 - 1), b.w, 2);
      }
    }

    // ---- lethal pit: a faint red haze at the bottom (the warning signs are props)
    for (const h of this.plain ? gs.hazards : []) {
      if (!h.lethal || !this.visible(h.rect.x, h.rect.y, h.rect.w, h.rect.h)) continue;
      const grad = g.createLinearGradient(0, h.rect.y, 0, h.rect.y + h.rect.h);
      grad.addColorStop(0, 'rgba(255,30,50,0)'); grad.addColorStop(1, 'rgba(255,30,50,0.25)');
      g.fillStyle = grad; g.fillRect(h.rect.x, h.rect.y, h.rect.w, h.rect.h);
    }

    // ---- doors: a heavy slab sliding up into the wall; red lamp while locked by a combat zone
    for (const d of gs.doors.values()) {
      if (d.spec.look) continue; // drawn by its stage's renderer
      const r = d.spec.rect;
      if (!this.visible(r.x - 8, r.y - 8, r.w + 16, r.h + 16)) continue;
      F('#0c1018', r.x - 4, r.y - 4, r.w + 8, 4); F('#0c1018', r.x - 4, r.y + r.h, r.w + 8, 2);
      const shown = Math.round(r.h * (1 - d.k));
      if (shown > 0) {
        F('#2a3240', r.x, r.y, r.w, shown); F('#4a5668', r.x, r.y, 1, shown);
        for (let y = r.y + 10; y < r.y + shown - 4; y += 24) F('#1b2230', r.x + 2, y, r.w - 4, 2);
        for (let y = r.y + shown - 10; y < r.y + shown; y += 4) F(Math.floor((y - r.y) / 4) % 2 ? '#c8a020' : '#1b1b16', r.x, y, r.w, 4);
      }
      const locked = [...gs.zones].some((z) => z.state === 'locked' && z.spec.doors.includes(d.spec.id));
      F(locked ? (blink(4) ? '#ff3a46' : '#5a1820') : d.open ? '#3ad070' : '#c8a020', r.x + r.w / 2 - 3, r.y - 10, 6, 4);
    }

    // ---- guard insertion passage (combat zones): a ceiling crawl duct hung from the real ceiling, the
    // hatches set into its underside (drawn behind the actors, no collision)
    for (const z of gs.zones) {
      if (!z.hatches.length) continue;
      const x0 = Math.min(...z.hatches.map((h) => h.x - h.w / 2)) - 24, x1 = Math.max(...z.hatches.map((h) => h.x + h.w / 2)) + 24;
      const bot = Math.min(...z.hatches.map((h) => h.y - 14)), top = bot - 22, ceil = Math.min(...z.hatches.map((h) => h.ceilY));
      if (!this.visible(x0, ceil, x1 - x0, bot - ceil + 4)) continue;
      for (let x = x0 + 12; x < x1 - 8; x += 72) { F('#141a24', x, ceil, 6, top - ceil); F('#232b38', x + 1, ceil, 1, top - ceil); }
      F('#0c1018', x0 - 1, top - 1, x1 - x0 + 2, bot - top + 2);
      F('#1e2531', x0, top, x1 - x0, bot - top); F('#4a5668', x0, top, x1 - x0, 1); F('#3a4250', x0, bot - 2, x1 - x0, 2);
      for (let x = x0 + 4; x < x1 - 4; x += 8) F('#141a24', x, top + 4, 3, bot - top - 8); // grating
      F('#0c1018', x0, top, 3, bot - top); F('#0c1018', x1 - 3, top, 3, bot - top);
      const live = z.state === 'locked';
      for (let x = x0 + 30; x < x1 - 20; x += 96) F(live ? (blink(4) ? '#ff3a46' : '#5a1820') : '#3a1820', x, top + 3, 4, 3);
    }
    // ---- ceiling hatches: a housing under the passage whose two leaves swing open
    for (const z of gs.zones) for (const h of z.hatches) {
      if (!this.visible(h.x - h.w / 2, h.ceilY, h.w, h.y - h.ceilY + 4)) continue;
      const x0 = h.x - h.w / 2, hy = h.y - 14;
      F('#0c1018', x0 - 1, hy - 1, h.w + 2, 16); F('#2a3240', x0, hy, h.w, 12); F('#4a5668', x0, hy, h.w, 1);
      for (let x = x0; x < x0 + h.w; x += 6) F(Math.floor((x - x0) / 6) % 2 ? '#c8a020' : '#1b1b16', x, hy + 9, Math.min(6, x0 + h.w - x), 3);
      const half = h.w / 2, k = h.k;
      F('#090e1a',x0+2,hy+1,h.w-4,14);
      for (const side of [-1,1]) {
        const pivot=h.x+side*half;
        F('#121827',pivot-6,hy-5,12,21);
        F('#414e64',pivot-5,hy-4,10,17);
        F('#8092a3',pivot-4,hy-3,8,2);
        F(h.open?'#f96939':'#283348',pivot-2,hy,4,7);
        g.save();
        g.translate(pivot,h.y-2); g.scale(-side,1); g.rotate(k*1.48);
        F('#0c1424',0,-6,half,9); F('#69788c',1,-5,half-2,6);
        F('#273249',1,-4,half-2,4);
        for (let i=3;i<half-2;i+=6) F('#e4ac47',i,-4,3,4);
        F('#abb3ba',0,1,half-1,1);
        g.restore();
        F('#232c44',pivot-4,h.y-6,9,9); F('#9cacb8',pivot-2,h.y-4,5,5);
        F('#1d2134',pivot-1,h.y-3,3,3);
      }
      F(h.open ? (blink(8) ? '#ff3a46' : '#5a1820') : '#3a1820', h.x - 2, hy + 3, 4, 4);
    }
    // ---- landing markers: a red band on the floor exactly where the enemy will land, arrows pointing down
    for (const d of gs.markers()) {
      const mx = d.landX - d.markerW / 2, my = d.landY;
      if (!this.visible(mx, my - 40, d.markerW, 44)) continue;
      const a = blink(10) ? 0.85 : 0.55;
      g.fillStyle = `rgba(255,58,70,${a})`; g.fillRect(Math.round(mx), my - 3, Math.round(d.markerW), 3);
      g.fillStyle = 'rgba(255,58,70,0.14)'; g.fillRect(Math.round(mx), d.hatch.y, Math.round(d.markerW), my - d.hatch.y);
      F('#ff3a46', mx, my - 6, 2, 3); F('#ff3a46', mx + d.markerW - 2, my - 6, 2, 3);
      for (const x of [mx,mx+d.markerW-2]) {
        F('#ff9c58',x,my-12,2,11);
        for (let yy=d.hatch.y+5;yy<my-16;yy+=12) F('#ff755893',x,yy,1,6);
      }
      for (let j=-8;j<=8;j++) F('#ffb361',d.landX+j,my-29-Math.abs(j)+Math.floor(gs.time*18)%7,1,3);
      const ay = my - 22 + (Math.floor(this.t * 6) % 3) * 3;
      for (let k = 0; k < 4; k++) F('#ff3a46', d.landX - 4 + k, ay + k, 8 - 2 * k, 1);
    }

    // ---- checkpoints: a beacon pillar; touched = teal light ring; locked = dark
    for (const cp of gs.checkpoints) {
      if (!this.visible(cp.x - 20, cp.y - 80, 40, 80)) continue;
      const locked = gs.lockedCheckpoints.has(cp.id);
      const on = gs.activated.has(cp.id), cur = gs.current === cp.id;
      F('#1c222c', cp.x - 6, cp.y - 46, 12, 46); F('#2a3240', cp.x - 5, cp.y - 45, 10, 44); F('#1b2a4a', cp.x - 8, cp.y - 4, 16, 4);
      const col = locked ? '#1d2a30' : cur ? '#9fe8e2' : on ? '#4fd6d0' : '#2a6f73';
      F(col, cp.x - 3, cp.y - 42, 6, 26);
      if (!locked && (cur || !on)) {
        const a = cur ? 0.18 + 0.08 * Math.sin(this.t * 4) : 0.08;
        g.fillStyle = `rgba(79,214,208,${a})`; g.fillRect(cp.x - 14, cp.y - 60, 28, 60);
      }
      F('#e6ecf2', cp.x - 3, cp.y - 50, 6, 3);
    }

    // ---- recovery pickups: a floating teal capsule with a cross
    for (const pk of gs.pickups) {
      if (pk.taken || !this.visible(pk.x - 10, pk.y - 30, 20, 30)) continue;
      const by = Math.round(Math.sin(this.t * 3 + pk.x) * 2);
      F('#0c1018', pk.x - 7, pk.y - 20 + by, 14, 12); F('#e6ecf2', pk.x - 6, pk.y - 19 + by, 12, 10);
      F('#2fb8b0', pk.x - 1, pk.y - 18 + by, 2, 8); F('#2fb8b0', pk.x - 4, pk.y - 15 + by, 8, 2);
      g.fillStyle = 'rgba(79,214,208,0.15)'; g.fillRect(pk.x - 10, pk.y - 24 + by, 20, 18);
    }
  }

  /** Horizontal jagged arcs (electric floor / horizontal beam). */
  private arcs(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, n: number): void {
    g.strokeStyle = 'rgba(220,245,255,0.9)'; g.lineWidth = 1;
    const seed = Math.floor(this.t * 24);
    for (let k = 0; k < n; k++) {
      g.beginPath();
      const x0 = x + 5 + ((k * 53 + seed * 17) % Math.max(1, w-10));
      g.moveTo(x0, y);
      for (let i = 1; i <= 4; i++) {
        const r = Math.sin((seed + k * 7 + i) * 12.9898) * 43758.5453;
        const fr = r - Math.floor(r);
        g.lineTo(x0 + (fr - 0.5) * 10, y - (h * i) / 4);
      }
      g.stroke();
    }
  }

  /** Vertical lightning inside a vertical beam rect. */
  private vArcs(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
    g.strokeStyle = 'rgba(230,250,255,0.95)'; g.lineWidth = 1;
    const seed = Math.floor(this.t * 24);
    for (let k = 0; k < 2; k++) {
      g.beginPath();
      g.moveTo(x + w / 2, y);
      const steps = Math.max(2, Math.floor(h / 14));
      for (let i = 1; i <= steps; i++) {
        const r = Math.sin((seed + k * 31 + i) * 78.233) * 43758.5453;
        const fr = r - Math.floor(r);
        g.lineTo(x + w / 2 + (fr - 0.5) * (w - 2), y + (h * i) / steps);
      }
      g.stroke();
    }
  }
}

