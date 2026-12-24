import { VIEW_H, VIEW_W } from '../camera/Camera';
import { FONT, FONT_BOLD } from './Fonts';

export interface MenuItem { id: string; label: string; enabled: boolean; note?: string; /** section list: heading */ group?: string }

/** Main menu and the next-stage placeholder screen (drawn on the game canvas, keyboard only). */
export class MenuRenderer {
  private t = 0;

  tick(): void { this.t += 1 / 60; }

  draw(g: CanvasRenderingContext2D, items: MenuItem[], index: number): void {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = false;
    g.fillStyle = '#07060c'; g.fillRect(0, 0, VIEW_W, VIEW_H);
    // pink thread across the screen
    g.fillStyle = '#ff4fa8';
    for (let x = 0; x < VIEW_W; x++) g.fillRect(x, 118 + Math.round(Math.sin(x * 0.03 + this.t * 1.4) * 3), 1, 1);
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillStyle = '#f3e6cf';
    g.font = 'bold 40px Galmuri11Bold, Galmuri11, monospace';
    g.fillText('WIDOW', VIEW_W / 2, 104);
    g.font = FONT; g.fillStyle = '#ffb3dc';
    g.fillText('Forgotten Thread', VIEW_W / 2, 140);
    items.forEach((it, i) => {
      const y = 196 + i * 26, sel = i === index;
      g.font = sel ? FONT_BOLD : FONT;
      g.fillStyle = !it.enabled ? '#4a4458' : sel ? '#ffffff' : '#b8aec8';
      g.fillText(it.label, VIEW_W / 2, y);
      if (it.note) { g.font = '8px monospace'; g.fillStyle = it.enabled ? '#7a6e8e' : '#3e3a4a'; g.fillText(it.note, VIEW_W / 2, y + 10); }
      if (sel) {
        g.fillStyle = '#ff4fa8';
        const w = 70 + (Math.floor(this.t * 3) % 2);
        g.fillRect(VIEW_W / 2 - w - 4, y - 7, 4, 4); g.fillRect(VIEW_W / 2 + w, y - 7, 4, 4);
      }
    });
    g.font = '8px monospace'; g.fillStyle = '#6a6078';
    g.fillText('↑↓ 선택   Z / Enter 결정', VIEW_W / 2, VIEW_H - 14);
  }

  /** Section list (구간 선택): heading | section | note, one row each. The list scrolls with the selection. */
  drawSections(g: CanvasRenderingContext2D, items: MenuItem[], index: number): void {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = false;
    g.fillStyle = '#07060c'; g.fillRect(0, 0, VIEW_W, VIEW_H);
    g.textBaseline = 'alphabetic'; g.textAlign = 'center';
    g.font = FONT_BOLD; g.fillStyle = '#f3e6cf';
    g.fillText('구간 선택', VIEW_W / 2, 32);
    g.fillStyle = '#ff4fa8';
    for (let x = 90; x < VIEW_W - 90; x++) g.fillRect(x, 42 + Math.round(Math.sin(x * 0.03 + this.t * 1.4) * 2), 1, 1);
    g.textAlign = 'left';
    const row = 21, y0 = 72, rows = 12, top = Math.max(0, Math.min(items.length - rows, index - rows / 2));
    items.slice(top, top + rows).forEach((it, n) => {
      const i = top + n, y = y0 + n * row, sel = i === index;
      const first = it.group !== items[i - 1]?.group;
      if (first && n) { g.fillStyle = '#241f30'; g.fillRect(90, y - 15, VIEW_W - 180, 1); }
      if (sel) { g.fillStyle = 'rgba(255,79,168,0.16)'; g.fillRect(196, y - 13, VIEW_W - 286, 18); g.fillStyle = '#ff4fa8'; g.fillRect(196, y - 13, 3, 18); }
      if ((first || !n) && it.group) { g.font = FONT; g.fillStyle = first ? '#ff8cc6' : '#8a4a72'; g.fillText(it.group, 96, y); }
      g.font = sel ? FONT_BOLD : FONT;
      g.fillStyle = sel ? '#ffffff' : '#b8aec8';
      g.fillText(it.label, 208, y);
      if (it.note) { g.font = FONT; g.fillStyle = sel ? '#c9b8d8' : '#6a6078'; g.fillText(it.note, 356, y); }
    });
    // more above / below
    const bob = Math.floor(this.t * 2.5) % 2;
    g.fillStyle = '#ff4fa8';
    for (let i = 0; i < 4; i++) {
      if (top > 0) g.fillRect(VIEW_W / 2 - i, 51 + i - bob, i * 2 + 1, 1);
      if (top + rows < items.length) g.fillRect(VIEW_W / 2 - i, y0 + rows * row - 9 - i + bob, i * 2 + 1, 1);
    }
    g.textAlign = 'center'; g.font = FONT; g.fillStyle = '#7a6e8e';
    g.fillText('↑↓ 선택   Z 시작   ESC 뒤로', VIEW_W / 2, VIEW_H - 12);
  }

  drawTransition(g: CanvasRenderingContext2D, stage: string): void {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#000'; g.fillRect(0, 0, VIEW_W, VIEW_H);
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.font = FONT_BOLD; g.fillStyle = '#f3e6cf';
    // STAGE 02 is only a placeholder: no name, no organisation, no hint of what comes next
    g.fillText(stage === 'raid4' ? '네 번째 습격' : stage === 'stage02' ? 'STAGE 02' : stage, VIEW_W / 2, 160);
    g.font = FONT; g.fillStyle = '#9a8eae';
    g.fillText('다음 스테이지는 아직 준비 중입니다.', VIEW_W / 2, 186);
    g.fillText('진행 상황은 저장되었습니다.', VIEW_W / 2, 204);
    g.fillStyle = Math.floor(this.t * 2) % 2 ? '#ff8cc6' : '#ff4fa8';
    g.font = '8px monospace';
    g.fillText('Z / Enter: 메뉴로', VIEW_W / 2, 250);
  }
}
