// Gremory Racing — corrida em 3D de verdade (Three.js).
// A simulação continua em racing.js (z ao longo da pista, x lateral normalizado);
// aqui a pista vira geometria 3D completa, com câmera de perseguição, cenário e efeitos.
import * as T from '../vendor/three/three.module.js';
import {RoomEnvironment} from '../vendor/three/RoomEnvironment.js';
import {preloadKit,buildKit,buildSky,groundTextures} from './race-kit.js?v=20261222-03';

const SL=.0074;   // metros por unidade ao longo da pista (velocidade máxima ≈ 320 km/h)
const SX=.003;    // metros por unidade na lateral (pista com ~12 m)
const SY=.0022;   // metros por unidade na altura
const KC=2.2;     // intensidade das curvas
const PRE=160,POST=650;

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
function cv(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
function hex(c){return new T.Color(c)}
function noise(x,w,h,base,amt,dots=w*h/18){x.fillStyle=base;x.fillRect(0,0,w,h);for(let i=0;i<dots;i++){const v=Math.random();x.fillStyle=v<.5?`rgba(0,0,0,${amt*Math.random()})`:`rgba(255,255,255,${amt*.6*Math.random()})`;x.fillRect(Math.random()*w,Math.random()*h,1+Math.random()*2,1+Math.random()*2)}}
function tex(c,{repeat=false,nearest=false,aniso=1,srgb=true}={}){const t=new T.CanvasTexture(c);if(srgb)t.colorSpace=T.SRGBColorSpace;if(repeat){t.wrapS=t.wrapT=T.RepeatWrapping}if(nearest){t.magFilter=T.NearestFilter;t.minFilter=T.NearestFilter;t.generateMipmaps=false}t.anisotropy=aniso;return t}
function radial(inner,mid,outer){const c=cv(128,128),x=c.getContext('2d'),g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,inner);g.addColorStop(.35,mid);g.addColorStop(1,outer);x.fillStyle=g;x.fillRect(0,0,128,128);return c}

export const preloadTrack=theme=>preloadKit(theme);
export function supported(){try{const c=document.createElement('canvas');return!!(c.getContext('webgl2')||c.getContext('webgl'))}catch{return false}}

