const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const dir = path.join(root, 'scenario/v039/events/shortmovie');

test('pinned shortmovie backgrounds resolve to matching local previews on network failure', async () => {
  class Image {
    set src(url) {
      if (url.startsWith('https:')) this.onerror();
      else if (fs.existsSync(path.join(root, url))) this.onload();
      else this.onerror();
    }
  }
  const window = {};
  vm.runInNewContext(fs.readFileSync(path.join(root, 'program/v039/storyBgPreloadTransition.js'), 'utf8'),
    { window, Image, setTimeout, clearTimeout });
  const sources = new Set();
  for (const file of fs.readdirSync(dir).filter(name => name.endsWith('.json'))) {
    for (const step of JSON.parse(fs.readFileSync(path.join(dir, file))).steps) {
      if (step.bg?.startsWith('https://raw.githubusercontent.com/YGC-Masa/hidamari-miniplay/')) sources.add(step.bg);
    }
  }
  assert(sources.size > 0);
  for (const src of sources) {
    const result = await window.TENOTSU_V039.prepareStoryBackgroundTransition(src);
    assert.equal(result.displaySrc, 'images/assets/cg/fallback/' + src.split('/assets/shortmovie/')[1]);
  }
});
