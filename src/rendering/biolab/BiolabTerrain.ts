import data from '../../../assets/characters/stage04/biolab_rooms.json';
import type { Look, TerrainKit } from '../cheonhang/HarborTerrain';
import { biolabBounds, drawBiolabStatic } from './BiolabScenery';

const steel = (mat: string, o: Partial<Look> = {}): Look => ({ mat, top: ['#dcebe1', '#8fae9f', '#33463f'], side: ['#7f9c90', '#22302d'], under: ['#6d8a7e', '#1b2725'], ...o });
const LOOKS: Record<string, Look> = {
  concrete: steel('concrete', { top: ['#c6d6cd', '#7c938a', '#2e3c39'], side: ['#6d8078', '#202a28'], joint: 64 }),
  lab: steel('lab', { joint: 64 }), cell: steel('cell', { joint: 32 }), clinic: steel('clinic', { top: ['#f0faf4', '#a6c4b6', '#3b5048'], joint: 32 }),
  flesh: steel('flesh', { top: ['#f0a894', '#b04a48', '#4a161e'], side: ['#a8443f', '#3a1018'], under: ['#96383a', '#2c0c14'] }),
  vat: steel('vat', { top: ['#d8f0d4', '#7fae86', '#2a4632'], joint: 32 }), nerve: steel('nerve', { joint: 32 }),
  vault: steel('vault', { top: ['#e2ece8', '#9ab0ab', '#39474a'], side: ['#8a9f9a', '#27322f'], joint: 128 }), data: steel('data', { joint: 64 }),
  catwalk: steel('catwalk'),
};

export const BIOLAB_KIT: TerrainKit = {
  rooms: data.rooms, materials: data.materials, mat: data.mat, looks: LOOKS, closed: new Set(['shaft', 'duct', 'cellIn', 'store', 'test', 'final']),
  walk: ['#dcebe1', '#7f9c90', '#22302d', '#5d786d', '#4b635b'], caps: ['#060a0a', '#33463f', '#a6beaf', '#1b2725', '#7f9c90', '#263431'], props: drawBiolabStatic, bounds: biolabBounds,
};
