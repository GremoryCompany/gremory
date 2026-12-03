import * as T from '../vendor/three/three.module.js';

// Agrupa os pequenos acabamentos por material: detalhes sem uma draw call por parafuso.
function detailBatch(body) {
  const batches=new Map();
  function add(geometry,material,position=[0,0,0],rotation=[0,0,0],scale=[1,1,1]) {
    const matrix=new T.Matrix4().compose(new T.Vector3(...position),
      new T.Quaternion().setFromEuler(new T.Euler(...rotation)),new T.Vector3(...scale));
    const flat=geometry.index?geometry.toNonIndexed():geometry.clone();
    flat.applyMatrix4(matrix);
    if(!batches.has(material))batches.set(material,[]);
    batches.get(material).push(flat);
    geometry.dispose();
  }
  function box(material,size,position,rotation) {add(new T.BoxGeometry(...size),material,position,rotation)}
  function line(material,points,radius=.006) {
    for(let i=1;i<points.length;i++){
      const a=new T.Vector3(...points[i-1]),b=new T.Vector3(...points[i]),length=a.distanceTo(b);
      if(length<.001)continue;
      const geometry=new T.CylinderGeometry(radius,radius,length,5);
      const mesh=new T.Mesh(geometry);mesh.position.copy(a).add(b).multiplyScalar(.5);
      mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.sub(a).normalize());mesh.updateMatrix();
      const flat=geometry.toNonIndexed().applyMatrix4(mesh.matrix);geometry.dispose();
      if(!batches.has(material))batches.set(material,[]);
      batches.get(material).push(flat);
    }
  }
  function finish(){
    for(const [material,parts] of batches){
      const geometry=new T.BufferGeometry();
      for(const [name,size] of [['position',3],['normal',3],['uv',2]]){
        const total=parts.reduce((sum,g)=>sum+g.attributes[name].array.length,0),values=new Float32Array(total);
        let offset=0;
        for(const part of parts){values.set(part.attributes[name].array,offset);offset+=part.attributes[name].array.length}
        geometry.setAttribute(name,new T.BufferAttribute(values,size));
      }
      parts.forEach(g=>g.dispose());
      const mesh=new T.Mesh(geometry,material);mesh.name='Acabamentos';mesh.castShadow=true;body.add(mesh);
    }
  }
  return{add,box,line,finish};
}

function badgeMaterial(text) {
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=64;
  const ctx=canvas.getContext('2d');ctx.clearRect(0,0,512,64);
  ctx.fillStyle='#dce1e8';ctx.font='600 37px sans-serif';ctx.textAlign='center';ctx.fillText(text,256,45);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  return new T.MeshStandardMaterial({map,transparent:true,metalness:.6,roughness:.35,depthWrite:false});
}

