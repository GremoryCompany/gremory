// Movimento liso de quem está do outro lado da internet.
// O pacote chega ~10x por segundo e atrasado; o carro na tela nunca pula para a posição do pacote:
// ele anda com a própria velocidade e corrige o erro aos poucos, sem dar ré.
const MAX_AHEAD=1.6;      // segundos que confiamos na previsão quando os pacotes param
const SNAP_SECONDS=2.5;   // erro maior que isto (reconexão, volta do segundo plano) reposiciona de uma vez
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

export function createRemoteMotion(lapLength,maxSpeed){
  return{L:lapLength,max:maxSpeed,p:null,v:0,x:0,vx:0,pkt:null,at:0,accel:0};
}

/** Guarda um pacote {z,x,s,l,t}. Repetido ou fora de ordem é ignorado. */
export function pushPacket(m,st){
  const t=Number(st.t||0);if(m.pkt&&t<=m.pkt.t)return false;
  const k={t,p:Number(st.l||0)*m.L+Number(st.z||0),x:Number(st.x||0),s:Number(st.s||0),dx:0},o=m.pkt;
  if(o){const dt=(t-o.t)/1000;if(dt>.02&&dt<1){m.accel=clamp((k.s-o.s)/dt,-m.max*1.2,m.max*.8);k.dx=clamp((k.x-o.x)/dt,-1.6,1.6)}else m.accel=0}
  m.pkt=k;return true;
}

/** Avança até `now` (ms do servidor). Pode ser chamado várias vezes no mesmo quadro. */
export function advance(m,now){
  const k=m.pkt;if(!k)return null;
  const age=clamp((now-k.t)/1000,0,MAX_AHEAD),ta=Math.min(age,.35);
  const speed=clamp(k.s+m.accel*ta,0,m.max*1.6),goal=k.p+k.s*age+.5*m.accel*ta*ta,gx=k.x+k.dx*Math.min(age,.25);
  const fresh=m.p==null,dt=fresh?0:clamp((now-m.at)/1000,0,.25);
  if(fresh||Math.abs(goal-m.p)>m.max*SNAP_SECONDS){m.p=goal;m.v=speed;m.x=gx;m.vx=0;m.at=now;return view(m)}
  if(dt<=0)return view(m);m.at=now;
  const stale=now-k.t>MAX_AHEAD*1000,want=stale?0:speed;
  m.v+=(want-m.v)*(1-Math.exp(-dt*9));
  // a correção é uma velocidade extra, limitada: aproxima em meio segundo sem parecer teleporte
  const fix=clamp((goal-m.p)*2.6,-m.v*.55,m.max*.4);
  m.p+=Math.max(0,m.v+fix)*dt;
  // lateral: mola amortecida, troca de faixa em curva e não em degraus
  m.vx+=((gx-m.x)*90-m.vx*17)*dt/(1+17*dt);m.x+=m.vx*dt;
  return view(m);
}
function view(m){const lap=Math.floor(m.p/m.L);return{z:m.p-lap*m.L,lap,x:m.x,speed:m.v}}
