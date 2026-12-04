const {test}=require('node:test');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const moduleAt=name=>import(pathToFileURL(path.join(__dirname,'../assets/js',name)).href);

test('nitro esgota uma vez e não rearma ao continuar segurando, em 30/60/120 FPS',async()=>{
  const {stepNitro}=await moduleAt('racing-nitro.js');
  for(const fps of [30,60,120]){
    const p={nitro:1,boost:false};let used=0;
    for(let frame=0;frame<fps*30;frame++){
      stepNitro(p,true,1/fps,{speedRatio:.8});
      if(p.boost)used+=1/fps;
    }
    assert.ok(used>3&&used<3.2,used);
    assert.equal(p.boost,false);assert.equal(p.nitro,0);assert.equal(p.nitroNeedsRelease,true);
    for(let frame=0;frame<fps*9;frame++)stepNitro(p,false,1/fps,{speedRatio:.8});
    assert.ok(p.nitro>=.25);stepNitro(p,true,1/fps,{speedRatio:.8});assert.equal(p.boost,true);
  }
});
test('nitro exige carga mínima, não carrega durante uso e respeita recuperação após um toque',async()=>{
  const {stepNitro}=await moduleAt('racing-nitro.js');
  const p={nitro:.20,boost:false};
  for(let i=0;i<120;i++)stepNitro(p,true,1/60,{speedRatio:.8,drifting:true});
  assert.equal(p.nitro,.20);assert.equal(p.boost,false);
  p.nitro=.8;stepNitro(p,true,1/60,{speedRatio:.8});assert.equal(p.boost,true);
  stepNitro(p,false,1/60,{speedRatio:.8});const charge=p.nitro;
  for(let i=0;i<60;i++)stepNitro(p,i%2===0,1/60,{speedRatio:.8});
  assert.equal(p.boost,false);assert.equal(p.nitro,charge);
});
test('nitro não funciona freando, parado ou sem acelerar; upgrade aumenta a duração sem torná-la infinita',async()=>{
  const {stepNitro}=await moduleAt('racing-nitro.js');
  for(const opts of [{speedRatio:0},{speedRatio:.8,braking:true},{speedRatio:.8,throttle:false}]){
    const p={nitro:1};stepNitro(p,true,1/60,opts);assert.equal(p.boost,false);assert.equal(p.nitro,1);
  }
  const p={nitro:1};
  for(let i=0;i<60*20;i++)stepNitro(p,true,1/60,{speedRatio:.8,capacity:2.28});
  assert.equal(p.nitro,0);assert.equal(p.boost,false);
});
test('seis carros adicionais têm perfis de motor distintos e tons finitos na faixa completa',async()=>{
  const {STREET_CARS,STREET_SPECS,ENGINE_PROFILES,engineTone}=await moduleAt('car-catalog.js');
  const ids=Object.keys(STREET_CARS);assert.equal(ids.length,6);
  assert.equal(new Set(ids.map(id=>JSON.stringify(ENGINE_PROFILES[id]))).size,6);
  for(const id of ids){
    assert.ok(STREET_SPECS[id]);assert.ok(STREET_CARS[id].price>=0);
    for(const speed of [0,.2,.5,.9,1,1.2]){
      const tone=engineTone(id,speed,true,false);
      assert.ok(Number.isFinite(tone.frequency)&&tone.frequency>20&&tone.frequency<400);
      assert.ok(tone.rpm>=0&&tone.rpm<=1);
    }
  }
});
test('os seis modelos geram carroceria, quatro rodas, lanternas e acabamento com coordenadas válidas',async()=>{
  const context={createRadialGradient:()=>({addColorStop(){}}),fillRect(){},fillText(){},clearRect(){}};
  global.document={createElement:()=>({width:0,height:0,getContext:()=>context})};
  const {STREET_CARS}=await moduleAt('car-catalog.js');
  const {buildCar,disposeCar}=await moduleAt('car3d.js');
  for(const id of [...Object.keys(STREET_CARS),'kei','kitsune']){
    const car=buildCar(id,{spoiler:'none',paint:'#306ba0',tint:'clear'});
    assert.equal(car.wheels.length,4);assert.ok(car.tails.length>0);assert.ok(car.exhaust.length>0);
    let vertices=0,detailMeshes=0;
    car.root.traverse(object=>{
      if(!object.isMesh)return;
      const points=object.geometry.attributes.position.array;vertices+=points.length/3;
      assert.ok(points.every(Number.isFinite),id);
      if(object.name==='Acabamentos')detailMeshes++;
    });
    if(STREET_CARS[id])assert.ok(detailMeshes>=5&&detailMeshes<=12,id);
    assert.ok(vertices<200000,id+': '+vertices);
    disposeCar(car);
  }
});
