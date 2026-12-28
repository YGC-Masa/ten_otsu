import { StudySfx } from './audio';
import { BookshelfGame } from './game';

async function bootstrap(): Promise<void> {
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Ignore font load failures; system fallbacks remain active.
    }
  }

  const sfx = new StudySfx();
  const game = new BookshelfGame(sfx);
  await game.init();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    void bootstrap();
  });
} else {
  void bootstrap();
}
