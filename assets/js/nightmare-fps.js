import * as T from '../vendor/three/three.module.js';
import { WIDTH, HEIGHT, OBSTACLES, RESCUE, MONSTERS, WORLD_SCALE, EYE_HEIGHT, RELOAD_DURATION } from './nightmare-engine.js';

const unit = value => value * WORLD_SCALE;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const lampSites = [[125,330,0xeab576], [614,271,0xa9cce0], [1171,319,0xeab576], [705,710,0xe4ae68]];
const supplyColors = { ammo: 0xe7ae58, syringe: 0x78c7aa, medkit: 0xf07b72, badge: 0xaac3ee };
const boxGeometry = new T.BoxGeometry(1, 1, 1);
const cylinderGeometry = new T.CylinderGeometry(.5, .5, 1, 12);
const sphereGeometry = new T.SphereGeometry(.5, 12, 8);
const beveledGeometry = (()=>{
  const x=.45,r=.11,c=x-r,profile=new T.Shape();
  profile.moveTo(-c,-x);profile.lineTo(c,-x);profile.quadraticCurveTo(x,-x,x,-c);
  profile.lineTo(x,c);profile.quadraticCurveTo(x,x,c,x);profile.lineTo(-c,x);
  profile.quadraticCurveTo(-x,x,-x,c);profile.lineTo(-x,-c);profile.quadraticCurveTo(-x,-x,-c,-x);
  return new T.ExtrudeGeometry(profile,{depth:.84,steps:1,curveSegments:4,bevelEnabled:true,bevelSize:.047,bevelThickness:.078,bevelSegments:2}).center();
})();

function material(color, options = {}) { return new T.MeshStandardMaterial({ color, roughness: .77, ...options }); }

function mesh(parent, geometry, finish, sx, sy, sz, x, y, z) {
  const object = new T.Mesh(geometry, finish);
  object.position.set(x, y, z); object.scale.set(sx, sy, sz); parent.add(object);
  return object;
}

function box(parent, finish, w, h, d, x, y, z) { return mesh(parent, boxGeometry, finish, w, h, d, x, y, z); }
function tube(parent, finish, w, h, x, y, z) { return mesh(parent, cylinderGeometry, finish, w, h, w, x, y, z); }
function sphere(parent, finish, w, h, d, x, y, z) { return mesh(parent, sphereGeometry, finish, w, h, d, x, y, z); }

function seeded(seed) { return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296); }

function surface(kind, horizontal = 1, vertical = 1) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d'), random = seeded(4720 + kind.length);
  ctx.fillStyle = kind === 'asphalt' ? '#606c6d' : kind === 'metal' ? '#747d79' : '#9a9d90';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 10500; i++) {
    const shade = random();
    ctx.fillStyle = shade > .6 ? '#e4e9de30' : '#1b292836';
    ctx.fillRect(random() * 256, random() * 256, 1 + random() * 2, 1 + random() * 3);
  }
  if (kind === 'metal') {
    for (let row = 2; row < 256; row += 13) {
      ctx.fillStyle = '#3e4947'; ctx.fillRect(0, row, 256, 2);
      ctx.fillStyle = '#97a29b'; ctx.fillRect(0, row + 2, 256, 2);
    }
  } else if (kind === 'brick') {
    for (let row = 0; row < 16; row++) {
      const y = row * 16;
      ctx.fillStyle = '#53594e'; ctx.fillRect(0, y, 256, 1.5);
      for (let col = -1; col < 9; col++) {
        const x = col * 32 + (row % 2) * 16;
        ctx.fillStyle = random() > .4 ? '#767d6c60' : '#b0af9250'; ctx.fillRect(x, y + 2, 31, 14);
        ctx.fillStyle = '#555b51'; ctx.fillRect(x, y + 1, 1.4, 16);
      }
    }
  } else {
    ctx.strokeStyle = '#182b2b50'; ctx.lineWidth = 1.2;
    for (let i = 0; i < 8; i++) {
      const x = random() * 256, y = random() * 256;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 15, y + 8); ctx.lineTo(x + 26, y + 4); ctx.lineTo(x + 52, y + 15); ctx.stroke();
    }
  }
  const texture = new T.CanvasTexture(canvas); texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = texture.wrapT = T.RepeatWrapping; texture.repeat.set(horizontal, vertical);
  texture.anisotropy = 4;
  return texture;
}

