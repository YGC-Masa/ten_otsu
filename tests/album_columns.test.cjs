const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../program/v039/storyMenu.js'), 'utf8');
function album(stories) {
  let html = '';
  const panel = { querySelectorAll:()=>[], querySelector:()=>null };
  const ns = { layers:{town:panel}, showTownPanel:value=>{html=value;}, isStoryUnlocked:s=>s.id!=='locked', isStoryRead:()=>false, isStoryCleared:id=>id==='shared' };
  const window = { TENOTSU_V039:ns, TENOTSU_RECOLLECTION_STORY_INDEX:stories };
  vm.runInNewContext(source,{window});
  return {ns,html:()=>html};
}
test('shared cast is selectable under each existing person without duplicating works in one column',()=>{
  const a=album([
    {id:'shared',title:'共有作品',season:'spring',characters:['a','b'],characterNames:['実在A','実在B'],scenario:'shared.json'},
    {id:'only_a',title:'A作品',season:'spring',characters:['a'],characterNames:['実在A'],scenario:'a.json'},
    {id:'key',title:'親愛',type:'key',season:'spring',characters:['a'],characterNames:['実在A'],scenario:'key.json'}
  ]);
  a.ns.renderStoryMenu('month4');
  assert.match(a.html(),/data-album-character="id:a"/);
  assert.match(a.html(),/data-album-character="id:b"/);
  assert.equal((a.html().match(/data-story-id="shared"/g)||[]).length,1);
  assert.match(a.html(),/data-story-id="only_a"/);
  assert.doesNotMatch(a.html(),/data-story-id="key"/);
  a.ns.albumCharacter='id:b';a.ns.renderStoryMenu('month4');
  assert.match(a.html(),/作品 · 実在B/);assert.match(a.html(),/読了/);
  assert.doesNotMatch(a.html(),/data-story-id="only_a"/);
});
test('unassigned metadata, empty categories and locked playback remain explicit without inventing a cast',()=>{
  const a=album([{id:'locked',title:'未解放',category:'event',scenario:'locked.json'},{id:'intro_x',title:'自己紹介',category:'intro',scenario:'intro.json'}]);
  a.ns.renderStoryMenu('other');assert.match(a.html(),/人物情報なし/);
  assert.match(a.html(),/data-story-id="locked" disabled/);assert.doesNotMatch(a.html(),/data-story-id="intro_x"/);
  a.ns.renderStoryMenu('month12');assert.match(a.html(),/12月・冬に表示できる回想ストーリーはまだありません/);
  assert.equal((a.html().match(/data-story-menu-tab=/g)||[]).length,14);
});
test('calendar groups shared seasonal shorts but keeps holidays in their own month',()=>{
 const a=album(['christmas','year_end','new_year','valentine',''].map(memorial=>({
   id:memorial || 'winter',memorial,season:'winter',albumTab:'event',scenario:'x.json'
 })));
 const ids=m=>Array.from(a.ns.getStoriesForTab('month'+m),s=>s.id);
 assert.deepEqual(ids(12),['christmas','year_end','winter']);
 assert.deepEqual(ids(1),['new_year','winter']);
 assert.deepEqual(ids(2),['valentine','winter']);
 for(let m=3;m<=11;m++) assert.deepEqual(ids(m),[]);
 a.ns.renderStoryMenu('all');
 assert.ok(a.html().indexOf('data-album-character')<a.html().indexOf('data-story-menu-tab'));
 for(const [i,label] of Array.from('冬冬春春春夏夏夏秋秋秋冬').entries()) assert.ok(a.html().includes((i+1)+'月・'+label));
});
test('expression previews belong to members even in full replay, other tests stay in the album',()=>{
 const a=album(['yozora_expression_25_test','yozora_cocoa_confession_test'].map(id=>({id,category:'test',characters:['ai'],scenario:id+'.json'})));
 a.ns.replayAll=true;
 assert.deepEqual(Array.from(a.ns.memberExpressionTests(),s=>s.id),['yozora_expression_25_test']);
 a.ns.renderStoryMenu('all');
 assert.doesNotMatch(a.html(),/expression_25_test|表情確認/);
 assert.match(a.html(),/yozora_cocoa_confession_test/);
});
