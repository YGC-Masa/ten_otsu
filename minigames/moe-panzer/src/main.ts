import { ForestPanzerGame } from './game';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
if (canvas) {
  const game = new ForestPanzerGame(canvas);
  void game.init();
}