function sign(parent, value, w, h, x, y, z) {
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 128;
  const ctx = canvas.getContext('2d'); ctx.fillStyle = '#192a29'; ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#d2a85e'; ctx.lineWidth = 6; ctx.strokeRect(10, 10, 492, 108);
  ctx.fillStyle = '#efe0b8'; ctx.font = 'bold 47px sans-serif'; ctx.textAlign = 'center';
  ctx.textBaseline = 'middle'; ctx.fillText(value, 256, 65, 442);
  const texture = new T.CanvasTexture(canvas); texture.colorSpace = T.SRGBColorSpace;
  const label = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({map:texture, emissiveMap:texture, emissive:0x77705c, emissiveIntensity:.45}));
  label.position.set(x, y, z); parent.add(label);
}

function batchStreetGeometry(scene) {
  const batches=new Map();
  scene.updateMatrixWorld(true);
  scene.traverse(object=>{
    if(!object.isMesh||object.material.transparent||![boxGeometry,cylinderGeometry].includes(object.geometry))return;
    const key=object.geometry.uuid+'|'+object.material.uuid;
    if(!batches.has(key))batches.set(key,[]);
    batches.get(key).push(object);
  });
  for(const objects of batches.values()){
    if(objects.length<4)continue;
    const [first]=objects;
    const pack=new T.InstancedMesh(first.geometry,first.material,objects.length);
    objects.forEach((object,index)=>{pack.setMatrixAt(index,object.matrixWorld);object.parent.remove(object);});
    pack.instanceMatrix.needsUpdate=true;pack.computeBoundingSphere();scene.add(pack);
  }
}

