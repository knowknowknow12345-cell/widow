import './style.css';
import { Game } from './core/Game';
import { preloadCharacterParts } from './rendering/CharacterRenderer';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const container = document.getElementById('stage-wrap') as HTMLElement;
const game = new Game(canvas, container);
// exposed for automated browser tests / console debugging
(window as any).__game = game;
// sprite parts are bundled assets; start once they are decoded so the first frame is complete
void preloadCharacterParts().then(() => game.start());
