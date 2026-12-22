// Peças visuais da garagem que servem em qualquer carro: usam só as medidas (spec) do modelo.
import * as T from '../vendor/three/three.module.js';

export const LIGHTS={stock:0xfff2d6,xenon:0xa9ccff,yellow:0xffd23c,red:0xff2a1c,violet:0xb05cff};
const box=(m,w,h,d,x,y,z,rx=0,ry=0,rz=0)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.rotation.set(rx,ry,rz);return o};

/** hx = meia medida real do comprimento; top(x) = altura da lataria no meio do carro. */
export function addMods(body,s,L,M,{hx=s.L/2,top=null,front=hx,back=hx,fw=1}={}){
  const W=s.W,low=s.ride+.045,cowl=s.cowl??s.L*.18,hood=s.hood??.8,nose=s.nose??hood-.08;
  const hoodY=x=>top?top(x):x>cowl?hood+(nose-hood)*Math.max(0,(x-cowl)/(hx-cowl))**1.6:hood;
  // Kit de carroceria
  if(L.kit==='street'||L.kit==='race'||L.kit==='wide'){
    const m=L.kit==='street'?M.paint:M.carbon,len=(s.wb||2.5)-s.R*2.5;
    for(const z of [-1,1]){body.add(box(m,len,.09,.07,0,low+.02,z*(W/2+.012)));body.add(box(M.dark,len,.018,.1,0,low-.03,z*(W/2+.02)))}
    body.add(box(m,.2,.035,W*.94*fw,front-.03,low-.02,0));
    body.add(box(M.dark,.16,.07,W*.6,-back+.03,low+.02,0));
  }
  if(L.kit==='race'||L.kit==='wide'){
    body.add(box(M.carbon,.3,.022,W*fw,front-.02,low-.045,0));
    for(const z of [-1,1]){
      body.add(box(M.carbon,.24,.12,.016,front-.05,low+.02,z*W*fw*.5));
      body.add(box(M.carbon,.26,.012,.13,hx-.3,low+.2,z*(W/2-.02),z*-.18,0,.2));
      body.add(box(M.carbon,.24,.012,.11,hx-.34,low+.31,z*(W/2-.03),z*-.18,0,.2));
      body.add(box(M.chrome,.012,.012,.012,front+.03,low+.02,z*W*.25));
    }
    for(let i=-3;i<=3;i++)body.add(box(M.carbon,.26,.1,.012,-back+.02,low+.01,i*W*.105,0,0,.16));
  }
  if(L.kit==='wide'){
    // arcos de para-lama por cima das rodas, com parafusos aparentes
    for(const x of [-s.wb/2,s.wb/2])for(const z of [-1,1]){
      const arc=new T.Mesh(new T.TorusGeometry(s.R*1.2,.055,8,26,Math.PI*1.02),M.paint);
      arc.position.set(x,s.R,z*(W/2+.005));arc.scale.z=2;arc.rotation.z=-.03;body.add(arc);
      for(let i=1;i<6;i++){const a=i/6*Math.PI,b=new T.Mesh(new T.SphereGeometry(.011,6,5),M.chrome);b.position.set(x+Math.cos(a)*s.R*1.25,s.R+Math.sin(a)*s.R*1.25,z*(W/2+.1));body.add(b)}
    }
  }
  // Capô
  if(L.hood&&L.hood!=='stock'&&!s.noHood){
    const x=(cowl+hx)/2-.05,y=hoodY(x);
    if(L.hood==='vents')for(const z of [-1,1])for(let i=0;i<4;i++)body.add(box(M.dark,.035,.016,.2,x+.18-i*.085,hoodY(x+.18-i*.085)+.008,z*W*.2,0,z*.12,-.1));
    else if(L.hood==='scoop'){body.add(box(M.paint,.44,.085,.4,x,y+.03,0,0,0,-.08));body.add(box(M.dark,.02,.06,.34,x+.225,y+.022,0));}
    else{
      body.add(box(M.dark,.52,.05,.42,x,y+.01,0));body.add(box(M.chrome,.4,.15,.26,x,y+.1,0));
      for(let i=0;i<7;i++)body.add(box(M.trim,.018,.155,.28,x-.17+i*.057,y+.1,0));
      body.add(box(M.caliper,.26,.09,.24,x+.02,y+.22,0));
      for(const k of [0,1,2]){const t=new T.Mesh(new T.CylinderGeometry(.036,.03,.04,16),M.dark);t.position.set(x+.155,y+.225,(k-1)*.075);t.rotation.z=Math.PI/2;body.add(t)}
      const belt=new T.Mesh(new T.TorusGeometry(.085,.016,8,22),M.rubber);belt.position.set(x+.225,y+.1,0);belt.rotation.y=Math.PI/2;body.add(belt);
    }
  }
  // Aerofólios de pista
  if(L.spoiler==='twin'||L.spoiler==='swan'||(L.spoiler==='gt'&&s.glb)){
    const hatch=!!s.hatch,x=hatch?(s.rr??-hx*.7)-.12:-hx+.34,base=top?top(x):hatch?s.roof+.07:(s.trunk??hood),h=hatch?.14:.3;
    const wing=(y,c)=>body.add(box(M.carbon,c,.03,W*1.02,x,y,0,0,0,.14));
    wing(base+h,.34);if(L.spoiler==='twin')wing(base+h+.13,.22);
    for(const z of [-1,1]){
      if(L.spoiler==='swan'){const t=new T.Mesh(new T.TorusGeometry(h*.62,.018,8,20,Math.PI*.8),M.carbon);t.position.set(x+.06,base+h*.6,z*W*.27);t.rotation.z=.35;body.add(t)}
      else body.add(box(M.carbon,.07,h,.025,x+.04,base+h/2,z*W*.3,0,0,-.12));
      body.add(box(M.paint,.4,L.spoiler==='twin'?.27:.17,.016,x,base+h+(L.spoiler==='twin'?.06:.01),z*W*.515));
    }
  }
  // Escapes (devolve as bocas para a chama do nitro)
  let mouths=null;
  if(L.exhaust&&L.exhaust!=='stock'){
    const zs=L.exhaust==='dual'?[-.3,.3]:L.exhaust==='quad'?[-.36,-.24,.24,.36]:[-.07,.07],r=L.exhaust==='titan'?.062:.046;
    M.titan??=new T.MeshStandardMaterial({color:0x7d84c9,metalness:1,roughness:.24});
    mouths=zs.map(k=>{const z=k*W,g=new T.CylinderGeometry(r,r*.9,.24,22,1,true);g.rotateZ(Math.PI/2);
      const p=new T.Mesh(g,L.exhaust==='titan'?M.titan:M.chrome);p.position.set(-back-.03,low+.06,z);body.add(p);
      const c=new T.Mesh(new T.CircleGeometry(r*.85,18),M.dark);c.rotation.y=-Math.PI/2;c.position.set(-back-.1,low+.06,z);body.add(c);return new T.Vector3(-back-.15,low+.06,z)});
  }
  return mouths;
}
/** Neon que pulsa ou troca de cor; chamado a cada quadro pela garagem e pela corrida. */
export function animateNeon(car,look,t){
  const m=car?.M?.glow;if(!m||!car.glow)return null;
  if(look.neon==='rainbow')m.color.setHSL((t*.22)%1,1,.55);
  if(look.neon==='pulse')m.opacity=.45+.55*Math.abs(Math.sin(t*2.6));
  return m.color;
}