export function createRace3D(o){
  const {race,C3,SPR,SEG,ROAD_W,MAX_SPEED,RUMBLE=3,touch=false,canvas}=o;
  const segs=race.segs,N=segs.length,L=race.L,th=race.track.theme,themeId=race.track.themeId,night=themeId==='neon';
  const HW=ROAD_W*SX,SEGM=SEG*SL,TOT=N+PRE+POST;
  const low=touch||(navigator.hardwareConcurrency||8)<=4;

  /* ───── renderer / cena ───── */
  const renderer=new T.WebGLRenderer({canvas,antialias:!low,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,low?1.25:2));
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=night?1.15:1.0;
  renderer.shadowMap.enabled=!low;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const aniso=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  const scene=new T.Scene();
  const fogCol=hex(th.fog);scene.fog=new T.Fog(fogCol,60,low?520:720);scene.background=fogCol;
  const pm=new T.PMREMGenerator(renderer);scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture;pm.dispose();
  if('environmentIntensity' in scene)scene.environmentIntensity=night?.45:.9;
  const camera=new T.PerspectiveCamera(60,1,.1,3200);
  const disposables=[];const keep=x=>{disposables.push(x);return x};

  /* ───── linha central da pista ───── */
  const P=new Float32Array((TOT+1)*3),H=new Float32Array(TOT+1);
  const segAt=i=>segs[((i%N)+N)%N];
  const yAt=i=>segAt(i).p1.world.y*SY;
  // Ângulo por segmento: deslocamento lateral do pseudo-3D (curve·SX por seg²) convertido em metros.
  const ang=c=>c*SX/SEGM*KC;
  {let x=0,z=0,h=0,j=PRE;P[j*3]=0;P[j*3+1]=yAt(0);P[j*3+2]=0;H[j]=0;
    for(let i=0;i<N+POST;i++){const hs=h+ang(segAt(i).curve)*.5;x+=Math.sin(hs)*SEGM;z-=Math.cos(hs)*SEGM;h+=ang(segAt(i).curve);j=PRE+i+1;P[j*3]=x;P[j*3+1]=yAt(i+1);P[j*3+2]=z;H[j]=h}
    x=0;z=0;h=0;
    for(let i=-1;i>=-PRE;i--){const c=ang(segAt(i).curve);h-=c;const hs=h+c*.5;x-=Math.sin(hs)*SEGM;z+=Math.cos(hs)*SEGM;j=PRE+i;P[j*3]=x;P[j*3+1]=yAt(i);P[j*3+2]=z;H[j]=h}
  }
  let minY=Infinity;for(let j=0;j<=TOT;j++)minY=Math.min(minY,P[j*3+1]);
  const pt=(j,lat,lift=0,out=[0,0,0])=>{j=clamp(j,0,TOT);const h=H[j];out[0]=P[j*3]+Math.cos(h)*lat;out[1]=P[j*3+1]+lift;out[2]=P[j*3+2]+Math.sin(h)*lat;return out};
  // Pose contínua em qualquer z "desenrolado" (unidades da simulação).
  const pose=(zU,x=0)=>{const f=clamp(zU/SEG+PRE,0,TOT-1e-4),j=Math.floor(f),t=f-j,a=j*3,b=a+3,h=lerp(H[j],H[j+1],t),lat=x*HW;
    const px=lerp(P[a],P[b],t),py=lerp(P[a+1],P[b+1],t),pz=lerp(P[a+2],P[b+2],t);
    return{x:px+Math.cos(h)*lat,y:py,z:pz+Math.sin(h)*lat,h,slope:(P[b+1]-P[a+1])/SEGM,j}};

  /* ───── relevo do terreno ao lado da pista ───── */
  // Na serra, um lado sobe em morro e o outro desce em vale, mudando ao longo da pista.
  const bw0=2.6*HW,wave=(j,sd)=>Math.sin(j*.0131+sd*1.9)*.6+Math.sin(j*.031+sd*4.1)*.3+Math.sin(j*.0057-sd)*.5;
  const rise=(j,sd)=>{const w=wave(j,sd);return w>0?w*20:w*7};
  const surf=(j,lat)=>{const sd=lat<0?-1:1,d=Math.abs(lat),y=P[clamp(Math.round(j),0,TOT)*3+1];if(d<=HW*1.17)return y;
    // na orla, a areia desce até entrar no mar
    if(themeId==='orla'&&sd<0&&d>bw0+10){const t=clamp((d-bw0-10)/38,0,1);return lerp(y-.7,minY-2.6,t*t*(3-2*t))}
    const base=y-(d-HW*1.17)/90*2.5;if(themeId!=='serra'||d<=bw0+1)return base;const t=clamp((d-bw0-1)/46,0,1);return base+t*t*(3-2*t)*rise(j,sd)+Math.sin(j*.21+d*.3)*.5*t};
  // Distância lateral segura do lado de dentro da curva (o terreno não pode cruzar o centro dela).
  const inner=[new Float32Array(TOT+1),new Float32Array(TOT+1)];
  for(const k of [0,1]){for(let j=0;j<=TOT;j++){const c=ang(segAt(j-PRE).curve)*(k?1:-1);inner[k][j]=c>.001?.8*SEGM/c:999}
    for(const d of [1,-1])for(let q=d>0?1:TOT-1;q>=0&&q<=TOT;q+=d)inner[k][q]=Math.min(inner[k][q],inner[k][q-d]+1.6)}
  const safe=(j,lat)=>Math.sign(lat)*Math.min(Math.abs(lat),Math.max(bw0+3,inner[lat>0?1:0][j]));

  /* ───── geometria em faixa (ribbon) ───── */
  function ribbon(fn,vMeters,{uL=0,uR=1,vFn=null,step=1}={}){
    const rows=[];for(let j=0;j<=TOT;j+=step)rows.push(j);if(rows[rows.length-1]!==TOT)rows.push(TOT);
    const n=rows.length,pos=new Float32Array(n*6),uv=new Float32Array(n*4),idx=[];const a=[0,0,0],b=[0,0,0];
    rows.forEach((j,k)=>{fn(j,a,b);pos.set(a,k*6);pos.set(b,k*6+3);const v=vFn?vFn(j):(j*SEGM)/vMeters;uv.set([uL,v,uR,v],k*4);if(k<n-1){const q=k*2;idx.push(q,q+1,q+2,q+1,q+3,q+2)}});
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return keep(g)}

  /* ───── texturas ───── */
  // Asfalto: agregado fino, manchas, trilhas de pneu, remendos, trincas e pintura gasta.
  // Gera cor + rugosidade + relevo no mesmo desenho, para a luz "pegar" no asfalto.
  const RW=low?256:512,RH=low?512:1024;
  const roadMaps=(()=>{
    let seed=(N*7919+13)>>>0;const r=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
    const col=cv(RW,RH),rough=cv(RW,RH),bump=cv(RW,RH),xc=col.getContext('2d'),xr=rough.getContext('2d'),xb=bump.getContext('2d');
    const base=new T.Color(th.light.road),br=base.r*255,bg=base.g*255,bb=base.b*255;
    const ic=xc.createImageData(RW,RH),ir=xr.createImageData(RW,RH),ib=xb.createImageData(RW,RH);
    // ruído de baixa frequência (manchas largas) por grade bilinear
    const GX=9,GY=18,grid=new Float32Array((GX+1)*(GY+1)).map(()=>r());
    const lf=(u,v)=>{const x=u*GX,y=v*GY,i=Math.floor(x),j=Math.floor(y),fx=x-i,fy=y-j,g=(a,b)=>grid[(b%GY)*(GX+1)+(a%GX)];return lerp(lerp(g(i,j),g(i+1,j),fx),lerp(g(i,j+1),g(i+1,j+1),fx),fy)};
    const track=u=>{let t=0;for(const c of [1/6,1/2,5/6])for(const o of [-.075,.075]){const d=(u-c-o)/.035;t=Math.max(t,Math.exp(-d*d))}return t};
    for(let y=0;y<RH;y++)for(let x=0;x<RW;x++){
      const u=x/RW,v=y/RH,k=(y*RW+x)*4,grain=r(),big=lf(u,v),tr=track(u);
      const stone=grain>.992?1.18:grain<.012?.78:1;                // pedrinhas claras/escuras
      const sh=(.92+grain*.08)*stone*(.9+big*.2)*(1-tr*.14);
      ic.data[k]=Math.min(255,br*sh);ic.data[k+1]=Math.min(255,bg*sh);ic.data[k+2]=Math.min(255,bb*sh*1.02);ic.data[k+3]=255;
      const ro=Math.max(0,Math.min(255,(.9-tr*.25-(night?.25*(big>.62?1:0):0)+grain*.08)*255)); // trilha polida, poças à noite
      ir.data[k]=ir.data[k+1]=ir.data[k+2]=ro;ir.data[k+3]=255;
      const bv=grain*120+big*60+60;ib.data[k]=ib.data[k+1]=ib.data[k+2]=bv;ib.data[k+3]=255;
    }
    xc.putImageData(ic,0,0);xr.putImageData(ir,0,0);xb.putImageData(ib,0,0);
    // remendos de asfalto
    for(let i=0;i<3;i++){const w=RW*(.12+r()*.22),h=RH*(.05+r()*.12),x0=r()*(RW-w),y0=r()*(RH-h),dark=r()<.6;
      xc.fillStyle=dark?'rgba(0,0,0,.16)':'rgba(255,255,255,.05)';xc.fillRect(x0,y0,w,h);xc.strokeStyle='rgba(0,0,0,.35)';xc.lineWidth=1.5;xc.strokeRect(x0,y0,w,h);
      xr.fillStyle='rgba(0,0,0,.12)';xr.fillRect(x0,y0,w,h)}
    // trincas
    xc.strokeStyle='rgba(0,0,0,.5)';xb.strokeStyle='rgba(0,0,0,.9)';
    for(let i=0;i<7;i++){let x=r()*RW,y=r()*RH;xc.lineWidth=xb.lineWidth=.8+r()*1.2;xc.beginPath();xb.beginPath();xc.moveTo(x,y);xb.moveTo(x,y);for(let k=0;k<12;k++){x+=(r()-.5)*RW*.06;y+=r()*RH*.03;xc.lineTo(x,y);xb.lineTo(x,y)}xc.stroke();xb.stroke()}
    // manchas de óleo no meio das faixas
    for(let i=0;i<5;i++){const cx=(([1/6,1/2,5/6])[i%3])*RW+(r()-.5)*20,cy=r()*RH,rad=10+r()*26,g=xc.createRadialGradient(cx,cy,0,cx,cy,rad);g.addColorStop(0,'rgba(0,0,0,.28)');g.addColorStop(1,'rgba(0,0,0,0)');xc.fillStyle=g;xc.fillRect(cx-rad,cy-rad,rad*2,rad*2);
      const gr=xr.createRadialGradient(cx,cy,0,cx,cy,rad);gr.addColorStop(0,'rgba(0,0,0,.5)');gr.addColorStop(1,'rgba(0,0,0,0)');xr.fillStyle=gr;xr.fillRect(cx-rad,cy-rad,rad*2,rad*2)}
    // pintura com desgaste (falhas no meio da linha)
    const paint=(x0,w,y0,h,c)=>{xc.fillStyle=c;xc.fillRect(x0,y0,w,h);xr.fillStyle='rgba(70,70,70,1)';xr.fillRect(x0,y0,w,h);xb.fillStyle='rgba(255,255,255,.5)';xb.fillRect(x0,y0,w,h);
      for(let i=0;i<h*w/6;i++){if(r()<.55)continue;xc.fillStyle=`rgba(${br|0},${bg|0},${bb|0},${.35+r()*.5})`;xc.fillRect(x0+r()*w,y0+r()*h,1+r()*2,1+r()*3)}};
    const e=RW/256;
    paint(5*e,5*e,0,RH,'rgba(240,240,236,.92)');paint(RW-10*e,5*e,0,RH,'rgba(240,240,236,.92)');
    for(const u of [1/3,2/3])paint(u*RW-3*e,6*e,0,RH*.49,th.light.lane||'#eeeeee');
    return{col:tex(col,{repeat:true,aniso}),rough:tex(rough,{repeat:true,aniso,srgb:false}),bump:tex(bump,{repeat:true,aniso,srgb:false})};
  })();
  const roadTex=roadMaps.col;
  const rumbleTex=(()=>{const c=cv(4,2),x=c.getContext('2d');x.fillStyle=th.light.rumble;x.fillRect(0,0,4,1);x.fillStyle=th.dark.rumble;x.fillRect(0,1,4,1);return tex(c,{repeat:true,nearest:true})})();
  const grassTex=(()=>{const c=cv(256,256),x=c.getContext('2d');noise(x,256,256,th.light.grass,.35,14000);x.globalAlpha=.25;for(let i=0;i<60;i++){x.fillStyle=Math.random()<.5?th.dark.grass:'#000';x.beginPath();x.ellipse(Math.random()*256,Math.random()*256,10+Math.random()*30,6+Math.random()*16,Math.random()*3,0,7);x.fill()}x.globalAlpha=1;return tex(c,{repeat:true,aniso})})();
  const checkerTex=(()=>{const c=cv(160,32),x=c.getContext('2d');for(let i=0;i<10;i++)for(let k=0;k<2;k++){x.fillStyle=(i+k)%2?'#111':'#f5f5f5';x.fillRect(i*16,k*16,16,16)}return tex(c,{nearest:true})})();

  const roadMat=keep(new T.MeshStandardMaterial({map:roadTex,roughnessMap:keep(roadMaps.rough),bumpMap:keep(roadMaps.bump),bumpScale:low?.25:.45,roughness:1,metalness:.05,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
  const road=new T.Mesh(ribbon((j,a,b)=>{pt(j,-HW,0,a);pt(j,HW,0,b)},14),roadMat);road.receiveShadow=true;scene.add(road);
  const rumMat=keep(new T.MeshStandardMaterial({map:rumbleTex,roughness:.7,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
  const rw=HW/6,rv=j=>j/(RUMBLE*2);
  for(const sd of [-1,1]){const m=new T.Mesh(ribbon((j,a,b)=>{if(sd<0){pt(j,-HW-rw,.02,a);pt(j,-HW,.02,b)}else{pt(j,HW,.02,a);pt(j,HW+rw,.02,b)}},1,{vFn:rv}),rumMat);m.receiveShadow=true;scene.add(m)}
  const grassMat=keep(new T.MeshStandardMaterial({map:grassTex,roughness:1,vertexColors:true})),grassMats=[grassMat,keep(grassMat.clone())];
  grassTex.repeat.set(1,1);
  const LAT=themeId==='neon'?[0,30,90]:[0,5,bw0-HW*1.17+1,17,24,32,42,54,72,95],terrain=[];
  for(const sd of [-1,1]){const rows=[];for(let j=0;j<=TOT;j+=2)rows.push(j);const C=LAT.length,pos=[],uv=[],col=[],idx=[],a=[0,0,0];
    rows.forEach((j,k)=>LAT.forEach((d,c)=>{const lat=safe(j,sd*(HW*1.17+d));pt(j,lat,0,a);const y=surf(j,lat)-.01;pos.push(a[0],y,a[2]);uv.push(d/6,j*SEGM/6);
      const n=.9+Math.sin(j*.17+c*2.3)*.07+Math.sin(j*.043+c)*.08,dirt=c===0?.8:1;col.push(n*dirt,n*dirt,n*dirt*(c===0?.92:1));
      if(k&&c){const q=k*C+c,w=(k-1)*C+c;sd<0?idx.push(w-1,q-1,w,q-1,q,w):idx.push(w-1,w,q-1,q-1,w,q)}}));
    const g=keep(new T.BufferGeometry());g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();
    if(g.attributes.normal.getY(C*8+1)<0){for(let i=0;i<idx.length;i+=3)[idx[i],idx[i+1]]=[idx[i+1],idx[i]];g.setIndex(idx);g.computeVertexNormals()}
    const m=new T.Mesh(g,grassMats[sd<0?0:1]);m.receiveShadow=true;scene.add(m);terrain.push(m)}
  const ground=new T.Mesh(keep(new T.PlaneGeometry(6000,6000)),keep(new T.MeshStandardMaterial({color:hex(th.dark.grass).multiplyScalar(.8),roughness:1})));ground.rotation.x=-Math.PI/2;ground.position.y=minY-3;scene.add(ground);

  // Defensas laterais
  const BW=2.6*HW;
  const barrierTex=(()=>{const c=cv(64,64),x=c.getContext('2d');
    if(night){x.fillStyle='#16131c';x.fillRect(0,0,64,64);x.fillStyle='#ff2d75';x.fillRect(0,4,64,5);x.fillStyle='#29d3ff';x.fillRect(0,52,64,3)}
    else{x.fillStyle='#8d939c';x.fillRect(0,0,64,64);x.fillStyle='#c9ced6';x.fillRect(0,14,64,14);x.fillStyle='#5b6068';x.fillRect(0,36,64,6);x.fillStyle='#3a3d44';x.fillRect(28,0,6,64)}
    return tex(c,{repeat:true})})();
  const barMat=keep(new T.MeshStandardMaterial({map:barrierTex,roughness:.5,metalness:night?.1:.6,side:T.DoubleSide,emissive:night?0xffffff:0x000000,emissiveMap:night?barrierTex:null,emissiveIntensity:night?.9:0}));
  for(const sd of [-1,1]){const g=ribbon((j,a,b)=>{pt(j,sd*BW,0,a);pt(j,sd*BW,1.05,b);},3,{vFn:j=>j*SEGM/3});
    // ribbon vertical: u vai do chão ao topo; trocamos u↔v para a textura correr ao longo da pista
    const uv=g.attributes.uv;for(let k=0;k<uv.count;k++){const u=uv.getX(k),v=uv.getY(k);uv.setXY(k,v,u)}uv.needsUpdate=true;
    scene.add(new T.Mesh(g,barMat))}

  // Linha de largada (no início e na cópia após a última volta)
  const startMat=keep(new T.MeshStandardMaterial({map:checkerTex,roughness:.6,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}));
  for(const j of [PRE,PRE+N]){if(j>=TOT)continue;const a=pt(j,0,.03),m=new T.Mesh(keep(new T.PlaneGeometry(HW*2,1.6)),startMat);m.rotation.set(-Math.PI/2,-H[j],0,'YXZ');m.position.set(a[0],a[1],a[2]);scene.add(m)}

  /* ───── céu, horizonte e luzes ───── */
  const skyMat=keep(new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{top:{value:hex(th.sky[0])},mid:{value:hex(th.sky[1])},bot:{value:hex(th.sky[2])},fogc:{value:fogCol}},
    vertexShader:'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform vec3 top,mid,bot,fogc;varying vec3 vP;void main(){float h=vP.y;vec3 c=h>.18?mix(mid,top,smoothstep(.18,.75,h)):mix(bot,mid,smoothstep(-.02,.18,h));c=mix(c,fogc,smoothstep(.06,-.08,h)*.85);gl_FragColor=vec4(c,1.);}'}));
  const sky=new T.Mesh(keep(new T.SphereGeometry(2600,32,16)),skyMat);sky.renderOrder=-10;scene.add(sky);
  const layerMeshes=[];
  if(o.layers){for(const [img,rad,rep,k] of [[o.layers.far,2300,5,0],[o.layers.near,1900,7,1]]){const t=tex(img,{repeat:true});t.wrapT=T.ClampToEdgeWrapping;t.repeat.set(rep,1);const circ=2*Math.PI*rad,hgt=circ/rep*img.height/img.width;
    const m=new T.Mesh(keep(new T.CylinderGeometry(rad,rad,hgt,64,1,true)),keep(new T.MeshBasicMaterial({map:keep(t),transparent:true,side:T.BackSide,fog:false,depthWrite:false,color:k?0xbbbbbb:0xffffff})));m.renderOrder=-9+k;m.userData.h=hgt;scene.add(m);layerMeshes.push(m)}}
  const hemi=new T.HemisphereLight(hex(th.sky[1]).lerp(new T.Color(0xffffff),.5),hex(th.dark.grass),night?.55:1.05);scene.add(hemi);
  const sun=new T.DirectionalLight(night?0x9fb4ff:themeId==='serra'?0xffc89a:0xffd2a8,night?.9:2.6);
  sun.castShadow=!low;sun.shadow.mapSize.set(2048,2048);const sc=sun.shadow.camera;sc.left=-26;sc.right=26;sc.top=26;sc.bottom=-26;sc.near=1;sc.far=140;sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;
  scene.add(sun,sun.target);
  const sunDir=new T.Vector3(night?.3:-.55,night?.9:.55,night?.2:-.6).normalize();

  /* ───── cenário 3D ───── */
  const glowTex=keep(tex(radial('rgba(255,236,190,1)','rgba(255,190,110,.55)','rgba(255,160,80,0)')));
  const coldGlowTex=keep(tex(radial('rgba(220,245,255,1)','rgba(140,200,255,.5)','rgba(80,140,255,0)')));
  const items={lamp:[],pine:[],palm:[],rock:[],bld:new Map(),cone:[],plane:new Map()};
  const isIn=(arr,img)=>Array.isArray(arr)&&arr.includes(img);
  const pads=[];
  for(let i=-PRE;i<N+POST;i++){
    const seg=segAt(i);if(seg.pad&&i>=0&&i<N)pads.push({j:PRE+i,x:seg.pad.x});if(!seg.sprites.length)continue;
    for(const s of seg.sprites){const j=PRE+i,base={j,x:s.offset,w:s.w,img:s.img};
      if(s.img===SPR.lampWarm||s.img===SPR.lampCold)items.lamp.push({...base,warm:s.img===SPR.lampWarm});
      else if(isIn(SPR.pines,s.img))items.pine.push(base);
      else if(s.img===SPR.palm)items.palm.push(base);
      else if(isIn(SPR.rocks,s.img))items.rock.push(base);
      else if(isIn(SPR.buildings,s.img)){if(!items.bld.has(s.img))items.bld.set(s.img,[]);items.bld.get(s.img).push(base)}
      else if(s.img===SPR.cone)items.cone.push(base);
      else{if(!items.plane.has(s.img))items.plane.set(s.img,[]);items.plane.get(s.img).push(base)}
    }
  }
  // Cenário simples de reserva: aparece só até o cenário detalhado carregar (ou se ele falhar).
  const spare=new T.Group();scene.add(spare);let old=null;
  const M4=new T.Matrix4(),Q=new T.Quaternion(),V=new T.Vector3(),Sc=new T.Vector3(),E=new T.Euler(0,0,0,'YXZ');
  const place=(it,lift=0)=>{const a=pt(it.j,it.x*HW,lift);return V.set(a[0],a[1],a[2])};
  function instanced(geo,mat,list,fn,{shadow=false}={}){if(!list.length)return null;const m=new T.InstancedMesh(keep(geo),mat,list.length);list.forEach((it,k)=>{fn(it,k);m.setMatrixAt(k,M4.compose(V,Q,Sc))});m.instanceMatrix.needsUpdate=true;m.castShadow=shadow;m.receiveShadow=!shadow;m.frustumCulled=false;(old||scene).add(m);return m}
  // placas de turbo: setas brilhando no asfalto
  let padMat=null;
  if(pads.length){
    padMat=keep(new T.MeshBasicMaterial({color:0x35dcff,transparent:true,opacity:.85,depthWrite:false}));
    const sh=new T.Shape();sh.moveTo(0,1.1);sh.lineTo(1.2,-.2);sh.lineTo(.55,-.2);sh.lineTo(0,.45);sh.lineTo(-.55,-.2);sh.lineTo(-1.2,-.2);sh.closePath();
    const g=new T.ShapeGeometry(sh);g.rotateX(-Math.PI/2);
    instanced(g,padMat,pads,it=>{place(it,.05);E.set(0,-H[it.j],0);Q.setFromEuler(E);Sc.set(1.1,1,1.1)});
  }
  // Cenário de autódromo (Kenney Racing Kit, CC0): pórtico de largada, arquibancadas, torres, tendas e boxes.
  // Carrega depois da pista, sem travar o início; cada modelo vira um InstancedMesh com cores por vértice.
  let gone=false;
  fetch('/assets/models/race/kenney-racing.json?v=20261214-01').then(r=>r.json()).then(K=>{
    if(gone)return;
    const mat=keep(new T.MeshStandardMaterial({vertexColors:true,roughness:.75,metalness:.05}));
    const geo={};const G=name=>{if(geo[name])return geo[name];const parts=K[name];if(!parts)return null;let nv=0,ni=0;for(const g of parts){nv+=g.p.length/3;ni+=g.i.length}
      const pos=new Float32Array(nv*3),nor=new Float32Array(nv*3),col=new Float32Array(nv*3),idx=new Uint32Array(ni);let o=0,oi=0;
      for(const g of parts){const base=o/3;pos.set(g.p,o);nor.set(g.n,o);for(let k=0;k<g.p.length;k+=3){col[o+k]=g.c[0];col[o+k+1]=g.c[1];col[o+k+2]=g.c[2]}for(const i of g.i)idx[oi++]=i+base;o+=g.p.length}
      const bg=new T.BufferGeometry();bg.setAttribute('position',new T.BufferAttribute(pos,3));bg.setAttribute('normal',new T.BufferAttribute(nor,3));bg.setAttribute('color',new T.BufferAttribute(col,3));bg.setIndex(new T.BufferAttribute(idx,1));
      bg.computeBoundingBox();const bb=bg.boundingBox;bg.translate(-(bb.min.x+bb.max.x)/2,-bb.min.y,-(bb.min.z+bb.max.z)/2);return geo[name]=bg};
    const list={};const put=(name,i,lat,sc,rot=0)=>{if(i<-PRE+2||i>N+POST-2)return;(list[name]||(list[name]=[])).push({j:PRE+i,lat,s:sc,rot:rot+(lat===0?0:lat<0?Math.PI/2:-Math.PI/2)})};
    const per=m=>Math.max(1,Math.round(m/SEGM));
    const side=HW+(night?4.5:7);
    // largada
    put('overheadLights',per(12)+26,0,(2*HW+5)/1.26);
    for(let i=-per(30);i<per(70);i+=per(10.5)){put('grandStandCovered',i,-side-3,10);if(i<per(25))put('grandStandAwning',i,side+3,10)}
    for(let i=per(80);i<per(120);i+=per(17))put('tentLong',i,side+4,8);
    for(let i=per(78);i<per(110);i+=per(9.5))put(i%2?'pitsGarage':'pitsOffice',i,-side-2,9.5);
    // ao longo da pista: torres e bandeiras nas saídas de curva, arquibancadas em algumas retas
    let run=0,lastBig=0,k=0;
    for(let i=per(140);i<N-per(40);i++){const c=segs[i].curve,pc=segs[i-1].curve;run=Math.abs(c)<.4?run+1:0;
      if(Math.abs(pc)>=.4&&Math.abs(c)<.4){const sd=pc>0?-1:1;put(k++%2?'bannerTowerRed':'bannerTowerGreen',i+per(6),sd*side,7);put(k%2?'flagRed':'flagGreen',i+per(14),sd*(side-1),5)}
      if(run===per(60)&&i-lastBig>per(400)){lastBig=i;const sd=k++%2?1:-1;for(let q=0;q<4;q++)put('grandStandCovered',i-per(40)+q*per(10.5),sd*(side+3),10);put('tentClosedLong',i,-sd*(side+3),8)}
      if(!night&&i%per(90)===0)put(i%2?'treeLarge':'treeSmall',i,(i%3?1:-1)*(side+10),9)}
    if(kit)return;old=spare;for(const [name,arr] of Object.entries(list)){const g=G(name);if(!g)continue;
      const m=instanced(g,mat,arr,it=>{const a=pt(it.j,it.lat,0);V.set(a[0],a[1],a[2]);E.set(0,-H[it.j]+it.rot,0);Q.setFromEuler(E);Sc.setScalar(it.s)},{shadow:!low});
      if(m)m.receiveShadow=!low}
    old=null;
  }).catch(e=>console.warn('[racing] cenário',e));
  // Postes. À noite os mais próximos da câmera acendem luzes de verdade (um conjunto pequeno de
  // PointLights reaproveitado a cada quadro), iluminando asfalto, carros e calçada.
  const lampHeads=[],lampLights=[];
  if(night){for(let k=0;k<(low?3:7);k++){const l=new T.PointLight(0xffd9a0,0,34,1.6);l.castShadow=false;scene.add(l);lampLights.push(l)}}
  if(items.lamp.length){
    old=spare;const poleMat=keep(new T.MeshStandardMaterial({color:0x2a2a33,roughness:.5,metalness:.7}));
    instanced(new T.CylinderGeometry(.09,.13,8,8).translate(0,4,0),poleMat,items.lamp,it=>{place(it);E.set(0,-H[it.j],0);Q.setFromEuler(E);Sc.set(1,1,1)},{shadow:true});
    const armG=new T.BoxGeometry(2.2,.12,.12).translate(1.1,0,0);
    instanced(armG,poleMat,items.lamp,it=>{place(it,7.9);E.set(0,-H[it.j]+(it.x>0?Math.PI:0),0);Q.setFromEuler(E);Sc.set(1,1,1)});
    const headMat=keep(new T.MeshStandardMaterial({color:0x222222,emissive:0xffe2a8,emissiveIntensity:night?3:1.2}));
    instanced(new T.BoxGeometry(.8,.12,.35),headMat,items.lamp,it=>{place(it,7.82);const off=(it.x>0?-1:1)*1.9;V.x+=Math.cos(H[it.j])*off;V.z+=Math.sin(H[it.j])*off;E.set(0,-H[it.j],0);Q.setFromEuler(E);Sc.set(1,1,1)});
    old=null;// brilho + poça de luz no chão (luz falsa, barata)
    const glowPos=[];const poolList=[];
    for(const it of items.lamp){place(it,7.7);const off=(it.x>0?-1:1)*1.9;glowPos.push(V.x+Math.cos(H[it.j])*off,V.y,V.z+Math.sin(H[it.j])*off);poolList.push({...it,x:it.x+(it.x>0?-1.9:1.9)/HW})}
    for(let k=0;k<items.lamp.length;k++)lampHeads.push({x:glowPos[k*3],y:glowPos[k*3+1],z:glowPos[k*3+2],j:items.lamp[k].j,warm:items.lamp[k].warm});
    const gg=keep(new T.BufferGeometry());gg.setAttribute('position',new T.Float32BufferAttribute(glowPos,3));
    scene.add(new T.Points(gg,keep(new T.PointsMaterial({map:items.lamp[0].warm?glowTex:coldGlowTex,size:night?5.5:3,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:true}))));
    if(night){const poolMat=keep(new T.MeshBasicMaterial({map:glowTex,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.33,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}));
      instanced(new T.PlaneGeometry(9,9).rotateX(-Math.PI/2),poolMat,poolList,it=>{place(it,.05);Q.identity();Sc.set(1,1,1)})}
  }
  old=spare;
  // Pinheiros (3 cones + tronco)
  if(items.pine.length){
    const trunk=keep(new T.MeshStandardMaterial({color:0x3b2816,roughness:1}));
    const leaf=keep(new T.MeshStandardMaterial({color:0x1d4428,roughness:.95,flatShading:true}));
    const sz=it=>clamp(it.w*SX*1.5,3.2,7.5);
    instanced(new T.CylinderGeometry(.18,.28,2.2,6).translate(0,1.1,0),trunk,items.pine,it=>{place(it);Q.identity();const s=sz(it)/4;Sc.set(s,s,s)});
    const cones=[[0,2.0,2.4,3.2],[0,3.6,1.9,2.8],[0,5.0,1.3,2.4]].map(([_,y,r,h])=>new T.ConeGeometry(r,h,7).translate(0,y+h/2-.4,0));
    const merged=mergeGeos(cones);
    instanced(merged,leaf,items.pine,(it,k)=>{place(it);E.set(0,k*1.7,0);Q.setFromEuler(E);const s=sz(it)/4;Sc.set(s,s*(1+((k*37)%10)/40),s)},{shadow:true});
  }
  // Pedras
  if(items.rock.length){const rm=keep(new T.MeshStandardMaterial({color:0x6a666e,roughness:.9,flatShading:true}));
    instanced(new T.DodecahedronGeometry(1,0),rm,items.rock,(it,k)=>{place(it,.4);E.set(k,k*2.3,k*.7);Q.setFromEuler(E);const s=clamp(it.w*SX*.7,1,2.4);Sc.set(s*1.3,s*.8,s)},{shadow:true})}
  old=null;
  // Cones de trânsito
  if(items.cone.length){const cm=keep(new T.MeshStandardMaterial({color:0xff6a13,roughness:.6}));
    instanced(new T.ConeGeometry(.28,.75,12).translate(0,.375,0),cm,items.cone,it=>{place(it);Q.identity();Sc.set(1,1,1)},{shadow:true})}
  old=spare;
  // Prédios com janelas (a textura gerada vira as fachadas)
  for(const [img,list] of items.bld){const t=keep(tex(img,{aniso}));
    const mat=keep(new T.MeshStandardMaterial({map:t,emissiveMap:t,emissive:0xffffff,emissiveIntensity:night?.85:.15,roughness:.8}));
    const w0=1,h0=img.height/img.width;
    instanced(new T.BoxGeometry(1,h0,1).translate(0,h0/2,0),mat,list,(it,k)=>{place(it,-.2);E.set(0,-H[it.j],0);Q.setFromEuler(E);const w=it.w*SX*1.1;Sc.set(w,w,w*(.8+(k%3)*.2))})}
  // Palmeiras: dois planos cruzados com a arte gerada
  if(items.palm.length){const t=keep(tex(SPR.palm,{aniso}));const mat=keep(new T.MeshStandardMaterial({map:t,alphaTest:.5,side:T.DoubleSide,roughness:.9}));
    const ph=SPR.palm.height/SPR.palm.width;const g=mergeGeos([new T.PlaneGeometry(1,ph).translate(0,ph/2,0),new T.PlaneGeometry(1,ph).rotateY(Math.PI/2).translate(0,ph/2,0)]);
    instanced(g,mat,items.palm,(it,k)=>{place(it);E.set(0,k*.9,0);Q.setFromEuler(E);const s=it.w*SX*2.2;Sc.set(s,s,s)},{shadow:true})}
  // Placas, setas, pórtico, cabanas: planos com a arte, virados para quem chega
  for(const [img,list] of items.plane){const t=keep(tex(img,{aniso}));const glow=img===SPR.bbGremory||img===SPR.bbCharlotte||img===SPR.bbRupias||img===SPR.bbNitro||img===SPR.gantry;
    const mat=keep(new T.MeshStandardMaterial({map:t,alphaTest:.4,side:T.DoubleSide,roughness:.6,emissive:glow?0xffffff:0x000000,emissiveMap:glow?t:null,emissiveIntensity:glow?(night?1:.35):0}));
    const ph=img.height/img.width;
    instanced(new T.PlaneGeometry(1,ph).translate(0,ph/2,0),mat,list,it=>{place(it);E.set(0,-H[it.j],0);Q.setFromEuler(E);const s=it.w*SX*(img===SPR.gantry?1.02:1.25);Sc.set(s,s,s)},{shadow:true})}

  /* ───── detalhes extras do cenário ───── */
  old=null;let seaMesh=null;
  const rnd=(()=>{let a=(N*9301+49297)>>>0;return()=>{a=(a*1664525+1013904223)>>>0;return a/4294967296}})();
  // Asfalto molhado na cidade à noite: reflete as luzes.
  if(night){roadMat.roughness=.7;roadMat.metalness=.18;roadMat.envMapIntensity=1.4}
  // Olhos de gato nas faixas (brilham com os faróis)
  {const list=[];for(let j=0;j<=TOT;j+=8)for(const u of [-1/3,1/3])list.push({j,x:u});
    const m=keep(new T.MeshStandardMaterial({color:0xffffff,emissive:night?0xffd27a:0xffe7b0,emissiveIntensity:night?2.2:.6}));
    instanced(new T.BoxGeometry(.16,.05,.26),m,list,it=>{place(it,.03);E.set(0,-H[it.j],0);Q.setFromEuler(E);Sc.set(1,1,1)})}
  // Céu: estrelas à noite, sol e nuvens de dia
  const clouds=[];
  if(night){const pos=[];for(let i=0;i<900;i++){const a=rnd()*Math.PI*2,e=.08+rnd()*.9,r=2400;pos.push(Math.cos(a)*Math.cos(e)*r,Math.sin(e)*r,Math.sin(a)*Math.cos(e)*r)}
    const g=keep(new T.BufferGeometry());g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    const stars=new T.Points(g,keep(new T.PointsMaterial({color:0xffffff,size:2.2,sizeAttenuation:false,fog:false,transparent:true,opacity:.8,depthWrite:false})));stars.renderOrder=-9.5;sky.add(stars)}
  else{
    const cloudTex=(()=>{const c=cv(256,128),x=c.getContext('2d');for(let i=0;i<14;i++){const g=x.createRadialGradient(0,0,0,0,0,1);const px=40+rnd()*176,py=50+rnd()*40,r=24+rnd()*34;const gg=x.createRadialGradient(px,py,0,px,py,r);gg.addColorStop(0,'rgba(255,255,255,.9)');gg.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=gg;x.fillRect(0,0,256,128)}return keep(tex(c))})();
    const tint=hex(th.sky[2]).lerp(new T.Color(0xffffff),.45);
    for(let i=0;i<14;i++){const s=new T.Sprite(new T.SpriteMaterial({map:cloudTex,color:tint,fog:false,depthWrite:false,transparent:true,opacity:.55+rnd()*.3}));const a=rnd()*Math.PI*2,e=.1+rnd()*.22,r=2200;s.position.set(Math.cos(a)*r,Math.sin(e)*r,Math.sin(a)*r);const k=500+rnd()*500;s.scale.set(k,k*.45,1);s.renderOrder=-9.3;sky.add(s);clouds.push(s)}
  }
  old=spare;
  // Arquibancada com torcida e bandeiras na largada
  {const stands=[];for(const j0 of [PRE,PRE+N])for(let k=-18;k<=18;k+=6)if(j0+k>=0&&j0+k<=TOT)for(const sd of [-1,1])stands.push({j:j0+k,x:sd*(BW/HW+.55),sd});
    const standMat=keep(new T.MeshStandardMaterial({color:0x4a4f5a,roughness:.8,metalness:.3}));
    instanced(new T.BoxGeometry(1,1,1),standMat,stands,it=>{place(it,0);E.set(0,-H[it.j],0);Q.setFromEuler(E);Sc.set(3.6,3,9.2);V.y+=1.5;V.x+=Math.cos(H[it.j])*it.sd*1.8;V.z+=Math.sin(H[it.j])*it.sd*1.8},{shadow:true});
    const crowd=[];for(const st of stands)for(let row=0;row<3;row++)for(let c=0;c<7;c++)crowd.push({...st,row,c,col:rnd()});
    const cm=keep(new T.MeshStandardMaterial({roughness:.9}));
    const crowdMesh=instanced(new T.SphereGeometry(.26,6,5),cm,crowd,it=>{place(it,0);const h=H[it.j],out=it.sd*(.6+it.row*1.1);V.x+=Math.cos(h)*out-Math.sin(h)*(it.c-3)*1.25;V.z+=Math.sin(h)*out+Math.cos(h)*(it.c-3)*1.25;V.y+=3.25+it.row*.55;Q.identity();Sc.set(1,1.25,1)});
    if(crowdMesh){const pal=[0xd5455f,0xefc982,0x66e8e0,0xf4f4f6,0x3b6fd8,0x8fd16a,0xb363ff,0xff8a3c];crowd.forEach((it,k)=>crowdMesh.setColorAt(k,new T.Color(pal[Math.floor(it.col*pal.length)])));crowdMesh.instanceColor.needsUpdate=true}
    const flagTex=(()=>{const c=cv(64,40),x=c.getContext('2d');for(let i=0;i<8;i++)for(let k=0;k<5;k++){x.fillStyle=(i+k)%2?'#111':'#f4f4f4';x.fillRect(i*8,k*8,8,8)}return keep(tex(c,{nearest:true}))})();
    const flags=stands.filter((_,i)=>i%2===0);
    instanced(new T.CylinderGeometry(.05,.05,3,6).translate(0,1.5,0),standMat,flags,it=>{place(it,0);const h=H[it.j];V.x+=Math.cos(h)*it.sd*.2;V.z+=Math.sin(h)*it.sd*.2;V.y+=4.6;Q.identity();Sc.set(1,1,1)});
    instanced(new T.PlaneGeometry(1.4,.9).translate(.7,2.6,0),keep(new T.MeshStandardMaterial({map:flagTex,side:T.DoubleSide})),flags,it=>{place(it,0);const h=H[it.j];V.x+=Math.cos(h)*it.sd*.2;V.z+=Math.sin(h)*it.sd*.2;V.y+=4.6;E.set(0,-h+Math.PI/2,0);Q.setFromEuler(E);Sc.set(1,1,1)})}
  old=null;
  // Meio-fio de concreto (face vertical + quina) e sarjeta escura entre a pista e a calçada.
  function addCurbs(hgt,at){
    const curbTex=(()=>{const c=cv(64,128),x=c.getContext('2d');noise(x,64,128,'#a7a6a2',.25,1500);x.fillStyle='rgba(0,0,0,.35)';x.fillRect(0,126,64,2);x.fillStyle='rgba(0,0,0,.18)';x.fillRect(0,0,64,10);return keep(tex(c,{repeat:true,aniso}))})();
    const cm=keep(new T.MeshStandardMaterial({map:curbTex,color:night?0x77757e:0xffffff,roughness:.85}));
    const gm=keep(new T.MeshStandardMaterial({color:hex(th.light.road).multiplyScalar(.7),roughness:.75,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
    for(const sd of [-1,1]){
      scene.add(new T.Mesh(ribbon((j,a,b)=>{if(sd<0){pt(j,-at,.012,a);pt(j,-HW-rw,.012,b)}else{pt(j,HW+rw,.012,a);pt(j,at,.012,b)}},6,{step:2}),gm));
      const face=ribbon((j,a,b)=>{pt(j,sd*at,0,a);pt(j,sd*at,hgt,b)},1.2,{step:2});
      const uv=face.attributes.uv;for(let k=0;k<uv.count;k++){const u=uv.getX(k),v=uv.getY(k);uv.setXY(k,v,u)}uv.needsUpdate=true;
      const fm=new T.Mesh(face,cm);fm.material.side=T.DoubleSide;scene.add(fm);
      scene.add(new T.Mesh(ribbon((j,a,b)=>{if(sd<0){pt(j,-at-.18,hgt+.004,a);pt(j,-at,hgt+.004,b)}else{pt(j,at,hgt+.004,a);pt(j,at+.18,hgt+.004,b)}},2,{step:2}),cm));
    }
  }
  if(themeId==='neon'){
    // Calçadas e meio-fio entre a pista e as defensas
    const sideTex=(()=>{const c=cv(128,128),x=c.getContext('2d');noise(x,128,128,'#2c2a33',.2,2500);x.strokeStyle='rgba(0,0,0,.35)';x.lineWidth=2;for(let i=0;i<=128;i+=32){x.beginPath();x.moveTo(i,0);x.lineTo(i,128);x.stroke();x.beginPath();x.moveTo(0,i);x.lineTo(128,i);x.stroke()}return keep(tex(c,{repeat:true,aniso}))})();
    const sm=keep(new T.MeshStandardMaterial({map:sideTex,roughness:.6,metalness:.2}));
    for(const sd of [-1,1])scene.add(new T.Mesh(ribbon((j,a,b)=>{if(sd<0){pt(j,-BW+.2,.16,a);pt(j,-HW-rw-.4,.16,b)}else{pt(j,HW+rw+.4,.16,a);pt(j,BW-.2,.16,b)}},4,{uL:0,uR:3,step:2}),sm));
    addCurbs(.16,HW+rw+.4);
    // Letreiros neon nas fachadas
    old=spare;
    const signCols=[0xff2d75,0x29d3ff,0xefc982,0x9f6bff,0x5fe3a8];const signs=[];
    for(const [,list] of items.bld)for(const it of list)if(rnd()<.55)signs.push({...it,col:signCols[Math.floor(rnd()*signCols.length)],h:6+rnd()*14,sw:1.5+rnd()*3});
    const sgm=keep(new T.MeshBasicMaterial({color:0xffffff,toneMapped:false}));
    const signMesh=instanced(new T.BoxGeometry(1,1,.15),sgm,signs,it=>{place(it,0);const h=H[it.j],toRoad=it.x>0?-1:1,off=it.w*SX*1.1*.5+.12;V.x+=Math.cos(h)*toRoad*off;V.z+=Math.sin(h)*toRoad*off;V.y+=it.h;E.set(0,-h+Math.PI/2,0);Q.setFromEuler(E);Sc.set(it.sw,.55,1)});
    if(signMesh){signs.forEach((it,k)=>signMesh.setColorAt(k,new T.Color(it.col)));signMesh.instanceColor.needsUpdate=true}
    old=null;
    // Viadutos atravessando a pista
    const overs=[];for(let j=PRE+90;j<TOT-30;j+=280)overs.push({j,x:0});
    const om=keep(new T.MeshStandardMaterial({color:0x2a2833,roughness:.7,metalness:.3}));
    instanced(new T.BoxGeometry(1,1,1),om,overs,it=>{place(it,9);E.set(0,-H[it.j],0);Q.setFromEuler(E);Sc.set(BW*2+8,1.4,9)},{shadow:true});
    const pillars=[];for(const o of overs)for(const sd of [-1,1])pillars.push({j:o.j,x:sd*(BW/HW+.4)});
    instanced(new T.BoxGeometry(1.4,9,2.2).translate(0,4.5,0),om,pillars,it=>{place(it,0);E.set(0,-H[it.j],0);Q.setFromEuler(E);Sc.set(1,1,1)},{shadow:true});
    const ostrip=keep(new T.MeshStandardMaterial({color:0x111111,emissive:0xff2d75,emissiveIntensity:2.5}));
    instanced(new T.BoxGeometry(1,.18,.1),ostrip,overs,it=>{place(it,8.4);const h=H[it.j];V.x-=Math.sin(h)*4.56;V.z+=Math.cos(h)*4.56;E.set(0,-h,0);Q.setFromEuler(E);Sc.set(BW*2+8,1,1)});
  }
  if(themeId==='serra'){
    // Arbustos e paredões de pedra
    old=spare;const bush=[];for(let j=4;j<TOT;j+=3)for(const sd of [-1,1])if(rnd()<.55)bush.push({j,x:sd*(1.3+rnd()*1.3),s:.6+rnd()*.9});
    instanced(new T.IcosahedronGeometry(1,0),keep(new T.MeshStandardMaterial({color:0x2d5a2a,roughness:1,flatShading:true})),bush,(it,k)=>{place(it,.2);E.set(k,k*1.3,0);Q.setFromEuler(E);Sc.set(it.s*1.3,it.s*.8,it.s*1.3)},{shadow:true});
    const cliffs=[];for(let j=10;j<TOT;j+=14)if(rnd()<.6){const sd=rnd()<.5?-1:1;cliffs.push({j,x:sd*(BW/HW+1.2+rnd()*1.5),s:4+rnd()*7})}
    instanced(new T.DodecahedronGeometry(1,1),keep(new T.MeshStandardMaterial({color:0x6b5f62,roughness:.95,flatShading:true})),cliffs,(it,k)=>{place(it,-1);E.set(k*.3,k,k*.2);Q.setFromEuler(E);Sc.set(it.s*1.4,it.s,it.s*1.6)},{shadow:true});old=null;
  }
  if(themeId==='orla'){
    // Mar com ondas de um lado e guarda-sóis na areia
    const seaTex=(()=>{const c=cv(256,256),x=c.getContext('2d');const g=x.createLinearGradient(0,0,0,256);g.addColorStop(0,'#3d5f8a');g.addColorStop(1,'#2b4a73');x.fillStyle=g;x.fillRect(0,0,256,256);x.strokeStyle='rgba(255,230,200,.35)';x.lineWidth=2;for(let i=0;i<40;i++){const y=rnd()*256,xx=rnd()*256;x.beginPath();x.moveTo(xx,y);x.quadraticCurveTo(xx+12,y-4,xx+26,y);x.stroke()}return keep(tex(c,{repeat:true,aniso}))})();
    seaTex.repeat.set(60,60);
    const sea=new T.Mesh(keep(new T.PlaneGeometry(6000,6000)),keep(new T.MeshStandardMaterial({map:seaTex,roughness:.15,metalness:.6,envMapIntensity:1.2,transparent:true,opacity:.96})));sea.rotation.x=-Math.PI/2;sea.position.y=minY-1.2;scene.add(sea);seaMesh=sea;
    ground.visible=false;
    // calçadão de pedras portuguesas em ondas (lado da praia) + meio-fio
    const waveTex=(()=>{const c=cv(256,256),x=c.getContext('2d');x.fillStyle='#ece6da';x.fillRect(0,0,256,256);x.fillStyle='#2a2a2e';
      for(let y=-64;y<320;y+=64){x.beginPath();for(let i=0;i<=256;i+=4)x.lineTo(i,y+Math.sin(i/256*Math.PI*2)*18);for(let i=256;i>=0;i-=4)x.lineTo(i,y+26+Math.sin(i/256*Math.PI*2)*18);x.closePath();x.fill()}
      const d=x.getImageData(0,0,256,256);for(let i=0;i<d.data.length;i+=4){const n=(Math.random()-.5)*26;d.data[i]+=n;d.data[i+1]+=n;d.data[i+2]+=n}x.putImageData(d,0,0);
      x.strokeStyle='rgba(0,0,0,.18)';for(let i=0;i<256;i+=8){x.beginPath();x.moveTo(i,0);x.lineTo(i,256);x.stroke();x.beginPath();x.moveTo(0,i);x.lineTo(256,i);x.stroke()}return keep(tex(c,{repeat:true,aniso}))})();
    const wm=keep(new T.MeshStandardMaterial({map:waveTex,roughness:.8}));
    scene.add(new T.Mesh(ribbon((j,a,b)=>{pt(j,-BW+.2,.16,a);pt(j,-HW-rw-.4,.16,b)},4,{uL:0,uR:1.2,step:2}),wm));
    addCurbs(.16,HW+rw+.4);
    old=spare;const ums=[];for(let j=20;j<TOT;j+=16)if(rnd()<.7)ums.push({j,x:-(1.5+rnd()*2.4),col:rnd()});
    const pole=keep(new T.MeshStandardMaterial({color:0xdddddd,roughness:.5}));
    instanced(new T.CylinderGeometry(.04,.04,2.4,6).translate(0,1.2,0),pole,ums,it=>{place(it);Q.identity();Sc.set(1,1,1)});
    const top=instanced(new T.ConeGeometry(1.5,.6,10,1,true).translate(0,2.5,0),keep(new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.7})),ums,(it,k)=>{place(it);E.set(0,k,.08);Q.setFromEuler(E);Sc.set(1,1,1)},{shadow:true});
    if(top){const pal=[0xff6b82,0xefc982,0x66e8e0,0xffffff,0xff8a3c];ums.forEach((it,k)=>top.setColorAt(k,new T.Color(pal[Math.floor(it.col*pal.length)])));top.instanceColor.needsUpdate=true}
    old=null;
  }

  /* ───── acabamento das pistas e leitura das curvas ───── */
  // Modelos repetidos usam instancing; não são criadas novas luzes por objeto.
  const roadsideMetal=keep(new T.MeshStandardMaterial({color:0x747b86,metalness:.65,roughness:.48}));
  const reflectorMat=keep(new T.MeshStandardMaterial({color:0xe3e9dc,emissive:night?0xcbd4bc:0x000000,emissiveIntensity:.55,roughness:.35}));
  const railPosts=[];
  for(let j=0;j<TOT;j+=low?18:12)for(const sd of [-1,1])railPosts.push({j,x:sd*BW/HW});
  instanced(new T.BoxGeometry(.13,.92,.16).translate(0,.46,0),roadsideMetal,railPosts,it=>{
    place(it);E.set(0,-H[it.j],0);Q.setFromEuler(E);Sc.set(1,1,1)
  });
  instanced(new T.BoxGeometry(.07,.09,.24),reflectorMat,railPosts,it=>{
    place(it,.81);E.set(0,-H[it.j],0);Q.setFromEuler(E);Sc.set(1,1,1)
  });

  // Distâncias medidas na geometria da pista, antes das curvas fechadas.
  const brakingMarkers=new Map([[80,[]],[50,[]],[25,[]]]),usedMarkers=new Set();
  for(let j=PRE+1;j<PRE+N;j++){
    const c=segAt(j-PRE).curve,previous=segAt(j-PRE-1).curve;
    if(Math.abs(c)<3.5||Math.abs(previous)>=3.5)continue;
    for(const [distance,list] of brakingMarkers){
      const before=j-Math.round(distance/SEGM),sd=c>0?-1:1,key=before+':'+sd;
      if(before<PRE||usedMarkers.has(key))continue;
      usedMarkers.add(key);list.push({j:before,x:sd*1.38});
    }
  }
  const markerPosts=[...brakingMarkers.values()].flat();
  instanced(new T.CylinderGeometry(.045,.045,1.9,6).translate(0,.95,0),roadsideMetal,markerPosts,it=>{
    place(it);Q.identity();Sc.set(1,1,1)
  });
  for(const [distance,list] of brakingMarkers){
    const canvas=cv(128,160),ctx=canvas.getContext('2d');
    ctx.fillStyle='#f1f3eb';ctx.fillRect(0,0,128,160);ctx.fillStyle='#161b22';ctx.fillRect(5,5,118,150);
    ctx.fillStyle='#fff';ctx.font='800 57px sans-serif';ctx.textAlign='center';ctx.fillText(String(distance),64,85);
    ctx.font='600 23px sans-serif';ctx.fillText('METROS',64,125);
    const material=keep(new T.MeshStandardMaterial({map:keep(tex(canvas,{aniso})),side:T.DoubleSide,roughness:.7}));
    instanced(new T.PlaneGeometry(.68,.86),material,list,it=>{
      place(it,1.72);E.set(0,-H[it.j],0);Q.setFromEuler(E);Sc.set(1,1,1)
    });
  }
  // Vagas da largada dão referência de escala e alinhamento aos pilotos.
  const gridMarks=[];
  for(const j0 of [PRE,PRE+N])for(let row=0;row<3;row++)for(const sd of [-1,1])
    if(j0-row*5-2>=0&&j0<TOT)gridMarks.push({j:j0-row*5-2,x:sd*.37});
  const gridMat=keep(new T.MeshBasicMaterial({color:0xe6e8dc,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}));
  for(const side of [-1,1])instanced(new T.BoxGeometry(.07,.018,2.6),gridMat,gridMarks,it=>{
    place(it,.028);V.x+=Math.cos(H[it.j])*side*1.05;V.z+=Math.sin(H[it.j])*side*1.05;
    E.set(0,-H[it.j],0);Q.setFromEuler(E);Sc.set(1,1,1)
  });
  instanced(new T.BoxGeometry(2.1,.018,.07),gridMat,gridMarks,it=>{
    place(it,.028);E.set(0,-H[it.j],0);Q.setFromEuler(E);Sc.set(1,1,1)
  });

  if(themeId==='neon'){
    // Fachadas ao nível da rua: vitrines, marquises e acessos.
    old=spare;const storefronts=[];
    for(const [,list] of items.bld)for(let i=0;i<list.length;i+=2)storefronts.push(list[i]);
    const shopGlass=keep(new T.MeshStandardMaterial({color:0x253744,metalness:.55,roughness:.15}));
    instanced(new T.BoxGeometry(.10,2.4,1),shopGlass,storefronts,it=>{
      place(it,1.3);const sd=it.x>0?-1:1,w=it.w*SX*1.1;
      V.x+=Math.cos(H[it.j])*sd*(w*.5+.08);V.z+=Math.sin(H[it.j])*sd*(w*.5+.08);
      E.set(0,-H[it.j],0);Q.setFromEuler(E);Sc.set(1,1,w*.72)
    });
    instanced(new T.BoxGeometry(1,.13,1),roadsideMetal,storefronts,it=>{
      place(it,2.8);const sd=it.x>0?-1:1,w=it.w*SX*1.1;
      V.x+=Math.cos(H[it.j])*sd*w*.52;V.z+=Math.sin(H[it.j])*sd*w*.52;
      E.set(0,-H[it.j],0);Q.setFromEuler(E);Sc.set(1.4,1,w*.82)
    });old=null;
  }
  if(themeId==='serra'){
    const guidePosts=[];
    for(let j=0;j<TOT;j+=18)for(const sd of [-1,1])guidePosts.push({j,x:sd*1.4});
    const white=keep(new T.MeshStandardMaterial({color:0xd8d8ce,roughness:.8}));
    instanced(new T.BoxGeometry(.12,.9,.13).translate(0,.45,0),white,guidePosts,it=>{
      place(it);E.set(0,-H[it.j],0);Q.setFromEuler(E);Sc.set(1,1,1)
    });
    instanced(new T.BoxGeometry(.135,.18,.14),reflectorMat,guidePosts,it=>{
      place(it,.72);E.set(0,-H[it.j],0);Q.setFromEuler(E);Sc.set(1,1,1)
    });
  }
  if(themeId==='orla'){
    const benches=[];
    for(let j=PRE+20;j<TOT;j+=70)benches.push({j,x:1.9});
    const wood=keep(new T.MeshStandardMaterial({color:0x9b6844,roughness:.85}));
    for(const lift of [.46,.91])instanced(new T.BoxGeometry(.40,.08,2),wood,benches,it=>{
      place(it,lift);E.set(0,-H[it.j],0);Q.setFromEuler(E);Sc.set(1,1,1)
    });
    for(const side of [-1,1])instanced(new T.BoxGeometry(.30,.45,.08),roadsideMetal,benches,it=>{
      place(it,.23);V.x-=Math.sin(H[it.j])*side*.72;V.z+=Math.cos(H[it.j])*side*.72;
      E.set(0,-H[it.j],0);Q.setFromEuler(E);Sc.set(1,1,1)
    });
  }


  /* ───── cenário detalhado (Blender) ───── */
  let kit=null,kitDone=false;const seaY=seaMesh?seaMesh.position.y:null;
  const near0=()=>{spare.visible=false;for(const m of spare.children)m.dispose?.();scene.remove(spare)};
  const ready=Promise.all([
    buildKit({scene,themeId,segs,N,PRE,POST,TOT,SEGM,HW,BW,H,pt,surf,items,low,night,keep,SPR,rnd,aniso,seaY,alive:()=>!gone}).then(k=>{if(k&&!gone){kit=k;near0()}}).catch(e=>console.warn('[racing] cenário detalhado',e)),
    buildSky(themeId,{renderer,sunDir,keep}).then(s=>{if(!s||gone)return;sky.material=s.mat;for(const c of clouds)sky.remove(c);for(const m of layerMeshes)scene.remove(m);
      scene.fog.color.copy(s.fog);scene.background=s.fog;scene.environment?.dispose?.();scene.environment=s.env;scene.environmentIntensity=1.5;renderer.toneMappingExposure=1.18;sun.color.setHex(s.sun);sun.intensity=s.power;hemi.intensity=.7;hemi.color.setHex(0xffffff)}).catch(e=>console.warn('[racing] céu',e)),
    groundTextures(themeId,low).then(g=>{if(!g||gone)return;for(const t of [g.a,g.b,g.c,g.nor])if(t){t.anisotropy=aniso;keep(t)}
      grassMats.forEach((m,k)=>{m.map=k&&themeId==='orla'?g.b:g.a;if(g.nor&&!(k&&themeId==='orla'))m.normalMap=g.nor;m.color.setHex(themeId==='orla'?(k?0xb4cf74:0xffe9c8):0xb9cc82);m.needsUpdate=true});
      if(ground.visible){ground.material.color.setHex(0x3c4a2a)}}).catch(e=>console.warn('[racing] chão',e))
  ]).then(()=>{kitDone=true});

  /* ───── marcas de pneu e faíscas ───── */
  const skidMat=keep(new T.MeshBasicMaterial({color:0x050505,transparent:true,opacity:.55,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-6}));
  const SKN=low?160:320,skid=new T.InstancedMesh(keep(new T.PlaneGeometry(.22,.9).rotateX(-Math.PI/2)),skidMat,SKN);skid.frustumCulled=false;skid.count=0;scene.add(skid);let skidK=0;
  function addSkid(x,y,z,h){M4.compose(V.set(x,y+.035,z),Q.setFromEuler(E.set(0,-h,0)),Sc.set(1,1,1));skid.setMatrixAt(skidK%SKN,M4);skidK++;skid.count=Math.min(SKN,skidK);skid.instanceMatrix.needsUpdate=true}
  const sparkMat=keep(new T.PointsMaterial({color:0xffd27a,size:.22,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  const SPN=60,sparkPos=new Float32Array(SPN*3),sparkVel=new Float32Array(SPN*3),sparkLife=new Float32Array(SPN);
  const sparkGeo=keep(new T.BufferGeometry());sparkGeo.setAttribute('position',new T.BufferAttribute(sparkPos,3));const sparks=new T.Points(sparkGeo,sparkMat);sparks.frustumCulled=false;scene.add(sparks);
  function burst(x,y,z){for(let i=0;i<SPN;i++){if(sparkLife[i]>0&&i%2)continue;sparkPos[i*3]=x;sparkPos[i*3+1]=y;sparkPos[i*3+2]=z;sparkVel[i*3]=(Math.random()-.5)*9;sparkVel[i*3+1]=2+Math.random()*5;sparkVel[i*3+2]=(Math.random()-.5)*9;sparkLife[i]=.4+Math.random()*.5}}
  function stepSparks(dt){let any=false;for(let i=0;i<SPN;i++){if(sparkLife[i]<=0){sparkPos[i*3+1]=-9999;continue}any=true;sparkLife[i]-=dt;sparkVel[i*3+1]-=18*dt;for(let k=0;k<3;k++)sparkPos[i*3+k]+=sparkVel[i*3+k]*dt}sparkGeo.attributes.position.needsUpdate=true;sparks.visible=any}

  /* ───── carros ───── */
  const cars=new Map();const flameTex=keep(tex(radial('rgba(235,250,255,1)','rgba(90,170,255,.8)','rgba(40,60,255,0)')));
  const smokeTex=keep(tex(radial('rgba(230,230,235,.55)','rgba(200,200,210,.25)','rgba(200,200,210,0)')));
  function tagSprite(name,remote){const c=cv(256,64),x=c.getContext('2d');x.font='800 30px system-ui,sans-serif';x.textAlign='center';x.textBaseline='middle';const w=Math.min(250,x.measureText(name).width+28);x.fillStyle='rgba(10,8,14,.72)';x.beginPath();x.roundRect?.(128-w/2,8,w,48,22);x.fill();x.fillStyle=remote?'#ffd1da':'#ffffff';x.fillText(name,128,33);const s=new T.Sprite(keep(new T.SpriteMaterial({map:keep(tex(c)),depthWrite:false,transparent:true})));s.scale.set(2.6,.65,1);return s}
  function releaseCar(c){
    scene.remove(c.root);
    C3.disposeCar(c.car);
    for(const flame of c.flames)for(const sprite of flame.children)sprite.material.dispose();
  }
  function carFor(id,model,look,name,isMe,remote){
    const key=model+(C3.glbVersion?.(model)||0)+'|'+JSON.stringify(look||{});let c=cars.get(id);
    if(c&&c.key===key)return c;
    if(c){releaseCar(c)}
    const built=C3.buildCar(model,look);const root=new T.Group();root.add(built.root);built.root.rotation.y=0;
    // flamas do nitro
    const flames=built.exhaust.map(()=>{const g=new T.Group();for(let k=0;k<3;k++){const s=new T.Sprite(new T.SpriteMaterial({map:flameTex,blending:T.AdditiveBlending,depthWrite:false,transparent:true}));s.visible=false;g.add(s)}root.add(g);return g});
    let tag=null;if(!isMe&&name){tag=tagSprite(name,remote);tag.position.set(0,2.05,0);root.add(tag)}
    let head=null;if(isMe&&night){head=new T.SpotLight(0xfff1d8,60,70,.42,.55,1.4);head.position.set(1.6,.8,0);head.target.position.set(18,0,0);root.add(head,head.target)}
    scene.add(root);
    c={id,key,look:look||{},root,car:built,flames,tag,spin:0,head};cars.set(id,c);return c}
  function placeCar(c,zU,x,{steer=0,drift=0,brake=false,boost=false,speed=0,bump=0,yaw:rel=null}){
    const ps=pose(zU,x);c.root.position.set(ps.x,ps.y,ps.z);
    // Carro aponta para onde está indo (yaw relativo à pista); no drift a traseira escapa um pouco mais.
    const r=rel==null?steer*.06:rel,pctS=clamp(speed/MAX_SPEED,0,1.2);
    c.root.rotation.set(0,Math.PI/2-ps.h-r-drift*.32,0,'YXZ');
    c.car.root.rotation.set(steer*.03*pctS+drift*.05,0,Math.atan(ps.slope)*.9);
    c.car.body.rotation.x=-steer*.045*pctS; // carroceria inclina para fora da curva
    c.car.body.rotation.z=(brake?.018:0)-(c.accelPitch||0);
    if(c.car.steer)for(const f of c.car.steer)f.rotation.y=-steer*.42;
    c.spin-=speed*SL/(c.car.spec.R||.32)/60;for(const w of c.car.wheels)w.rotation.y=c.spin*(w.rotation.x>0?1:-1);
    for(const m of c.car.tails)m.material.emissiveIntensity=brake?4.5:1.2;C3.animateNeon?.(c.car,c.look,performance.now()/1000);
    c.flames.forEach((g,k)=>{const ex=c.car.exhaust[k];g.children.forEach((s,i)=>{s.visible=boost;if(!boost)return;const f=.75+Math.random()*.5;s.position.set(ex.x-.18-i*.32*f,ex.y,ex.z);const sz=(.5-i*.12)*f;s.scale.set(sz,sz,sz)})});
    return ps}

  /* ───── fumaça ───── */
  const smoke=[];const smokeMat=keep(new T.SpriteMaterial({map:smokeTex,transparent:true,depthWrite:false,opacity:.8}));
  for(let i=0;i<(low?30:60);i++){const s=new T.Sprite(smokeMat.clone());s.visible=false;s.userData={life:0};scene.add(s);smoke.push(s)}
  let smokeK=0;
  function puff(x,y,z,vx,vz,size){const s=smoke[smokeK++%smoke.length];s.visible=true;s.position.set(x,y,z);s.userData={life:1,vx,vz,size};s.scale.set(size,size,size)}
  function stepSmoke(dt){for(const s of smoke){const u=s.userData;if(!s.visible)continue;u.life-=dt*1.3;if(u.life<=0){s.visible=false;continue}s.position.x+=u.vx*dt;s.position.z+=u.vz*dt;s.position.y+=dt*.8;const k=u.size*(1+(1-u.life)*2.6);s.scale.set(k,k,k);s.material.opacity=u.life*.55}}

  /* ───── câmera ───── */
  let lastBump=0;
  let camH=null,W=1,Hh=1,aspect=1,lastZ=null,camLift=0,fov=60,shakeT=0,driftUI=0;
  function resize(){const r=canvas.getBoundingClientRect();W=Math.max(320,r.width);Hh=Math.max(200,r.height);aspect=W/Hh;renderer.setSize(W,Hh,false);camera.aspect=aspect;camera.updateProjectionMatrix()}
  resize();

  // Qualidade automática: se o aparelho não aguentar, reduz resolução e sombras.
  let ema=1/60,slowT=0,pr=renderer.getPixelRatio();
  function adapt(dt){if(document.hidden||dt<=0||dt>.5)return;ema=lerp(ema,dt,.05);slowT=ema>1/38?slowT+dt:Math.max(0,slowT-dt*.5);
    if(slowT>2.5){slowT=0;if(renderer.shadowMap.enabled){renderer.shadowMap.enabled=false;sun.castShadow=false}else if(pr>.7){pr=Math.max(.7,pr-.2);renderer.setPixelRatio(pr);resize()}}}
  function render(dt){
    adapt(dt);
    if(padMat){const t=performance.now()/1000;padMat.color.setHSL(.53,1,.55+Math.sin(t*8)*.12)}
    const p=race.p,me=race.me;
    const meCar=carFor('me',me.model,me.look,'',true,false);
    const pct=clamp(p.speed/MAX_SPEED,0,1.3);
    if(lastZ!==null&&Math.abs(p.z-lastZ)>L/2){camH=null;for(const s of smoke)s.visible=false;skid.count=0;skidK=0}
    lastZ=p.z;
    const ps=placeCar(meCar,p.z,p.x,{steer:p.steer,drift:p.drift||0,brake:p.brake,boost:p.boost,speed:p.speed,bump:p.bump,yaw:p.yaw||0});
    // câmera segue a direção do CARRO (suavizada), não a da pista
    const carH=ps.h+(p.yaw||0)+(p.drift||0)*.18;if(camH===null)camH=carH;camH+=Math.atan2(Math.sin(carH-camH),Math.cos(carH-camH))*(1-Math.exp(-dt*(4.5+pct*2)));
    // adversários
    const seen=new Set(['me']);
    for(const op of race.opponents()){if(op.gone)continue;let d=op.z-p.z;if(d>L/2)d-=L;if(d<-L/2)d+=L;const zU=p.z+d;
      const c=carFor(op.id,op.model,op.look,op.name,false,!!op.remote);seen.add(op.id);
      const ok=zU>-PRE*SEG+SEG&&zU<(N+POST-1)*SEG;c.root.visible=ok;if(ok)placeCar(c,zU,op.x,{steer:0,brake:op.brake,boost:!!op.boost,speed:op.speed})}
    for(const [id,c] of cars)if(!seen.has(id)){releaseCar(c);cars.delete(id)}
    // fumaça: drift, fora da pista ou largada queimando pneu
    const fwd=new T.Vector3(Math.sin(camH),0,-Math.cos(camH)),right=new T.Vector3(Math.cos(camH),0,Math.sin(camH));
    const smoking=(Math.abs(p.drift||0)>.35&&p.speed>MAX_SPEED*.2)||(p.offroad&&p.speed>MAX_SPEED*.15);
    if(smoking&&Math.random()<(low?.5:.9)){for(const sd of [-1,1]){const b=meCar.root.position;puff(b.x-fwd.x*1.4+right.x*sd*.75,b.y+.25,b.z-fwd.z*1.4+right.z*sd*.75,-fwd.x*3+right.x*sd,-fwd.z*3+right.z*sd,p.offroad?.9:.7)}}
    stepSmoke(dt);
    // marcas de pneu no drift
    if(Math.abs(p.drift||0)>.35&&p.speed>MAX_SPEED*.2&&!p.offroad){for(const sd of [-1,1]){const b=meCar.root.position;addSkid(b.x-fwd.x*1.3+right.x*sd*.78,ps.y,b.z-fwd.z*1.3+right.z*sd*.78,ps.h+(p.drift||0)*.42)}}
    // faíscas quando bate
    if((p.bump||0)>lastBump+.3){const b=meCar.root.position;burst(b.x+fwd.x*2,b.y+.5,b.z+fwd.z*2)}lastBump=p.bump||0;stepSparks(dt);
    kit?.update(ps.j,camera.position);
    if(seaMesh){seaMesh.position.x=camera.position.x;seaMesh.position.z=camera.position.z;seaMesh.material.map.offset.set((camera.position.x/100)%1+performance.now()*.00001,(camera.position.z/100)%1)}
    // câmera de perseguição: no celular em pé ela se afasta e abre o ângulo
    const portrait=aspect<1;
    const dist=(portrait?8.2:6.3)+pct*1.1,height=(portrait?3.7:2.15)+pct*.15;
    const look=(portrait?11:7)+pct*4,lookY=portrait?-.2:1.0;
    camLift=lerp(camLift,ps.y,.15);
    shakeT+=dt*40;const shake=(p.bump||0)*.25+(p.boost?.035:0)+(p.offroad?.04*pct:0);
    const cx=ps.x-fwd.x*dist+Math.sin(shakeT)*shake,cz=ps.z-fwd.z*dist+Math.cos(shakeT*1.3)*shake;
    const groundBehind=pose(Math.max(-PRE*SEG,p.z-dist/SL),p.x).y;
    camera.position.set(cx,Math.max(camLift,groundBehind)+height+Math.sin(shakeT*.7)*shake*.5,cz);
    camera.lookAt(ps.x+fwd.x*look,ps.y+lookY,ps.z+fwd.z*look);
    const hfov=(portrait?88:76)+pct*7+(p.boost?11:0);
    const target=clamp(2*Math.atan(Math.tan(hfov*Math.PI/360)/aspect)*180/Math.PI,48,portrait?104:80);
    fov=lerp(fov,target,.08);if(Math.abs(camera.fov-fov)>.01){camera.fov=fov;camera.updateProjectionMatrix()}
    // céu e horizonte acompanham a câmera
    sky.position.copy(camera.position);
    for(const m of layerMeshes){m.position.set(camera.position.x,camera.position.y+m.userData.h/2-35,camera.position.z)}
    ground.position.x=camera.position.x;ground.position.z=camera.position.z;
    if(lampLights.length){const j0=ps.j;const near=[];for(const lh of lampHeads){const dj=lh.j-j0;if(dj<-4||dj>70)continue;near.push([Math.hypot(lh.x-camera.position.x,lh.z-camera.position.z),lh])}
      near.sort((a,b)=>a[0]-b[0]);
      lampLights.forEach((l,k)=>{const n=near[k];if(!n){l.intensity=0;return}const lh=n[1];l.position.set(lh.x,lh.y-.35,lh.z);l.color.setHex(lh.warm?0xffd29a:0xcfe6ff);l.intensity=lerp(l.intensity,95*clamp(1.2-n[0]/110,0,1),.25)})}
    sun.position.set(ps.x+sunDir.x*60,ps.y+sunDir.y*60,ps.z+sunDir.z*60);sun.target.position.set(ps.x,ps.y,ps.z);
    renderer.render(scene,camera);
    driftUI=lerp(driftUI,Math.abs(p.drift||0)>.35?1:0,.1);
    return{drift:driftUI,boost:p.boost,pct}
  }
  function dispose(){gone=true;kit?.dispose();for(const c of cars.values())releaseCar(c);cars.clear();for(const d of disposables)d.dispose?.();scene.environment?.dispose?.();renderer.dispose();renderer.forceContextLoss?.()}
  if(/[?&]grdebug/.test(location.search))window.__r3d={scene,camera,renderer,T,get kit(){return{done:kitDone,kit}}};
  return{render,resize,dispose,ready};
}

function mergeGeos(list){
  let total=0,itotal=0;const parts=list.map(g=>{const ng=g.index?g:g;const ix=ng.index?ng.index.array:[...Array(ng.attributes.position.count).keys()];total+=ng.attributes.position.count;itotal+=ix.length;return{ng,ix}});
  const pos=new Float32Array(total*3),nor=new Float32Array(total*3),uv=new Float32Array(total*2),idx=new Uint32Array(itotal);let vo=0,io=0;
  for(const {ng,ix} of parts){const c=ng.attributes.position.count;pos.set(ng.attributes.position.array,vo*3);if(ng.attributes.normal)nor.set(ng.attributes.normal.array,vo*3);if(ng.attributes.uv)uv.set(ng.attributes.uv.array,vo*2);for(let k=0;k<ix.length;k++)idx[io+k]=ix[k]+vo;vo+=c;io+=ix.length;ng.dispose()}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(new T.BufferAttribute(idx,1));return g;
}