function makeStreet(scene) {
  const asphalt = surface('asphalt', 16, 12), bricks = surface('brick', 4, 2), concrete = surface('concrete', 3, 2), metal = surface('metal', 1, 1);
  const finishes = {
    concrete: material(0xa8aba3, {map:concrete}), brick: material(0xb0ada2, {map:bricks}),
    steel: material(0x77827f, {map:metal, metalness:.38}), trim: material(0x323d41), roof: material(0x485459),
    tire: material(0x15191a), glass: material(0x3a626a, {metalness:.43, roughness:.2}),
    paint: material(0x938365, {roughness:.84}), van: material(0xb6ad88, {roughness:.54}), red: material(0x8b3d36),
    window: material(0x6f6548, {emissive:0x77633c, emissiveIntensity:.35}),
    eye: material(0xffad66,{emissive:0xd0632a,emissiveIntensity:2.2}),
    spectralEye: material(0xa7dfff,{emissive:0x69cfff,emissiveIntensity:2.2}),
  };
  const ground = new T.Mesh(new T.PlaneGeometry(unit(WIDTH), unit(HEIGHT)), material(0x9ea8ac, { map:asphalt, roughness:.9 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(unit(WIDTH) / 2, 0, unit(HEIGHT) / 2); scene.add(ground);
  const lines = material(0xa9a277);
  for (let y = 70; y < HEIGHT - 30; y += 64) box(scene, lines, .052, .013, 1.12, unit(650), .01, unit(y));
  for (let x = 92; x < 1240; x += 70) box(scene, lines, 1.1, .013, .052, unit(x), .01, unit(430));
  const bay = material(0xb69552);
  for (const x of [RESCUE.x - 55, RESCUE.x + 55]) box(scene, bay, .076, .016, 4.24, unit(x), .012, unit(744));
  for (let index = -3; index <= 3; index++) {
    box(scene, bay, .26, .014, .11, unit(RESCUE.x) + index * .55, .013, unit(680));
  }

  function building(block, x, z, w, d) {
    const h = block.kind === 'office' ? 3.04 : block.kind === 'garage' ? 3.9 : 4.55;
    const north = z < unit(HEIGHT / 2);
    box(scene, finishes.concrete, w, .27, d, x, .135, z);
    box(scene, finishes.brick, w, h - .27, d, x, (h + .27) / 2, z);
    box(scene, finishes.roof, w, .22, d, x, h, z);
    for (const dz of [-1, 1]) {
      const face = z + dz * (d * .5);
      box(scene, finishes.trim, w, .14, .11, x, h - .27, face);
      const doors = block.kind === 'office' ? 1 : 3;
      for (let index = 0; index < doors; index++) {
        const dx = ((index + .5) / doors - .5) * (w - .68), width = block.kind === 'office' ? 1.26 : Math.min(2.55, w / doors - .62);
        box(scene, finishes.trim, width + .19, 2.32, .115, x + dx, 1.16, face);
        box(scene, block.kind === 'office' ? finishes.glass : finishes.steel, width, 2.13, .035, x + dx, 1.085, face + dz * .068);
        box(scene, finishes.concrete, .1, 2.28, .19, x + dx - width / 2 - .05, 1.14, face);
        box(scene, finishes.concrete, .1, 2.28, .19, x + dx + width / 2 + .05, 1.14, face);
      }
      if (block.kind !== 'office') {
        for (const fraction of [-.32, -.13, .13, .32]) {
          box(scene, finishes.trim, 1.09, .39, .06, x + w * fraction, h - .9, face + dz * .021);
          box(scene, finishes.window, .94, .26, .07, x + w * fraction, h - .9, face + dz * .034);
        }
      }
    }
    const title = block.kind === 'depot' ? 'DEPÓSITO 04' : block.kind === 'office' ? 'PORTARIA' : 'OFICINA';
    if (north) sign(scene, title, Math.min(w - .4, 2.4), .6, x, 2.79, z + d/2 + .09);
    for (const offset of [-.36, .36]) tube(scene, finishes.steel, .34, .27, x + w * offset, h + .185, z - d * .12);
  }

  function vehicle(block, x, z, w, d) {
    const van = block.kind === 'van', color = van ? finishes.van : finishes.steel;
    const chassis = new T.Group(); chassis.position.set(x, 0, z); scene.add(chassis);
    for (const wx of [-w*.29,w*.29]) for (const dz of [-d*.411,d*.411]) {
      const wheel = tube(chassis, finishes.tire, van ? .62 : .48, .22, wx, .32, dz); wheel.rotation.x = Math.PI/2;
    }
    box(chassis, finishes.trim, w, .24, d*.88, 0, .34, 0);
    box(chassis, color, w*.96, van ? .92 : .52, d*.92, 0, van ? .86 : .66, 0);
    box(chassis, color, w*(van?.8:.56), van? .64:.49, d*.83, van ? -.15 : -.07, van?1.5:1.15, 0);
    box(chassis, finishes.glass, .045, van?.43:.32, d*.71, w*(van?.305:.265), van?1.52:1.13, 0);
    for (const dz of [-1,1]) {
      box(chassis, finishes.glass, w*.26, .28, .05, w*.12, van?1.52:1.13, dz*d*.425);
      if(van)box(chassis, finishes.red, w*.83, .11, .06, 0, 1.01, dz*d*.47);
    }
    for(const dz of [-d*.34,d*.34]) {
      box(chassis, finishes.red, .065, .19, .21, -w*.47, .6, dz);
      box(chassis, finishes.window, .07, .13, .23, w*.474, .67, dz);
    }
    if(van) {
      box(chassis, finishes.trim, .5, .09, .23, .16, 1.88, 0);
      box(chassis, material(0xdc9361,{emissive:0xc65d24,emissiveIntensity:.8}), .2, .12, .21, .32, 1.97, 0);
      sign(scene,'RESGATE',1.7,.42,x,1.16,z+d*.48);
    }
  }

  for (const block of OBSTACLES) {
    const x = unit(block.x + block.w / 2), z = unit(block.y + block.h / 2), w = unit(block.w), d = unit(block.h);
    if (['depot','garage','office'].includes(block.kind)) building(block,x,z,w,d);
    else if (block.kind === 'van' || block.kind === 'car') vehicle(block,x,z,w,d);
    else if (block.kind === 'cargo') {
      box(scene, finishes.steel, w, 1.44, d, x, .72, z);
      box(scene, finishes.trim, w,.15,d,x,1.44,z);
      for (let dx=-w/2+.1; dx<w/2; dx+=.21) box(scene,finishes.paint,.027,1.25,.06,x+dx,.72,z+d/2-.012);
    } else {
      box(scene,finishes.concrete,w,.83,d,x,.415,z);
      box(scene,finishes.trim,w,.12,d,x,.83,z);
      for(let i=0;i<6;i++)box(scene,finishes.paint,.18,.19,.035,x+(i-2.5)*w/7,.58,z+d/2);
    }
  }

  const maxX=unit(WIDTH), maxZ=unit(HEIGHT);
  box(scene, finishes.brick, maxX,.96,.32,maxX/2,.48,.12);
  box(scene, finishes.brick, maxX,.96,.32,maxX/2,.48,maxZ-.12);
  box(scene, finishes.brick, .32,1.09,maxZ,.12,.545,maxZ/2);
  box(scene, finishes.brick, .32,1.09,maxZ,maxX-.12,.545,maxZ/2);
  for(let i=0;i<18;i++) {
    const x=1+i*2.65;
    tube(scene,finishes.trim,.095,2.18,x,1.09,.24); tube(scene,finishes.trim,.095,2.18,x,1.09,maxZ-.24);
  }
  for(const z of [.24,maxZ-.24]) for(const y of [1.22,1.69,2.08]) box(scene,finishes.trim,maxX,.031,.029,maxX/2,y,z);
  const distanceRandom=seeded(9817), skyline=material(0x26353d);
  for(let i=0;i<17;i++) {
    const w=2+distanceRandom()*4,h=4+distanceRandom()*13;
    box(scene,skyline,w,h,4,i*3.1-3,h/2,-5-distanceRandom()*12);
  }

  for (const [cx, cy, tint] of lampSites) {
    const x=unit(cx), z=unit(cy);
    tube(scene, finishes.trim, .094, 3.82, x, 1.91, z);
    box(scene, finishes.trim, .42, .08, .095, x+.15, 3.8, z);
    box(scene, material(tint,{emissive:tint,emissiveIntensity:2.2}), .33,.065,.14,x+.31,3.76,z);
    const lamp = new T.PointLight(tint, 44, 15, 2);
    lamp.position.set(x+.31,3.65,z); scene.add(lamp);
    const halo = new T.Mesh(new T.CircleGeometry(.36,20), new T.MeshBasicMaterial({color:tint,transparent:true,opacity:.12,depthWrite:false}));
    halo.rotation.x=-Math.PI/2; halo.position.set(x+.31,.019,z); scene.add(halo);
  }
  const reflections=seeded(3431);
  const wet= new T.MeshPhysicalMaterial({color:0x385660, roughness:.24, metalness:.35, clearcoat:1, transparent:true, opacity:.5, depthWrite:false});
  const puddle=new T.CircleGeometry(1,18);
  for(let index=0;index<31;index++){
    const x=1+reflections()*(maxX-2),z=1+reflections()*(maxZ-2);
    const pool=mesh(scene,puddle,wet,.34+reflections()*.73,.18+reflections()*.3,1,x,.019+index*.00003,z);
    pool.rotation.x=-Math.PI/2; pool.rotation.z=reflections()*Math.PI;
  }
  batchStreetGeometry(scene);
  return finishes;
}

function figure(key, color, height, enemy, palette) {
  const root=new T.Group(), trunk=new T.Group(); root.add(trunk);
  const jacket=material(color), skin=material(enemy?key==='vulto'?0x404d58:0x858164:0xbb9879);
  const legs=palette.trim, head=enemy&&key==='vulto'?0.87:1;
  const bulk=key==='bruto'?1.47:key==='vulto'?.75:1;
  mesh(trunk,beveledGeometry,jacket,.46*bulk,.56,.28*bulk,0,1.25,0);
  mesh(trunk,beveledGeometry,palette.tire,.33*bulk,.18,.25,0,1.015,0);
  sphere(trunk,skin,.23*head,.285,.225,0,1.68,.008);
  box(trunk,enemy?palette.trim:palette.roof,.239*head,.11,.247,0,1.783,-.014);
  const legsParts=[],arms=[];
  for(const side of [-1,1]) {
    const leg=new T.Group();leg.position.set(side*.101*bulk,.955,0);trunk.add(leg);
    mesh(leg,beveledGeometry,legs,.146*bulk,.57,.162,0,-.29,0);mesh(leg,beveledGeometry,palette.tire,.153*bulk,.122,.25,0,-.565,.043);legsParts.push(leg);
    const arm=new T.Group();arm.position.set(side*.26*bulk,1.45,.007);trunk.add(arm);
    mesh(arm,beveledGeometry,jacket,.137*bulk,.39,.15,0,-.17,0);sphere(arm,skin,.122,.23,.13,0,-.43,.01);arms.push(arm);
  }
  if(enemy) {
    const eyes=key==='vulto'?palette.spectralEye:palette.eye;
    for(const x of [-.052,.052])box(trunk,eyes,.021,.016,.023,x,1.695,.119);
    if(key==='bruto')for(const x of [-.205,.205])box(trunk,palette.steel,.17,.19,.27,x,1.475,0);
  } else {
    box(trunk,palette.trim,.33,.42,.20,0,1.27,-.171);
    box(arms[1],palette.trim,.075,.077,.253,.04,-.43,.121);
  }
  root.scale.setScalar(height/1.9);
  return {root,trunk,legs:legsParts,arms,jacket,skin};
}

function weapon(camera, tones) {
  const root=new T.Group(); camera.add(root);
  const surface=material(0x37434b,{metalness:.65,roughness:.35});
  const gloves=material(0x4a4235), sleeve=material(0x434e43);
  sphere(root,gloves,.192,.133,.216,.019,-.044,-.07);
  sphere(root,gloves,.17,.115,.155,-.084,-.062,-.158);
  mesh(root,beveledGeometry,sleeve,.164,.15,.34,.022,-.106,.104).rotation.x=-.19;
  mesh(root,beveledGeometry,sleeve,.139,.154,.37,-.11,-.104,.065).rotation.z=-.18;
  mesh(root,beveledGeometry,tones.tire,.10,.141,.102,.004,-.021,-.049).rotation.x=-.15;
  mesh(root,beveledGeometry,surface,.112,.085,.335,0,.071,-.161);
  mesh(root,beveledGeometry,tones.trim,.108,.048,.288,0,.021,-.153);
  mesh(root,beveledGeometry,tones.tire,.094,.056,.054,0,.074,-.33);
  box(root,tones.trim,.064,.035,.01,0,.073,.005);
  for(let i=0;i<5;i++)box(root,tones.trim,.129,.064,.007,0,.069,-.035-i*.015);
  box(root,tones.trim,.019,.021,.023,0,.119,-.294);
  box(root,material(0xbcae7c,{emissive:0x59543e}),.009,.006,.008,0,.129,-.29);
  const flash = new T.Mesh(new T.OctahedronGeometry(.07),new T.MeshBasicMaterial({color:0xffcf73,transparent:true,opacity:.9}));
  flash.position.set(0,.073,-.39); flash.visible=false; root.add(flash);
  return {root,flash};
}

export function createNightmareRenderer(canvas) {
  const lightDevice=matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency || 6)<=4;
  const renderer=new T.WebGLRenderer({canvas,antialias:!lightDevice,powerPreference:'high-performance'});
  renderer.outputColorSpace=T.SRGBColorSpace; renderer.toneMapping=T.ACESFilmicToneMapping; renderer.toneMappingExposure=1.21;
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,lightDevice?1.3:1.65));
  const scene=new T.Scene(); scene.background=new T.Color(0x22343d); scene.fog=new T.FogExp2(0x253941,.029);
  scene.add(new T.HemisphereLight(0xb4d1de,0x354239,1.32));
  const moon=new T.DirectionalLight(0x9bb7c9,1.22);moon.position.set(-4,11,-8);scene.add(moon);
  const palette=makeStreet(scene);
  const camera=new T.PerspectiveCamera(68,1,.035,95); scene.add(camera);
  const handsScene=new T.Scene(), handsCamera=new T.PerspectiveCamera(62,1,.025,5);
  handsScene.add(handsCamera,new T.AmbientLight(0xbfcad3,.79));
  const handsFill=new T.DirectionalLight(0xd6c7a8,1.06);handsFill.position.set(-2,2,-2);handsScene.add(handsFill);
  const gun=weapon(handsCamera,palette);
  const torch=new T.SpotLight(0xffedc5,30,15,.45,.6,1.8); scene.add(torch,torch.target);
  const flashLight=new T.PointLight(0xffc375,0,4,2);camera.add(flashLight);flashLight.position.set(.21,-.13,-.47);
  const subject=new T.Vector3();
  const rainCount=lightDevice?165:360,rainPositions=new Float32Array(rainCount*6),rainRandom=seeded(33501);
  const rainSeeds=Array.from({length:rainCount},()=>[rainRandom()*24-12,rainRandom()*9,rainRandom()*24-12,.68+rainRandom()*.8]);
  const rainGeo=new T.BufferGeometry();rainGeo.setAttribute('position',new T.BufferAttribute(rainPositions,3).setUsage(T.DynamicDrawUsage));
  const rain=new T.LineSegments(rainGeo,new T.LineBasicMaterial({color:0xb5dbe7,transparent:true,opacity:.27,depthWrite:false}));rain.frustumCulled=false;scene.add(rain);
  const map=new Map(), drops=new Map(), beams=new Map();
  const beamMat=new T.LineBasicMaterial({color:0xffdc91,transparent:true,opacity:.86});
  const bodyMaterial=Object.fromEntries(Object.entries(supplyColors).map(([name,color])=>[name,material(color,{emissive:color,emissiveIntensity:.55})]));
  const previous={width:0,height:0,player:null,shot:-1,flashAt:-1000,at:0};

  function updateFigures(state,mine,now,blend) {
    const live=new Set();
    for(const data of [...state.players,...state.enemies]){
      if(data.id===mine||data.status==='dead')continue;
      const npc=Boolean(data.kind); live.add(data.id);
      let actor=map.get(data.id);
      if(!actor){
        const model=npc?MONSTERS[data.kind]:{height:1.82,color:data.color};
        actor=figure(data.kind,model.color,model.height,npc,palette);
        actor.root.position.set(unit(data.x),0,unit(data.y));scene.add(actor.root);map.set(data.id,actor);
      }
      const p=actor.root.position,x=unit(data.x),z=unit(data.y);
      const moved=Math.hypot(x-p.x,z-p.z),jump=moved>4;
      const angle=npc&&moved>.018?Math.atan2(x-p.x,z-p.z):npc?actor.root.rotation.y:Math.PI/2-data.angle;
      actor.root.rotation.y=angle;
      p.x += (x-p.x)*(jump?1:blend);p.z += (z-p.z)*(jump?1:blend);
      const falling=data.status==='down';actor.trunk.rotation.z=falling?-Math.PI*.47:0;
      actor.trunk.position.x=falling?-.14:0;
      const pace=falling?0:Math.min(1,moved*5);
      const step=Math.sin(now/115+String(data.id).length)*pace;
      actor.legs[0].rotation.x=step*.55;actor.legs[1].rotation.x=-step*.55;
      actor.arms[0].rotation.x=(npc?-.84:-.30)-step*.31;actor.arms[1].rotation.x=(npc?-.79:-1.03)+step*.31;
      if(npc)actor.jacket.emissive.setHex(data.hit>0?0x613a23:0x000000);
    }
    for(const [id,actor] of map)if(!live.has(id)){scene.remove(actor.root);actor.jacket.dispose();actor.skin.dispose();map.delete(id);}
  }

  function updateLoot(loot,now) {
    const live=new Set();
    for(const item of loot){
      live.add(item.id);
      let object=drops.get(item.id);
      if(!object){
        const finish=bodyMaterial[item.kind]||bodyMaterial.ammo;
        object=new T.Group(); object.position.set(unit(item.x),.18,unit(item.y));scene.add(object);drops.set(item.id,object);
        if(item.kind==='syringe'){
          tube(object,finish,.084,.28,0,.04,0).rotation.z=.76;tube(object,palette.steel,.026,.17,.103,-.035,0).rotation.z=.76;
        }else if(item.kind==='badge')box(object,finish,.19,.035,.13,0,.087,0);
        else {
          box(object,finish,.27,.13,.20,0,.07,0);
          box(object,palette.trim,.29,.023,.21,0,.11,0);
          if(item.kind==='medkit'){box(object,finish,.15,.028,.043,0,.14,0);box(object,finish,.043,.029,.14,0,.141,0);}
          else for(let i=-1;i<=1;i++)box(object,finish,.034,.031,.128,i*.055,.143,0);
        }
      }
      object.position.y=.115+Math.sin(now/460+item.id)*.04; object.rotation.y=now*.0014+item.id;
    }
    for(const [id,object] of drops)if(!live.has(id)){scene.remove(object);drops.delete(id);}
  }

  function updateShots(shots,mine,now) {
    const live=new Set();
    for(const shot of shots){
      live.add(shot.id);
      if(shot.owner===mine&&shot.id>previous.shot){previous.shot=shot.id;previous.flashAt=now;}
      if(beams.has(shot.id)||shot.owner===mine)continue;
      const x=unit(shot.x),z=unit(shot.y),angle=shot.angle,length=unit(shot.length);
      const line = new T.Line(new T.BufferGeometry().setFromPoints([
        new T.Vector3(x+Math.cos(angle)*.4,EYE_HEIGHT,z+Math.sin(angle)*.4),
        new T.Vector3(x+Math.cos(angle)*length,EYE_HEIGHT+Math.tan(shot.pitch||0)*length,z+Math.sin(angle)*length),
      ]),beamMat);scene.add(line);beams.set(shot.id,line);
    }
    for(const [id,line] of beams)if(!live.has(id)){scene.remove(line);line.geometry.dispose();beams.delete(id);}
  }

  function draw(state, mine, now, view) {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!state||!w||!h)return;
    if(previous.width!==w||previous.height!==h){
      previous.width=w;previous.height=h;renderer.setSize(w,h,false);
      for(const lens of [camera,handsCamera]){lens.aspect=w/h;lens.updateProjectionMatrix();}
    }
    const delta=clamp((now-(previous.at||now))/1000,.001,.08);previous.at=now;
    const blend=1-Math.exp(-delta*20);
    const local=state.players.find(p=>p.id===mine), following=local?.status==='dead';
    const focus=(following?state.players.find(p=>p.status==='alive'):local)||state.players[0];if(!focus)return;
    const yaw=following?focus.angle:view.yaw,pitch=following?(focus.pitch||0):view.pitch;
    const speed=Boolean(view.moving&&focus.status==='alive'&&!following);
    const targetX=unit(focus.x),targetZ=unit(focus.y);
    const snap=previous.player!==focus.id||Math.hypot(camera.position.x-targetX,camera.position.z-targetZ)>4;
    camera.position.x+=(targetX-camera.position.x)*(snap?1:blend);
    camera.position.z+=(targetZ-camera.position.z)*(snap?1:blend);
    const bob=speed?Math.sin(now*.015)*.023:0;
    const standing=focus.status==='alive';
    const height=(standing?EYE_HEIGHT:.66)+bob;
    camera.position.y+=(height-camera.position.y)*(snap?1:blend);
    previous.player=focus.id;
    subject.set(camera.position.x+Math.cos(yaw)*Math.cos(pitch),camera.position.y+Math.sin(pitch),camera.position.z+Math.sin(yaw)*Math.cos(pitch));
    camera.lookAt(subject);
    updateFigures(state,focus.id,now,blend);updateLoot(state.loot,now);updateShots(state.shots,mine,now);
    const shotTime=now-previous.flashAt, recoil=shotTime<160?Math.sin(Math.PI*shotTime/160)*.062:0;
    gun.root.visible=standing&&!following;
    const reload=focus.reloadTime>0?Math.sin(Math.PI*focus.reloadTime/RELOAD_DURATION):0;
    gun.root.position.set(.173+(speed?Math.sin(now*.008)*.016:0)+reload*.036,-.211+bob*.62-reload*.13,-.50+recoil);
    gun.root.rotation.x=recoil*4.4+reload*.43;gun.root.rotation.z=reload*-.32;
    gun.flash.visible=shotTime<63;flashLight.intensity=gun.flash.visible?5:0;
    torch.intensity=(following?focus.light:view.light)&&standing?26:0;
    torch.position.copy(camera.position);torch.position.y-=.13;torch.target.position.copy(subject).lerp(camera.position,-9);
    for(let i=0;i<rainCount;i++){
      const [dx,dy,dz,factor]=rainSeeds[i],y=((dy+9000-now*.004*factor)%9+9)%9,index=i*6;
      const x=camera.position.x+dx+y*.14,z=camera.position.z+dz;
      rainPositions.set([x,y,z,x-.043,y-.24,z+.022],index);
    }
    rainGeo.attributes.position.needsUpdate=true;
    renderer.autoClear=true;renderer.render(scene,camera);
    if(gun.root.visible){renderer.autoClear=false;renderer.clearDepth();renderer.render(handsScene,handsCamera);}
  }

  function reset(){ previous.player=null;previous.shot=-1;previous.flashAt=-1000; }
  return {draw,reset};
}
