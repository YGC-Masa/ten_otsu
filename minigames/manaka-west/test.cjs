const assert=require('node:assert/strict'),fs=require('fs')
const window={},document={getElementById:()=>({}),querySelector:()=>({getContext:()=>new Proxy({},{get:()=>()=>({addColorStop(){}})}),getBoundingClientRect:()=>({left:0,top:0,width:432,height:720}),setPointerCapture(){}})},Image=class{},Path2D=class{},localStorage={getItem(){},setItem(){}},requestAnimationFrame=()=>{}
eval(fs.readFileSync(__dirname+'/index.html','utf8').split('<script>')[1].split('</script>')[0]+`
let ms=0;function step(n){while(n--)draw(ms+=50)}
function tap(x,y,end=y){cv.onpointerdown({clientX:x,clientY:y,pointerId:1});cv.onpointerup({clientX:x,clientY:end,pointerId:1})}
step(1);alt.onclick();step(1);go.onclick();step(62)
assert.equal(mode,'play')
for(let q of [...targets])tap(q.x,q.y)
assert.equal(ammo,0);tap(200,300,400);step(15);assert.equal(phase,1);assert.equal(ammo,6)
pause.onclick();let frozen=time;step(40);assert.equal(time,frozen);go.onclick()
for(let i=1;i<5;i++){
 assert.equal(phase,i)
 if(i===4)step(6)
 if(i===3){const lastSlot=slot;step(32);assert.notEqual(slot,lastSlot)}
 while(targets.length){
 if(!ammo){load.onclick();step(11)}
 step(5);const q=targets[0];tap(q.x,q.y)
 }
 step(15)
}
assert.equal(mode,'win');assert.equal(hits,20);assert.equal(shots,20);assert.equal(resultArt(),2);shots++;assert.equal(resultArt(),3)
go.onclick();step(62);tap(20,100);assert.equal(hits,0);load.onclick();step(11);assert.equal(ammo,6);step(610);assert.equal(mode,'lose');assert.equal(resultArt(),3);step(2);for(let k=0;k<5;k++){
 begin();show('play');time=29.99;stage(4);kind=k
 step(19);tap(216,350);assert.equal(shots,0)
 step(1);assert.equal(finalMs,1000)
 pause.onclick();step(20);go.onclick();assert.equal(finalMs,1000)
 step(10);const q=targets[0];assert.equal(q.x,216);assert(q.y>100&&q.y<590)
 step(9);assert.equal(mode,'play');step(1);assert.equal(mode,'lose');assert.equal(time,29.99)
 begin();show('play');time=10;stage(4);kind=k;step(30);tap(targets[0].x,targets[0].y);assert.equal(mode,'win')
}
console.log('PASS')
`)
