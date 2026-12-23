import { preloadSoyul } from './rendering/interlude/SoyulRenderer';
import { preloadStageArt } from './rendering/StageArt';
import './style.css';
import { Game } from './core/Game';
import { preloadCharacterParts } from './rendering/CharacterRenderer';
import { preloadPortraits } from './rendering/PortraitRenderer';
import { preloadStandings } from './rendering/StandingRenderer';
import { loadFonts } from './rendering/Fonts';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const container = document.getElementById('stage-wrap') as HTMLElement;
const game = new Game(canvas, container);
// exposed for automated browser tests / console debugging
(window as any).__game = game;
// sprite parts, portrait parts and the pixel font are bundled assets; start once they are decoded so the first frame is complete
void Promise.all([preloadCharacterParts(), preloadPortraits(), preloadStandings(), preloadStageArt(), preloadSoyul(), loadFonts()])
  .catch((e) => console.error("asset preload failed", e))
  .then(() => game.start());