export function addCarDetails(body,s,look,materials) {
  const M=materials,{add,box,line,finish}=detailBatch(body);
  const h=s.L/2+(s.bevel??.09)*.8,half=s.W/2,wide=s.W*s.cab/2;
  M.seam=new T.MeshStandardMaterial({color:0x22242a,roughness:.66});
  M.amber=new T.MeshStandardMaterial({color:0xe89722,emissive:0xd7770b,emissiveIntensity:.15,roughness:.3});
  M.reverse=new T.MeshStandardMaterial({color:0xe8e6da,roughness:.3});
  M.mirror=new T.MeshStandardMaterial({color:0xa3b1bc,metalness:1,roughness:.08});
  // Para-choques com frisos, grades profundas e aletas, placa dianteira.
  const classic=s.face==='uno'||s.face==='monza';
  for(const end of [-1,1]) {
    box(classic?M.trim:M.paint,[.10,.16,s.W*.94],[end*(h-.015),s.ride+.22,0]);
    box(M.trim,[.115,.034,s.W*.91],[end*(h+.003),s.ride+.28,0]);
    if(classic)box(M.chrome,[.122,.016,s.W*.9],[end*(h+.008),s.ride+.32,0]);
  }
  box(M.dark,[.06,.15,s.W*.48],[h+.035,s.ride+.33,0]);
  for(let i=-3;i<=3;i++)box(M.trim,[.07,.11,.014],[h+.068,s.ride+.33,i*s.W*.059]);
  add(new T.PlaneGeometry(.46,.115),M.plate,[h+.071,s.ride+.18,0],[0,Math.PI/2,0]);
  // Faróis: Supra com projetores separados; clássicos com conjuntos retangulares.
  for(const side of [-1,1]){
    const z=side*(half-.25),y=s.nose-.025;
    if(s.face==='supra'||s.face==='marea'||s.face==='celta'){
      add(new T.SphereGeometry(1,20,10),M.dark,[h+.012,y,z],[side*.12,0,0],[.05,.10,.255]);
      const lenses=s.face==='supra'?3:2;
      for(let n=0;n<lenses;n++){
        const rz=z+(n-(lenses-1)/2)*.135;
        add(new T.SphereGeometry(1,16,8),M.chrome,[h+.05,y,rz],[0,0,0],[.027,.067,.065]);
        add(new T.SphereGeometry(1,16,8),M.head,[h+.069,y,rz],[0,0,0],[.012,.048,.048]);
      }
    }else{
      box(M.trim,[.06,.135,.43],[h+.012,y,z]);
      box(M.head,[.07,.102,.32],[h+.025,y,z-side*.036]);
      box(M.amber,[.074,.10,.085],[h+.028,y,z+side*.166]);
      for(let n=-2;n<=2;n++)box(M.chrome,[.078,.085,.004],[h+.033,y,z+n*.051]);
    }
    // Farol de neblina rebaixado, com nicho preto.
    if(s.face==='supra'||s.face==='marea'){
      box(M.dark,[.045,.10,.22],[h+.046,s.ride+.20,side*(half-.23)]);
      add(new T.SphereGeometry(1,12,8),M.head,[h+.073,s.ride+.20,side*(half-.23)],[0,0,0],[.018,.033,.066]);
    }
    // Recortes das portas e frisos não atravessam as caixas de roda.
    const outer=side*(half+.009),front=s.cowl-.04,rear=s.hatch?s.deck+.18:s.deck+.30;
    const bottomAt=x=>{
      let y=s.ride+.12;
      for(const center of [-s.wb/2,s.wb/2]){
        const radius=s.R*1.22,d=x-center;
        if(Math.abs(d)<radius)y=Math.max(y,s.R+.03+Math.sqrt(radius*radius-d*d)+.018);
      }
      return y;
    };
    const lower=[];
    for(let i=0;i<=30;i++){const x=rear+(front-rear)*i/30;lower.push([x,bottomAt(x),outer])}
    line(M.seam,lower,.005);
    for(const x of [front,...(s.doors===4?[-.24]:[]),rear]){
      line(M.seam,[[x,s.hood-.025,outer],[x-.035,Math.max(bottomAt(x),s.ride+.15),outer]],.006);
    }
    for(const x of s.doors===4?[front-.26,rear+.24]:[rear+.30]){
      box(M.trim,[.15,.035,.018],[x,s.hood-.11,outer]);
      box(classic?M.chrome:M.paint,[.116,.018,.026],[x+.008,s.hood-.10,outer+side*.01]);
    }
    // Friso lateral, soleira, indicadores de paralama, tampa do tanque.
    for(const [a,b] of [[-s.wb/2+s.R*1.28,s.wb/2-s.R*1.28],[-h+.12,-s.wb/2-s.R*1.28],[s.wb/2+s.R*1.28,h-.10]]){
      if(b>a&&s.face!=='supra')box(M.trim,[b-a,.04,.025],[(a+b)/2,s.hood-.23,outer]);
    }
    box(M.trim,[s.wb-2*s.R*.95,.06,.045],[0,s.ride+.025,outer]);
    box(M.amber,[.075,.035,.012],[s.wb/2-.25,s.hood-.09,outer]);
    if(side===1)add(new T.CylinderGeometry(.075,.075,.006,20),M.seam,[-s.wb/2-.12,s.trunk-.08,outer],[Math.PI/2,0,0]);
    box(M.mirror,[.12,.065,.008],[s.cowl-.145,s.hood+.13,side*(wide+.166)]);
    // Borracha das janelas e divisão traseira das portas.
    line(M.trim,[[s.cowl-.14,s.hood+.06,side*(wide+.013)],[s.rf-.16,s.roof-.07,side*(wide+.013)],
      [s.rr+.1,s.roof-.07,side*(wide+.013)],[s.deck+.20,s.trunk+.06,side*(wide+.013)]],.013);
    if(s.doors===4)line(M.trim,[[-.32,s.hood+.05,side*(wide+.015)],[-.40,s.roof-.07,side*(wide+.015)]],.018);
    // Capô e tampa do porta-malas com limites de painel visíveis.
    line(M.seam,[[h-.16,s.nose+.05,side*half*.70],[s.cowl+.06,s.hood+.015,side*wide*.85]],.005);
  }
  // Limpadores sobre o para-brisa, desembaçador no vidro traseiro.
  for(const z of [-wide*.44,wide*.38])
    line(M.trim,[[s.cowl-.04,s.hood+.055,z],[s.cowl-.15,s.hood+.16,z+.20]],.009);
  for(let i=1;i<=5;i++){
    const t=i/6,x=s.deck*(1-t)+(s.rr+.08)*t,y=s.trunk*(1-t)+(s.roof-.06)*t+.016;
    line(M.trim,[[x,y,-wide*.67],[x,y,wide*.67]],.0025);
  }
  // Identificação e compartimentos de ré/seta nas lanternas.
  M.badge=badgeMaterial(s.badge);
  add(new T.PlaneGeometry(.61,.077),M.badge,[-h-.038,s.trunk-.15,0],[0,-Math.PI/2,0]);
  for(const side of [-1,1]){
    const z=side*(half-.18);
    box(M.reverse,[.052,.035,.105],[-h-.015,s.trunk-.105,z-side*.10]);
    box(M.amber,[.052,.035,.09],[-h-.016,s.trunk-.105,z]);
  }
  if(s.factoryWing&&look.spoiler==='none'){
    for(const side of [-1,1])line(M.paint,[[-h+.63,s.trunk,side*half*.78],[-h+.35,s.trunk+.34,side*half*.78],[-h+.17,s.trunk+.40,side*half*.78]],.037);
    box(M.paint,[.29,.045,s.W*.87],[-h+.22,s.trunk+.40,0],[0,0,.08]);
  }
  finish();
}
