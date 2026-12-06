import * as T from '../vendor/three/three.module.js';
import { ARMORY, CHECKPOINT, WIDTH, HEIGHT, OBSTACLES, RESCUE, MONSTERS, WORLD_SCALE, EYE_HEIGHT } from './nightmare-engine.js';

const unit = value => value * WORLD_SCALE;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const lampSites = [[125,330,0xd9ac7d], [614,271,0x9ac9eb], [1171,319,0xeab576], [705,710,0xe4ae68],
  [1499,310,0xf5a05e], [1450,819,0x78c8bf], [750,1020,0x9bcae3]];
const supplyColors = { ammo: 0xcb9945, syringe: 0x68dabc, medkit: 0xcf615a, bandage: 0xe5d6ae, badge: 0xaac3ee };
const boxGeometry = new T.BoxGeometry(1, 1, 1);
const cylinderGeometry = new T.CylinderGeometry(.5, .5, 1, 12);
const sphereGeometry = new T.SphereGeometry(.5, 12, 8);
const badgeRing = new T.TorusGeometry(.085,.008,4,14);
const floorCard = new T.PlaneGeometry(1,1);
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
  label.position.set(x, y, z); parent.add(label); return label;
}

function radialMask() {
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d'), gradient=ctx.createRadialGradient(32,32,2,32,32,32);
  gradient.addColorStop(0,'rgba(255,255,255,.9)');gradient.addColorStop(.52,'rgba(255,255,255,.35)');
  gradient.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
  return new T.CanvasTexture(canvas);
}

