import './style.css';
import { Game } from './core/Game';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const container = document.getElementById('stage-wrap') as HTMLElement;
const game = new Game(canvas, container);
game.start();
// exposed for automated browser tests / console debugging
(window as any).__game = game;
