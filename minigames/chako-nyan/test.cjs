const assert=require('node:assert/strict'),fs=require('fs')
const document={querySelector:()=>({style:{},getContext:()=>new Proxy({},{get:()=>()=>{}})})},window={},Path2D=class{},Image=class{},localStorage={getItem(){},setItem(){}},requestAnimationFrame=()=>{}
eval(fs.readFileSync(__dirname+'/index.html','utf8').split('<script>')[1].split('</script>')[0]+`
begin();update(1);assert.equal(mode,'count');assert.equal(elapsed,0)
set('game');set('pause');update(3);assert.equal(elapsed,0)
set('game');cats=[{x:50,y:100}];blast();assert.equal(score,1);assert.equal(bombs,1)
for(let i=0;i<12;i++)full({x:0,y:0})
assert.equal(bombs,2);assert.equal(boost,0);assert.equal(drops.length,1)
for(let i=12;i<32;i++)full({x:0,y:0})
assert.equal(drops.length,4);assert.equal(new Set(drops.map(d=>d.id)).size,4)
assert(love.length>0);arena()
for(const n of sizes){
 begin();set('game');assert.equal(itemCount,0)
 for(let i=0;i<7;i++)full({x:50,y:100})
 for(let i=0;i<n;i++)full({small:true,x:50,y:100})
 full({x:50,y:100},true)
 assert.equal(drops.length,0);assert.equal(itemCount,7)
 full({x:50,y:100});assert.equal(drops.length,1)
}
for(let id=0;id<4;id++){
 begin();set('game');assert.equal(love.length,0)
 drops=[{id,x:20,y:670}];collect(.1);assert.equal(boost,0)
 drops=[{id,x:px,y:575}];collect(.01);assert.equal(boost,8);assert.equal(weapon,id)
 cats=[{x:px,y:200,need:3},{x:px,y:300,need:3}];fireFood();arena()
 assert.equal(shots.length,[2,3,2,0][id])
 if(id===0)assert.notEqual(shots[0].x,shots[1].x)
 if(id===1)assert(shots[0].vx<0&&shots[2].vx>0)
 if(id===2){
 assert.equal(shot,.135)
 assert(shots[0].x<px&&shots[1].x>px)
 cats[1].x-=70;cats[0].x+=70
 shots.forEach(steer)
 assert(shots[0].vx<0&&shots[1].vx>0)
 cats.pop();shots.forEach(steer)
 assert(shots.every(b=>b.locks[b.side]===cats[0]))
 rush=true;cats.push({x:px,y:500,small:true,need:1})
 shots.forEach(steer);assert(shots.every(b=>b.locks[b.side]===cats[0]))
 rush=false;shots.forEach(steer)
 assert.notEqual(...shots[0].locks)
 cats=[{x:px,y:490,need:10,max:10,phase:0,base:px,v:0}]
 for(let i=0;i<13;i++)update(.01)
 assert.equal(cats[0].need,8)
 }
 if(id===3)assert(cats.every(q=>q.need===1))
 const remaining=boost;set('pause');update(1);assert.equal(boost,remaining)
 cats=[];set('game');boost=.01;update(.02);assert.equal(boost,0)
}
begin();waves.forEach((v,i)=>{wave=i;elapsed=v-.5;assert.equal(warning(),i===2)})
for(const shape of ['／','＼','へ','V'])for(let i=0;i<3;i++){
 begin();assert.equal(new Set(formations).size,3)
 formations[i]=shape;wave=i;avalanche()
 assert.equal(cats.length,sizes[i])
 assert(cats.every(q=>q.y<66))
 elapsed=1.12;advanceRush();assert(ready());assert.equal(entered,sizes[i])
 const [l,m,r]=[0,5,10].map(j=>cats[j].y)
 assert({'／':l>m&&m>r,'＼':r>m&&m>l,'へ':m+100<Math.min(l,r),'V':m-100>Math.max(l,r)}[shape])
 elapsed+=2.49;advanceRush();assert(cats.every(q=>q.y<569))
}
for(const use of [true,false]){
 begin();set('game');bombs=0
 while(!wave){cats=[];update(.01)}
 assert(rush);assert.equal(entered,0)
 for(let i=0;i<40;i++)update(.01)
 assert(entered>0&&entered<33);assert(!ready())
 bombs=1;blast();bombs=0
 assert.equal(cats.filter(q=>q.small).length,33)
 while(!ready())update(.01)
 assert.equal(entered,33);assert(Math.abs(until-elapsed-2.5)<1e-7)
 const prior=score
 assert.equal(cats.filter(q=>q.small).length,33);assert(!bomb.disabled)
 set('pause');update(4);assert(ready());set('game')
 if(use){const prev=flying.length;const n=cats.filter(q=>q.y>=66).length;blast();blast();assert.equal(score,prior+n);assert.equal(flying.length-prev,6);for(let i=0;i<90;i++)update(.01);assert.equal(flying.length,0);assert.equal(bombs,0)}
 else{for(let i=0;i<260;i++)update(.01);assert(!ready());assert(bomb.disabled);assert(cats.some(q=>q.small&&q.y>165))}
}
for(const dt of [.01,1/60,1/30]){
 begin();set('game')
 for(const [time,amount] of [[16,37],[32,83],[58,123],[60,123]]){
  while(elapsed<time-1e-7){update(Math.min(dt,time-elapsed));cats=[]}
  assert.equal(serial,amount);assert.equal(wave,waves.filter(t=>t<=time).length)
  if(time===16){set('pause');update(10);assert.equal(serial,37);set('game')}
 }
}
for(let v=0;v<4;v++)for(let dt of [1/30,1/60]){
 begin();set('game');variant=v;wave=2;serial=123;elapsed=46;update(dt);arena()
 assert.deepEqual(cats.map(q=>q.need),menus[v])
 while(cats.length&&elapsed<60){
 target=cats[0].x;update(dt);drops=[]
 }
 assert.equal(score,99);assert.equal(hp,5);console.log(v,dt,elapsed)
}
for(let v=0;v<4;v++){
 begin();set('game');variant=v;wave=2;elapsed=46;finale()
 blast();assert.equal(score,menus[v].reduce((sum,x)=>sum+Math.ceil(x*.15),0))
 for(const q of cats){serve(q,999);full(q)}
 assert.equal(score,99)
}
for(const finish of ['normal','laser','bomb','free','timeout']){
 begin();set('game');serial=123;wave=3;entered=198;score=320;elapsed=52.33
 update(.01);assert.equal(mode,'game')
 cats=[{x:px,y:540,base:px,phase:0,v:0,need:1,max:1,type:0}]
 if(finish==='timeout'){cats=[];elapsed=59.99;update(.02);assert.equal(elapsed,60)}
 else if(finish==='bomb'||finish==='free'){
 if(finish==='free'){until=55;bombs=0}
 blast();assert.equal(elapsed.toFixed(2),'52.34')
 }else{
 shot=0;if(finish==='laser'){weapon=3;boost=8}
 update(.01)
 }
 assert.equal(mode,'win');const frozen=elapsed;update(4);assert.equal(elapsed,frozen);result()
}
for(let scenario=-1;scenario<5;scenario++){
 const ai=scenario>=0
 set('title');assert.equal(finalPick.hidden,false)
 finalWave.value=ai?String(scenario):''
 go.onclick();assert.equal(finalPick.hidden,true)
 if(ai)assert.equal(variant,scenario)
 assert.equal(serial,0)
 for(let i=0;i<6500;i++){
 if(ai&&ready()){arena();assert.equal(cats.filter(q=>q.small).length,sizes[wave-1]);blast();arena()}let normal=cats.filter(q=>!q.small);if(ai&&normal.length){let q=normal.reduce((a,b)=>a.y>b.y?a:b);target=q.x;if(q.y>538&&bombs)blast()}
 update(.01)
 }
 console.log(mode,elapsed,hp,score,serial+entered);if(ai){assert.equal(serial+entered,total);assert.equal(score,321);assert(elapsed<60);result()}
 assert.equal(mode,ai?'win':'lose')
 go.onclick();if(ai)assert.equal(variant,scenario)
 set('lose');help.onclick();assert.equal(finalPick.hidden,false)
}
`)