function floorDecal(parent,finish,x,z,w,d,height = .025) {
  const mark=mesh(parent,floorCard,finish,w,d,1,x,height,z);
  mark.rotation.x=-Math.PI/2;
  return mark;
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
  const softMask=radialMask();
  const finishes = {
    concrete: material(0xa8aba3, {map:concrete}), brick: material(0xb0ada2, {map:bricks}),
    steel: material(0x77827f, {map:metal, metalness:.38}), trim: material(0x323d41), roof: material(0x485459),
    tire: material(0x15191a), glass: material(0x3a626a, {metalness:.43, roughness:.2}),
    paint: material(0x938365, {roughness:.84}), van: material(0xb6ad88, {roughness:.54}), red: material(0x8b3d36),
    window: material(0x6f6548, {emissive:0x77633c, emissiveIntensity:.35}),
    rust: material(0x775245,{map:metal,roughness:.76}), brass: material(0xc7843f,{metalness:.54}),
    fluorescent: material(0xc8e9db,{emissive:0x9edcce,emissiveIntensity:1.75}),
    eye: material(0xffad66,{emissive:0xd0632a,emissiveIntensity:2.2}),
    spectralEye: material(0xbdc5ff,{emissive:0x91a2eb,emissiveIntensity:1.8}),
    contact: new T.MeshBasicMaterial({color:0x08141a,map:softMask,transparent:true,opacity:.59,depthWrite:false}),
  };
  const ground = new T.Mesh(new T.PlaneGeometry(unit(WIDTH), unit(HEIGHT)), material(0x9ea8ac, { map:asphalt, roughness:.9 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(unit(WIDTH) / 2, 0, unit(HEIGHT) / 2); scene.add(ground);
  const lines = material(0xa9a277), white = material(0xb5baae);
  const walkway=material(0x747b74,{map:concrete}), wetLane=material(0x657780,{map:asphalt,roughness:.56});
  box(scene,wetLane,4.35,.018,unit(HEIGHT)-.64,unit(650),.002,unit(HEIGHT)/2);
  box(scene,wetLane,unit(WIDTH)-.64,.018,3.14,unit(WIDTH)/2,.002,unit(430));
  for (const [x,z,w,d] of [[250,284,370,26],[1054,246,390,27],[1521,300,262,27],[1116,924,332,28]]) {
    box(scene,walkway,unit(w),.045,unit(d),unit(x),.022,unit(z));
    box(scene,finishes.steel,unit(w),.049,.066,unit(x),.025,unit(z+d/2));
  }
  for (const [x,z] of [[618,612],[712,518],[1473,335],[320,609],[914,995]]) {
    box(scene,finishes.trim,.55,.019,.35,unit(x),.013,unit(z));
    for (let index=0;index<7;index++)box(scene,finishes.steel,.026,.014,.32,unit(x)+(index-3)*.073,.026,unit(z));
  }
  for (let y = 70; y < HEIGHT - 30; y += 64) box(scene, lines, .052, .013, 1.12, unit(650), .01, unit(y));
  for (let x = 92; x < 1240; x += 70) box(scene, lines, 1.1, .013, .052, unit(x), .01, unit(430));
  for (let y=62;y<HEIGHT-58;y+=72) box(scene,lines,.095,.012,1.4,unit(1301),.012,unit(y));
  for (let i=0;i<6;i++) box(scene,white,.29,.014,1.12,unit(661)+(i-2.5)*.47,.011,unit(587));
  const bay = material(0xb69552);
  for (const x of [RESCUE.x - 55, RESCUE.x + 55]) box(scene, bay, .076, .016, 4.24, unit(x), .012, unit(744));
  for (let index = -3; index <= 3; index++) {
    box(scene, bay, .26, .014, .11, unit(RESCUE.x) + index * .55, .013, unit(680));
  }

  function building(block, x, z, w, d) {
    const h = block.kind === 'substation' ? 5.7 : block.kind === 'garage' ? 3.9 : 4.55;
    const north = z < unit(HEIGHT / 2);
    box(scene, finishes.concrete, w, .27, d, x, .135, z);
    box(scene, block.kind==='substation'?finishes.concrete:finishes.brick, w, h - .27, d, x, (h + .27) / 2, z);
    box(scene, finishes.roof, w, .22, d, x, h, z);
    for (const dz of [-1, 1]) {
      const face = z + dz * (d * .5);
      box(scene, finishes.trim, w, .14, .11, x, h - .27, face);
      const doors = block.kind === 'substation' ? 2 : 3;
      for (let index = 0; index < doors; index++) {
        const dx = ((index + .5) / doors - .5) * (w - .68), width = Math.min(2.55, w / doors - .62);
        box(scene, finishes.trim, width + .19, 2.32, .115, x + dx, 1.16, face);
        box(scene, finishes.steel, width, 2.13, .035, x + dx, 1.085, face + dz * .068);
        box(scene, finishes.concrete, .1, 2.28, .19, x + dx - width / 2 - .05, 1.14, face);
        box(scene, finishes.concrete, .1, 2.28, .19, x + dx + width / 2 + .05, 1.14, face);
      }
      for (const fraction of [-.32, -.13, .13, .32]) {
        box(scene, finishes.trim, 1.09, .39, .06, x + w * fraction, h - .9, face + dz * .021);
        box(scene, finishes.window, .94, .26, .07, x + w * fraction, h - .9, face + dz * .034);
      }
    }
    const title = block.kind === 'depot' ? (north?'DEPÓSITO 04':'PÁTIO DE CARGA') : block.kind === 'substation' ? 'SUBESTAÇÃO' : 'OFICINA';
    sign(scene, title, Math.min(w-.4, 2.9), .62, x, 2.79, z+d/2+.09);
    if (!north) sign(scene,title,2.9,.62,x,2.79,z-d/2-.09).rotation.y=Math.PI;
    if (block.kind==='substation') {
      for (const side of [-1,1]) for (let index=0;index<5;index++) {
        const px=x+side*(w/2-.75), pz=z-d*.31+index*d*.15;
        tube(scene,finishes.steel,.14,1.43,px,h+.69,pz);
        for (let ring=0;ring<4;ring++) tube(scene,finishes.brass,.29,.064,px,h+.53+ring*.11,pz);
      }
      for (let index=0;index<3;index++) box(scene,finishes.trim,w-.7,.065,.053,x,h+1.27,z-.8+index*.8);
    }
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
    if (['depot','garage','substation'].includes(block.kind)) building(block,x,z,w,d);
    else if (block.kind === 'checkpointWall') {
      box(scene,finishes.brick,w,2.68,d,x,1.34,z);
      box(scene,finishes.steel,w+.018,.16,d+.018,x,.39,z);
    } else if (block.kind === 'checkpointDesk') {
      box(scene,finishes.steel,w,.13,d,x,.98,z);
      box(scene,finishes.trim,w*.89,.89,d*.89,x,.46,z);
      for(let index=0;index<3;index++) {
        box(scene,finishes.roof,w*.87,.22,.042,x,.24+index*.23,z-d*.46);
        box(scene,finishes.steel,.38,.032,.07,x,.25+index*.23,z-d*.5);
      }
      box(scene,finishes.tire,.53,.41,.25,x-.37,1.25,z-.26);
      box(scene,finishes.glass,.43,.29,.035,x-.37,1.25,z-.41);
      box(scene,white,.35,.012,.22,x+.42,1.055,z+.23);
    }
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
    if (['car','van','cargo','barrier'].includes(block.kind)) floorDecal(scene,finishes.contact,x,z,w*1.5,d*1.55,.027);
  }

  const checkpointX=unit(CHECKPOINT.x+CHECKPOINT.w/2), checkpointZ=unit(CHECKPOINT.y+CHECKPOINT.h/2), entrance=unit(CHECKPOINT.y);
  box(scene,finishes.roof,unit(CHECKPOINT.w)+.24,.24,unit(CHECKPOINT.h)+.24,checkpointX,2.72,checkpointZ);
  box(scene,finishes.concrete,unit(CHECKPOINT.w),.026,unit(CHECKPOINT.h),checkpointX,.014,checkpointZ);
  for (const side of [-1,1]) box(scene,finishes.trim,.16,2.47,.34,unit(CHECKPOINT.door+side*CHECKPOINT.opening/2),1.24,entrance);
  box(scene,finishes.trim,unit(CHECKPOINT.opening)+.19,.28,.34,unit(CHECKPOINT.door),2.44,entrance);
  sign(scene,'POSTO MÉDICO',2.21,.39,unit(CHECKPOINT.door),2.46,entrance-.185).rotation.y=Math.PI;
  box(scene,finishes.fluorescent,1.4,.035,.13,checkpointX,2.56,checkpointZ);
  const infirmaryLamp = new T.PointLight(0xa8f3d0,14,7,1.7); infirmaryLamp.position.set(checkpointX,2.44,checkpointZ);scene.add(infirmaryLamp);

  const gantryX=unit(655), gantryZ=unit(465);
  box(scene,finishes.steel,8.4,.39,.49,gantryX,4.85,gantryZ);
  for (const side of [-1,1]) {
    const x=gantryX+side*4.1;
    box(scene,finishes.roof,.19,4.75,.19,x,2.37,gantryZ);
    box(scene,finishes.steel,.055,4.6,.028,x-side*.075,2.34,gantryZ+.103);
    box(scene,finishes.roof,.36,.16,.36,x,.08,gantryZ);
    const brace=box(scene,finishes.trim,.12,.87,.14,x-side*.31,4.45,gantryZ);brace.rotation.z=side*.76;
    for(let stud=0;stud<4;stud++)box(scene,finishes.steel,.045,.042,.035,x,4.6-stud*.13,gantryZ+.108);
    box(scene,finishes.fluorescent,.48,.062,.19,gantryX+side*2.65,4.61,gantryZ);
  }
  sign(scene,'POSTO DE RESGATE',3.6,.91,gantryX,4.19,gantryZ+.26);
  const crossingLight=new T.PointLight(0xb1d7dd,31,8,1.91);crossingLight.position.set(gantryX,4.35,gantryZ+.1);scene.add(crossingLight);
  sign(scene,'SETOR 03  /  SUBESTAÇÃO',3.56,.71,unit(1370),3.88,unit(566)+.08);
  for (const x of [unit(1370)-1.72,unit(1370)+1.72]) tube(scene,finishes.steel,.092,3.86,x,1.93,unit(566));
  for (let index=0;index<7;index++) {
    const x=unit(405)+index*.93,z=unit(1028);
    tube(scene,finishes.trim,.12,.58,x,.29,z);
    tube(scene,finishes.brass,.127,.083,x,.48,z);
  }
  const utility = seeded(7108);
  for (let index=0;index<40;index++) {
    const x=2+utility()*(unit(WIDTH)-4),z=2+utility()*(unit(HEIGHT)-4);
    const scrap=box(scene,index%3?finishes.rust:finishes.paint,.14+utility()*.3,.013,.06+utility()*.15,x,.024,z);
    scrap.rotation.y=utility()*Math.PI;
  }
  const maxX=unit(WIDTH), maxZ=unit(HEIGHT);
  box(scene, finishes.brick, maxX,.96,.32,maxX/2,.48,.12);
  box(scene, finishes.brick, maxX,.96,.32,maxX/2,.48,maxZ-.12);
  box(scene, finishes.brick, .32,1.09,maxZ,.12,.545,maxZ/2);
  box(scene, finishes.brick, .32,1.09,maxZ,maxX-.12,.545,maxZ/2);
  for(let x=1;x<maxX;x+=2.65) {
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
    const halo=new T.MeshBasicMaterial({color:tint,map:softMask,transparent:true,opacity:.25,depthWrite:false,blending:T.AdditiveBlending});
    floorDecal(scene,halo,x+.31,z,6.4,5.1,.027);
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
  const brute=key==='bruto', wraith=key==='vulto';
  const jacket=material(color), skin=material(enemy?(wraith?0x545e66:brute?0x99796a:0x929373):0xad8b72);
  const bulk=brute?1.49:wraith?.72:1, armLength=wraith?1.29:brute?1.1:1;
  floorDecal(root,palette.contact,0,0,1.3*bulk,1.05,.031);
  const chest=new T.Group(); trunk.add(chest);
  mesh(chest,beveledGeometry,jacket,.46*bulk,.57,.29*bulk,0,1.25,0);
  mesh(trunk,beveledGeometry,palette.tire,.33*bulk,.23,.25,0,.94,0);
  const head=new T.Group();head.position.set(0,1.67,.044);chest.add(head);
  sphere(head,skin,.248*(wraith?.82:bulk*.85),.29,.24,0,.018,0);
  const jaw=new T.Group();jaw.position.set(0,-.052,.027);head.add(jaw);
  mesh(jaw,beveledGeometry,skin,.164,.092,.154,0,-.032,.043);
  if (!wraith) mesh(head,beveledGeometry,palette.trim,brute?.32:.24,.099,.254,0,.111,-.039);
  const legs=[],arms=[];
  for(const side of [-1,1]) {
    const leg=new T.Group();leg.position.set(side*.11*bulk,.89,0);trunk.add(leg);legs.push(leg);
    mesh(leg,beveledGeometry,palette.trim,.154*bulk,.48,.175,0,-.234,0);
    const shin=new T.Group();shin.position.y=-.416;leg.add(shin);leg.userData.shin=shin;
    mesh(shin,beveledGeometry,wraith?jacket:palette.roof,.127*bulk,.39,.15,0,-.173,0);
    mesh(shin,beveledGeometry,palette.tire,.168*bulk,.131,.27,0,-.405,.063);
    const arm=new T.Group();arm.position.set(side*.265*bulk,1.462,.007);chest.add(arm);arms.push(arm);
    sphere(arm,jacket,.21*bulk,.23,.24,0,-.061,0);
    mesh(arm,beveledGeometry,jacket,.132*bulk,.32*armLength,.145,0,-.17*armLength,0);
    const forearm=new T.Group();forearm.position.y=-.3*armLength;arm.add(forearm);arm.userData.forearm=forearm;
    mesh(forearm,beveledGeometry,brute?jacket:skin,.111*bulk,.27*armLength,.135,0,-.107*armLength,.014);
    sphere(forearm,skin,.117*bulk,.147,.124,0,-.251*armLength,.021);
    if (enemy) for(let finger=-1;finger<=1;finger++) {
      const claw=mesh(forearm,beveledGeometry,wraith?palette.spectralEye:palette.roof,.022,wraith?.13:.072,.039,finger*.032,-.32*armLength,.042);
      claw.rotation.x=-.33;
    }
  }
  if(enemy) {
    const eyes=wraith?palette.spectralEye:palette.eye;
    box(head,palette.tire,.152,.063,.032,0,.006,.122);
    box(jaw,palette.tire,.115,.023,.035,0,-.007,.117);
    for(const x of [-.048,.048]) sphere(head,eyes,wraith?.026:.018,.016,.022,x,.008,.151);
    if(brute) for(const side of [-1,1]) {
      mesh(chest,beveledGeometry,palette.rust,.27,.26,.34,side*.32,1.416,.025).rotation.z=side*.33;
      for(let level=0;level<3;level++)box(chest,palette.roof,.34,.078,.06,side*.16,1.14+level*.12,.222);
    }
    if(wraith) {
      mesh(chest,beveledGeometry,jacket,.21,.48,.30,0,1.14,.04);
      for(let row=0;row<4;row++) box(chest,palette.roof,.24-row*.018,.034,.047,0,1.33-row*.078,.194);
    }
    if(!brute&&!wraith) {
      box(chest,palette.rust,.12,.16,.026,-.091,1.32,.146);
      sphere(head,skin,.055,.097,.092,-.105,-.003,.029);
    }
  } else {
    box(chest,palette.trim,.34,.44,.21,0,1.27,-.171);
    box(chest,palette.fluorescent,.14,.047,.025,-.08,1.36,-.29);
    box(arms[1].userData.forearm,palette.trim,.075,.095,.27,.04,-.255,.119);
  }
  root.scale.setScalar(height/1.9);
  return {root,trunk,chest,head,jaw,legs,arms,jacket,skin,cycle:0,fallen:0,ground:0,speed:0};
}

function weapon(key, camera, tones) {
  const root=new T.Group(); camera.add(root);
  const sidearm=key==='pistol', heavy=key==='shotgun', barrelLength=sidearm?.36:heavy?.76:.64;
  const steel=material(0x535d64,{metalness:.49,roughness:.31});
  const grip=heavy?material(0x7a4c31,{roughness:.55}):tones.tire;
  const gloves=material(0x55463c), sleeve=material(0x516156);
  const hand=new T.Group(), left=new T.Group(), slide=new T.Group(), magazine=new T.Group();
  root.add(hand,left,slide,magazine);
  sphere(hand,gloves,.135,.144,.172,.039,-.043,-.026);
  mesh(hand,beveledGeometry,sleeve,.137,.14,.32,.058,-.102,.121).rotation.x=-.23;
  sphere(left,gloves,.148,.111,.168,0,0,0);
  mesh(left,beveledGeometry,sleeve,.129,.128,.31,-.063,-.064,.107).rotation.z=-.25;
  for(let index=0;index<4;index++) {
    mesh(hand,beveledGeometry,gloves,.064,.028,.085,-.006,-.015-index*.029,-.075);
    box(left,gloves,.057,.02,.077,.048,.016+index*.018,-.033);
  }
  mesh(root,beveledGeometry,grip,.109,.178,.11,0,-.033,-.056).rotation.x=-.21;
  box(root,tones.trim,.10,.027,.104,0,-.002,-.143);
  box(root,tones.trim,.069,.051,.018,0,.009,-.192).rotation.x=-.21;
  mesh(root,beveledGeometry,tones.trim,sidearm?.11:.147,.07,sidearm?.305:.37,0,.044,-.18);
  mesh(slide,beveledGeometry,steel,sidearm?.125:.158,.083,sidearm?.33:.388,0,.083,-.163);
  const barrel=tube(root,steel,sidearm?.065:heavy?.09:.057,barrelLength-.072,0,.075,-barrelLength*.5);
  barrel.rotation.x=Math.PI/2;
  tube(root,tones.trim,sidearm?.069:.098,.067,0,.075,-barrelLength).rotation.x=Math.PI/2;
  tube(root,tones.tire,sidearm?.047:.058,.005,0,.075,-barrelLength-.036).rotation.x=Math.PI/2;
  for(let index=0;index<6;index++)box(slide,tones.trim,sidearm?.13:.163,.066,.005,0,.079,-.054-index*.015);
  if (!sidearm) {
    mesh(root,beveledGeometry,grip,.143,.139,.313,0,-.008,.088);
    const pump=heavy?slide:root;
    mesh(pump,beveledGeometry,grip,.166,.134,.21,0,.007,-barrelLength*.63);
    for(let index=0;index<5;index++) box(pump,tones.trim,.174,.083,.006,0,.008,-barrelLength*.54-index*.025);
    if (!heavy) for(let index=0;index<4;index++) box(root,tones.tire,.178,.023,.014,0,.139,-.21-index*.052);
  }
  const magazineHome=new T.Vector3(0,sidearm?-.104:-.083,sidearm?-.065:heavy?-.25:-.221);
  magazine.position.copy(magazineHome);
  if (heavy) {
    tube(magazine,tones.red,.039,.118,0,0,0).rotation.x=Math.PI/2;
    tube(magazine,tones.brass,.041,.036,0,0,.055).rotation.x=Math.PI/2;
  } else {
    mesh(magazine,beveledGeometry,steel,.085,sidearm?.124:.201,.072,0,0,0).rotation.z=.11;
    box(magazine,tones.tire,.102,.028,.092,0,sidearm?-.061:-.1,0);
    tube(magazine,tones.brass,.016,.056,0,sidearm?.063:.102,0).rotation.x=Math.PI/2;
  }
  const sightZ=-barrelLength+.077;
  box(root,tones.tire,.025,.025,.023,0,.132,sightZ);
  box(root,tones.fluorescent,.008,.007,.006,0,.148,sightZ);
  for(const side of [-1,1])box(root,tones.tire,.021,.039,.029,side*.031,.137,-.033);
  const flash=new T.Group(), flashMaterial=new T.MeshBasicMaterial({color:0xffd886,transparent:true,opacity:.9,depthWrite:false});
  mesh(flash,new T.OctahedronGeometry(.083),flashMaterial,1.15,1,2.2,0,0,0);
  mesh(flash,new T.OctahedronGeometry(.068),new T.MeshBasicMaterial({color:0xff9c46,transparent:true,opacity:.74,depthWrite:false}),1.75,.74,1.4,0,0,-.024);
  flash.position.set(0,.075,-barrelLength-.085);flash.visible=false;root.add(flash);
  return {root,flash,slide,magazine,magazineHome,left,sidearm,heavy,barrelLength};
}

export function createNightmareRenderer(canvas) {
  const lightDevice=matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency || 6)<=4;
  const renderer=new T.WebGLRenderer({canvas,antialias:!lightDevice,powerPreference:'high-performance'});
  renderer.outputColorSpace=T.SRGBColorSpace; renderer.toneMapping=T.ACESFilmicToneMapping; renderer.toneMappingExposure=1.21;
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,lightDevice?1.3:1.65));
  const scene=new T.Scene(); scene.background=new T.Color(0x182a37); scene.fog=new T.FogExp2(0x20323e,.025);
  scene.add(new T.HemisphereLight(0xb4d1de,0x304033,1.48));
  const moon=new T.DirectionalLight(0xa9bfe7,1.4);moon.position.set(-4,11,-8);scene.add(moon);
  const palette=makeStreet(scene);
  const camera=new T.PerspectiveCamera(68,1,.035,95); scene.add(camera);
  const handsScene=new T.Scene(), handsCamera=new T.PerspectiveCamera(62,1,.025,5);
  handsScene.add(handsCamera,new T.AmbientLight(0xbfcad3,.79));
  const handsFill=new T.DirectionalLight(0xd6c7a8,1.06);handsFill.position.set(-2,2,-2);handsScene.add(handsFill);
  const handsRim=new T.DirectionalLight(0xbad9eb,1.14);handsRim.position.set(1,3,2);handsScene.add(handsRim);
  const guns=Object.fromEntries(Object.keys(ARMORY).map(key=>[key,weapon(key,handsCamera,palette)]));
  const cases=Array.from({length:6},()=>{const part=tube(handsCamera,palette.brass,.021,.053,0,0,0);part.visible=false;return {part,at:-1000};});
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
  const previous={width:0,height:0,player:null,shot:-1,flashAt:-1000,at:0,ads:0,walk:0,hp:100,hurtAt:-1000};

  function animateFigure(actor,data,now,delta,blend,npc) {
    const brute=data.kind==='bruto', wraith=data.kind==='vulto', down=data.status==='down';
    const type=npc?MONSTERS[data.kind]:null;
    if (data.strike!==actor.strike) {
      if (actor.strike!==undefined) actor.strikeAt=now;
      actor.strike=data.strike;
    }
    const trailing=clamp(1-(now-(actor.strikeAt??-1000))/(brute?530:370),0,1);
    const windup=data.windup>0?1-data.windup/type.windup:0;
    const attack=trailing>0?Math.sin(Math.PI*trailing*.72):0;
    const speed=down?0:actor.speed, stride=clamp(speed/(wraith?4.6:3.4),0,1);
    actor.cycle+=delta*(wraith?15.5:brute?6.4:9.3)*(.4+.6*stride);
    actor.fallen+=(Number(down)-actor.fallen)*blend*.68;
    const sway=Math.sin(actor.cycle)*stride, breathing=Math.sin(now*.003+actor.cycle*.14);
    actor.trunk.rotation.z=-actor.fallen*1.51+sway*(brute?.13:.062);
    actor.trunk.rotation.x=brute?.09+attack*.38-windup*.32:wraith?.15+stride*.24+attack*.32:attack*.30-windup*.15;
    const leap=wraith&&data.lunge>0?Math.sin(Math.PI*data.lunge/.23)*.38:0;
    actor.trunk.position.set(-.27*actor.fallen,(data.jumpHeight||0)+Math.abs(sway)*.052+(wraith?.06:0)+leap,0);
    actor.chest.rotation.y=(brute?-.63*windup+1.12*attack:.26*sway);
    actor.head.rotation.x=breathing*.051 - windup*.22 + attack*.17;
    actor.head.rotation.z=(wraith?.17:.04)*breathing;
    actor.jaw.rotation.x=(npc?.06+windup*.44+attack*.56:0);
    actor.legs.forEach((leg,index)=>{
      const strideSide=(index===0?1:-1)*sway;
      leg.rotation.x=strideSide*(wraith?.76:brute?.42:.56)+actor.fallen*.26;
      leg.userData.shin.rotation.x=Math.max(0,-strideSide)*.72;
    });
    actor.arms.forEach((arm,index)=>{
      const side=index===0?-1:1;
      const rest=npc?(brute?-.22:wraith?-.45:-.63):(index===0?-.56:-1.02);
      const raise=brute?windup*(index===0?1.68:.94)+attack*.94:wraith?windup*.42+attack*1.16:windup*(index===0?1.2:.48)+attack*.86;
      arm.rotation.x=rest+side*sway*.31-raise;
      arm.rotation.z=side*(.08+(brute?.67: .25)*windup+attack*(wraith?.66:.12));
      arm.userData.forearm.rotation.x=-.18-(index===1?.25:0)-windup*.49-attack*.41;
    });
    if(npc)actor.jacket.emissive.setHex(data.hit>0?0x783525:0);
  }

  function updateFigures(state,mine,now,delta,blend) {
    const live=new Set();
    for(const data of [...state.players,...state.enemies]){
      if(data.id===mine||data.status==='dead'||data.hp===0&&data.kind)continue;
      const npc=Boolean(data.kind); live.add(data.id);
      let actor=map.get(data.id);
      if(!actor){
        const model=npc?MONSTERS[data.kind]:{height:1.82,color:data.color};
        actor=figure(data.kind,model.color,model.height,npc,palette);
        actor.root.position.set(unit(data.x),0,unit(data.y));scene.add(actor.root);map.set(data.id,actor);
      }
      const p=actor.root.position,x=unit(data.x),z=unit(data.y);
      const moved=Math.hypot(x-p.x,z-p.z),jump=moved>4;
      const angle=npc&&Number.isFinite(data.facing)?Math.PI/2-data.facing:npc&&moved>.018?Math.atan2(x-p.x,z-p.z):npc?actor.root.rotation.y:Math.PI/2-data.angle;
      const turn=angle-actor.root.rotation.y;actor.root.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*blend;
      p.x += (x-p.x)*(jump?1:blend);p.z += (z-p.z)*(jump?1:blend);
      actor.speed+=(Math.min(moved*blend/delta,7)-actor.speed)*blend*.47;
      animateFigure(actor,data,now,delta,blend,npc);
    }
    for(const [id,actor] of map)if(!live.has(id)){
      if (id===mine) { discardFigure(id,actor); continue; }
      actor.fellAt??=now;
      const fall=clamp((now-actor.fellAt)/660,0,1);
      actor.trunk.rotation.x=-fall*1.49;actor.trunk.rotation.z=fall*.31;
      actor.trunk.position.y=-fall*.22;
      actor.arms[0].rotation.x=-fall*.8;actor.arms[1].rotation.z=fall*1.2;
      if (fall===1) discardFigure(id,actor);
    }
  }

  function discardFigure(id,actor) {
    scene.remove(actor.root);actor.jacket.dispose();actor.skin.dispose();map.delete(id);
  }

  function updateLoot(loot,now) {
    const live=new Set();
    for(const item of loot){
      live.add(item.id);
      let object=drops.get(item.id);
      if(!object){
        const finish=bodyMaterial[item.kind]||bodyMaterial.ammo;
        object=new T.Group(); object.position.set(unit(item.x),.15,unit(item.y));scene.add(object);drops.set(item.id,object);
        if(item.kind==='syringe'){
          tube(object,finish,.092,.24,0,.056,0).rotation.z=Math.PI/2;
          tube(object,palette.steel,.015,.12,.17,.056,0).rotation.z=Math.PI/2;
          tube(object,palette.trim,.037,.09,-.14,.056,0).rotation.z=Math.PI/2;
          tube(object,palette.roof,.096,.026,-.178,.056,0).rotation.z=Math.PI/2;
          for(let tick=0;tick<4;tick++)box(object,palette.trim,.009,.018,.046,-.067+tick*.035,.1,0);
        }else if(item.kind==='badge') {
          mesh(object,beveledGeometry,finish,.23,.036,.17,0,.057,0);
          box(object,palette.trim,.07,.009,.081,-.052,.08,0);
          for(let row=0;row<3;row++)box(object,palette.roof,.068,.006,.009,.046,.079,-.032+row*.029);
          const strap=new T.Mesh(badgeRing,palette.steel);
          strap.rotation.x=-Math.PI/2;strap.position.set(.122,.051,0);object.add(strap);
        }else if(item.kind==='bandage'){
          tube(object,finish,.15,.162,0,.08,0).rotation.z=Math.PI/2;
          tube(object,palette.roof,.054,.165,0,.08,0).rotation.z=Math.PI/2;
          mesh(object,beveledGeometry,finish,.17,.022,.11,.018,.018,.064);
        }else {
          mesh(object,beveledGeometry,finish,.33,.159,.24,0,.078,0);
          box(object,palette.trim,.346,.023,.254,0,.101,0);
          for(const x of [-.115,.115]) box(object,palette.steel,.056,.063,.027,x,.106,.123);
          if(item.kind==='medkit'){
            box(object,palette.fluorescent,.137,.012,.039,0,.16,0);
            box(object,palette.fluorescent,.039,.012,.132,0,.161,0);
          }else for(let index=0;index<4;index++){
            const bullet=tube(object,index<2?palette.brass:palette.steel,.024,.102,(index-1.5)*.043,.168,0);
            bullet.rotation.x=Math.PI/2;
          }
        }
      }
      object.position.y=.035+Math.sin(now/660+item.id)*.018; object.rotation.y=now*.0007+item.id;
    }
    for(const [id,object] of drops)if(!live.has(id)){scene.remove(object);drops.delete(id);}
  }

  function updateShots(shots,mine,now) {
    const live=new Set();
    for(const shot of shots){
      live.add(shot.id);
      if(shot.owner===mine&&shot.id>previous.shot){previous.shot=shot.id;previous.flashAt=now;cases[shot.id%cases.length].at=now;}
      if(beams.has(shot.id)||shot.owner===mine)continue;
      const x=unit(shot.x),z=unit(shot.y),angle=shot.angle,length=unit(shot.length),height=shot.height||EYE_HEIGHT;
      const line = new T.Line(new T.BufferGeometry().setFromPoints([
        new T.Vector3(x+Math.cos(angle)*.4,height,z+Math.sin(angle)*.4),
        new T.Vector3(x+Math.cos(angle)*length,height+Math.tan(shot.pitch||0)*length,z+Math.sin(angle)*length),
      ]),beamMat);scene.add(line);beams.set(shot.id,line);
    }
    for(const [id,line] of beams)if(!live.has(id)){scene.remove(line);line.geometry.dispose();beams.delete(id);}
  }

  function drawWeapon(focus,following,view,now,bob,delta) {
    const key=ARMORY[focus.weapon]?focus.weapon:'pistol';
    const gun=guns[key], config=ARMORY[key];
    const shotTime=now-previous.flashAt;
    const visible=focus.status==='alive'&&!following;
    const aiming=visible&&view.aiming&&!focus.sprint&&!focus.reloadTime&&!focus.drawTime;
    previous.ads+=(Number(aiming)-previous.ads)*(1-Math.exp(-delta*17));
    const ads=previous.ads;
    const narrow=68-ads*(gun.sidearm?11:16);
    if (Math.abs(camera.fov-narrow)>.025){camera.fov=narrow;camera.updateProjectionMatrix();}
    if (canvas.dataset.aiming!==String(aiming))canvas.dataset.aiming=String(aiming);
    for(const piece of Object.values(guns))piece.root.visible=visible&&piece===gun;
    const strength=gun.heavy?.13:gun.sidearm?.069:.042;
    const recoil=shotTime<260?Math.exp(-shotTime/(gun.heavy?95:52))*strength:0;
    const loading=focus.reloadTime>0;
    const progress=loading?clamp(1-focus.reloadTime/config.reload,0,1):0;
    const arc=loading?Math.sin(Math.PI*progress)**.75:0;
    const step=focus.sprint?1:0;
    const raised=Math.sin(Math.PI*(focus.drawTime||0)/.66);
    const hip=1-ads;
    gun.root.position.set(hip*(.173+view.strafe*.012)+arc*.06+step*.025,-.147-hip*.063+bob*hip*.65-arc*.065-raised*.17-step*.05,
      -(gun.sidearm?.52:.58)+recoil+ads*.074+arc*.056);
    gun.root.rotation.set(recoil*2.45+arc*.26+step*.22,arc*.33+(hip*view.strafe*.05),arc*-.47+step*.39);
    const pump=gun.heavy&&shotTime<490&&shotTime>81?Math.sin(Math.PI*(shotTime-81)/409)*.13:0;
    gun.slide.position.z=gun.heavy?pump:recoil*.51+(progress>.84&&loading?arc*.026:0);
    gun.magazine.visible=gun.heavy ? loading : !loading||progress<.34||progress>.5;
    const withdraw=progress<.38?clamp((progress-.14)/.24,0,1):clamp(1-(progress-.53)/.25,0,1);
    const away=loading?withdraw:0;
    gun.magazine.position.copy(gun.magazineHome);
    gun.magazine.position.x-=away*.12;
    gun.magazine.position.y-=away*(gun.heavy?.11:.22);
    gun.magazine.position.z+=away*(gun.heavy?.14:.048);
    gun.magazine.rotation.z=away*.42;
    const handBaseX=gun.sidearm?-.09:-.08, handBaseY=-.051, handBaseZ=gun.sidearm?-.16:-gun.barrelLength*.59;
    const reach=loading?Math.sin(Math.PI*clamp((progress-.07)/.87,0,1))**.6:0;
    gun.left.position.set(handBaseX+(gun.magazine.position.x-.04-handBaseX)*reach,
      handBaseY+(gun.magazine.position.y-.024-handBaseY)*reach,
      handBaseZ+(gun.magazine.position.z-handBaseZ)*reach+pump);
    gun.left.rotation.z=.18+away*.37;
    gun.flash.visible=visible&&shotTime<(gun.heavy?54:38);
    gun.flash.rotation.z=previous.shot*.93;
    flashLight.intensity=gun.flash.visible?(gun.heavy?7:4):0;
    for(const {part,at} of cases){
      const flight=(now-at)/1000;
      part.visible=visible&&flight<.48;
      if(part.visible){
        part.position.set(gun.root.position.x+.08+flight*.76,gun.root.position.y+.09+flight*.49-flight*flight*2.5,-.57+flight*.34);
        part.rotation.set(flight*16,flight*9,flight*14);
      }
    }
    return visible;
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
    const moving=focus.status==='alive'&&!following?Math.min(1,Math.hypot(view.strafe,view.forward)):0;
    const targetX=unit(focus.x),targetZ=unit(focus.y);
    const snap=previous.player!==focus.id||Math.hypot(camera.position.x-targetX,camera.position.z-targetZ)>4;
    camera.position.x+=(targetX-camera.position.x)*(snap?1:blend);
    camera.position.z+=(targetZ-camera.position.z)*(snap?1:blend);
    previous.walk+=delta*(focus.sprint?18:12)*(moving||.2);
    const bob=Math.sin(previous.walk)*(focus.sprint?.042:.023)*moving*(1-previous.ads*.82);
    const standing=focus.status==='alive';
    const height=(standing?EYE_HEIGHT:.66)+bob+(focus.jumpHeight||0);
    camera.position.y+=(height-camera.position.y)*(snap?1:blend);
    if (snap) previous.hp=focus.hp;
    if (focus.hp<previous.hp) previous.hurtAt=now;
    previous.hp=focus.hp;
    previous.player=focus.id;
    subject.set(camera.position.x+Math.cos(yaw)*Math.cos(pitch),camera.position.y+Math.sin(pitch),camera.position.z+Math.sin(yaw)*Math.cos(pitch));
    camera.lookAt(subject);
    const hitShake=clamp(1-(now-previous.hurtAt)/360,0,1);
    camera.rotateZ(moving*view.strafe*.022*(1-previous.ads)+Math.sin(hitShake*8)*hitShake*.052+(standing?0:.22));
    updateFigures(state,focus.id,now,delta,blend);updateLoot(state.loot,now);updateShots(state.shots,mine,now);
    const handsVisible=drawWeapon(focus,following,view,now,bob,delta);
    torch.intensity=(following?focus.light:view.light)&&standing?26:0;
    torch.position.copy(camera.position);torch.position.y-=.13;torch.target.position.copy(subject).lerp(camera.position,-9);
    for(let i=0;i<rainCount;i++){
      const [dx,dy,dz,factor]=rainSeeds[i],y=((dy+9000-now*.004*factor)%9+9)%9,index=i*6;
      const x=camera.position.x+dx+y*.14,z=camera.position.z+dz;
      const underRoof=x>unit(CHECKPOINT.x)&&x<unit(CHECKPOINT.x+CHECKPOINT.w)&&z>unit(CHECKPOINT.y)&&z<unit(CHECKPOINT.y+CHECKPOINT.h);
      rainPositions.set(underRoof&&y<3?[x,y,z,x,y,z]:[x,y,z,x-.043,y-.24,z+.022],index);
    }
    rainGeo.attributes.position.needsUpdate=true;
    renderer.autoClear=true;renderer.render(scene,camera);
    if(handsVisible){renderer.autoClear=false;renderer.clearDepth();renderer.render(handsScene,handsCamera);}
  }

  function reset(){
    Object.assign(previous,{player:null,shot:-1,flashAt:-1000,ads:0,walk:0,hurtAt:-1000});
    for(const [id,actor] of map)discardFigure(id,actor);
    for(const object of drops.values())scene.remove(object);drops.clear();
    for(const line of beams.values()){scene.remove(line);line.geometry.dispose();}beams.clear();
    for(const entry of cases)entry.at=-1000;
  }
  return {draw,reset};
}
