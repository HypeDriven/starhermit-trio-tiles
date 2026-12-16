import { SYMBOLS } from './layout.js';

const FORTNIGHT = 14 * 86400000;
const EPOCH = Date.UTC(2026, 0, 5);
const COAST = ['shell', 'anchor', 'gull', 'sail', 'pearl', 'coral', 'compass', 'buoy', 'starfish', 'tidepool', 'kelp', 'paddle'];
const CANOPY = ['fern', 'orchid', 'beetle', 'seed', 'fig', 'moth', 'vine', 'mushroom', 'frog', 'cacao', 'feather', 'pineapple'];
const ROTATION = ['classic', 'coast', 'rainforest'];
const SLOTS = new Map(SYMBOLS.map((symbol, i) => [symbol.id, i]));

export function symbolPackFor(date) {
  const period = Math.floor((date.getTime() - EPOCH) / FORTNIGHT);
  return ROTATION[(period % ROTATION.length + ROTATION.length) % ROTATION.length];
}

export function displaySymbol(symbol, pack) {
  const slot = SLOTS.get(symbol);
  return (pack === 'coast' ? COAST[slot] : pack === 'rainforest' ? CANOPY[slot] : null) ?? symbol;
}
