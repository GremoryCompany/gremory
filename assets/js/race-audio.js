// Áudio do jogo de corrida.
// Motor: ciclo de combustão sintetizado por carro (pulsos de escapamento por cilindro, com irregularidade),
// tocado em loop com a velocidade de reprodução presa à rotação. Marchas, corte de giro, turbo, alívio e estalos.
// Efeitos curtos vêm do pacote "Free Vehicle Sounds" (licença livre, ver assets/audio/race/LICENSE-sons.md).
import {ENGINE_PROFILES} from './car-catalog.js?v=20261222-01';

const BASE_RPM=1200;
// cyl = cilindros, idle/red = rpm, f1/f2 = ressonâncias do escape (Hz no rpm base), tau = duração do pulso (s),
// lope = irregularidade entre cilindros, grit = ruído na explosão, drive = saturação, pops = estalos ao aliviar.
const VOICES={
  kei:    {cyl:3,idle:950,red:7200,f1:210,f2:520,tau:.006,lope:.10,grit:.30,drive:1.6,pops:.15},
  sedan:  {cyl:4,idle:800,red:6200,f1:150,f2:380,tau:.007,lope:.08,grit:.22,drive:1.8,pops:.05},
  kitsune:{cyl:4,idle:900,red:8000,f1:190,f2:610,tau:.005,lope:.07,grit:.35,drive:2.4,pops:.5,turbo:true},
  bravo:  {cyl:8,idle:700,red:6000,f1:95,f2:260,tau:.009,lope:.30,grit:.25,drive:2.6,pops:.6,cross:true},
  dragao: {cyl:10,idle:1000,red:8800,f1:170,f2:540,tau:.0045,lope:.06,grit:.28,drive:2.8,pops:.7},
  celta:  {cyl:4,idle:850,red:6400,f1:175,f2:440,tau:.006,lope:.09,grit:.30,drive:1.7,pops:.05},
  gol:    {cyl:4,idle:800,red:6300,f1:140,f2:360,tau:.0075,lope:.12,grit:.26,drive:2.1,pops:.25},
  uno:    {cyl:4,idle:880,red:6000,f1:185,f2:470,tau:.006,lope:.11,grit:.34,drive:1.6,pops:.05},
  monza:  {cyl:4,idle:760,red:6000,f1:125,f2:330,tau:.008,lope:.10,grit:.22,drive:2.0,pops:.2},
  marea:  {cyl:5,idle:820,red:6800,f1:150,f2:420,tau:.0065,lope:.14,grit:.26,drive:2.3,pops:.45,turbo:true},
  supra:  {cyl:6,idle:850,red:7200,f1:160,f2:470,tau:.0055,lope:.05,grit:.24,drive:2.4,pops:.55,turbo:true},
  fusca:  {cyl:4,idle:780,red:5000,f1:160,f2:340,tau:.0085,lope:.20,grit:.38,drive:1.9,pops:.2},
  miata:  {cyl:4,idle:850,red:7200,f1:180,f2:480,tau:.0058,lope:.07,grit:.26,drive:1.9,pops:.25},
  onevia: {cyl:4,idle:880,red:7400,f1:170,f2:520,tau:.0056,lope:.08,grit:.30,drive:2.4,pops:.5,turbo:true},
  silvia: {cyl:4,idle:880,red:7600,f1:175,f2:540,tau:.0055,lope:.08,grit:.30,drive:2.4,pops:.55,turbo:true},
  e30:    {cyl:4,idle:900,red:7800,f1:165,f2:500,tau:.0055,lope:.06,grit:.28,drive:2.3,pops:.4},
  impala: {cyl:8,idle:640,red:5600,f1:85,f2:230,tau:.010,lope:.34,grit:.26,drive:2.8,pops:.6,cross:true},
  rx7:    {cyl:6,idle:980,red:8800,f1:200,f2:680,tau:.0042,lope:.16,grit:.42,drive:2.9,pops:.9,turbo:true},
  p930:   {cyl:6,idle:850,red:7000,f1:145,f2:430,tau:.006,lope:.10,grit:.30,drive:2.4,pops:.6,turbo:true},
  r34:    {cyl:6,idle:900,red:8200,f1:165,f2:500,tau:.005,lope:.05,grit:.26,drive:2.6,pops:.7,turbo:true},
  testa:  {cyl:12,idle:950,red:7600,f1:160,f2:560,tau:.0042,lope:.04,grit:.24,drive:2.6,pops:.5},
  countach:{cyl:12,idle:1000,red:8700,f1:175,f2:620,tau:.004,lope:.04,grit:.26,drive:2.9,pops:.8}
};
const SAMPLES={ignition:'ignition-key-turn',door:'car-door-close',screech:'tire-screech-short',horn:'car-horn-short',rev:'rev-quick-1',garage:'garage-roller-door'};
const SAMPLE_URL=n=>new URL(`../audio/race/${n}.mp3?v=1`,import.meta.url).href;

// Um trecho de alguns ciclos completos do motor (2 voltas do virabrequim cada) no rpm base, pronto para loop.
function buildEngineBuffer(ctx,v,seed){
  const sr=ctx.sampleRate,cycle=120/BASE_RPM,cycles=8,len=Math.round(cycle*cycles*sr),buf=ctx.createBuffer(1,len,sr),d=buf.getChannelData(0);
  let s=seed>>>0||1;const rnd=()=>((s=(s*1664525+1013904223)>>>0)/4294967296);
  // V8 de virabrequim cruzado: cada bancada dispara de forma irregular (o "ronco" característico).
  const crossAmp=[1,.72,.94,.8,1,.68,.9,.84];
  const tailN=Math.round(v.tau*7*sr);
  const amps=[];for(let c=0;c<v.cyl;c++)amps.push(1-v.lope*rnd());
  for(let k=0;k<cycles;k++)for(let c=0;c<v.cyl;c++){
    const jitter=(rnd()-.5)*v.lope*.35,t0=(k+(c+jitter)/v.cyl)*cycle;
    let A=amps[c]*(1+(rnd()-.5)*v.lope*.6);if(v.cross)A*=crossAmp[c%8];
    const i0=Math.round(t0*sr),ph=rnd()*Math.PI*2,f1=v.f1*(1+(rnd()-.5)*.04),f2=v.f2*(1+(rnd()-.5)*.06);
    let n=0;
    for(let j=0;j<tailN;j++){
      const t=j/sr,env=Math.exp(-t/v.tau),envN=Math.exp(-t/(v.tau*.45));
      n=n*.6+(rnd()*2-1)*.4;
      const x=A*(env*(Math.sin(2*Math.PI*f1*t)+.45*Math.sin(2*Math.PI*f2*t+ph))+envN*n*v.grit*2.2);
      d[(i0+j)%len]+=x;
    }
  }
  // tira DC e normaliza
  let mean=0;for(let i=0;i<len;i++)mean+=d[i];mean/=len;let pk=0;for(let i=0;i<len;i++){d[i]-=mean;pk=Math.max(pk,Math.abs(d[i]))}
  const g=.9/(pk||1);for(let i=0;i<len;i++)d[i]*=g;
  return buf;
}
function driveCurve(k){const n=1024,c=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1;c[i]=Math.tanh(x*k)/Math.tanh(k)}return c}

export const Sound={
  ctx:null,muted:localStorage.getItem('grMuted')==='1',bufs:{},engines:new Map(),
  init(){
    if(this.ctx)return;
    try{
      const C=window.AudioContext||window.webkitAudioContext;this.ctx=new C();const x=this.ctx;
      this.comp=x.createDynamicsCompressor();this.comp.threshold.value=-14;this.comp.ratio.value=4;
      this.master=x.createGain();this.master.gain.value=this.muted?0:.55;this.comp.connect(this.master).connect(x.destination);
      // ruído base (turbo, alívio, cascalho, batida)
      const len=x.sampleRate,buf=x.createBuffer(1,len,x.sampleRate),d=buf.getChannelData(0);for(let i=0;i<len;i++)d[i]=Math.random()*2-1;this.noiseBuf=buf;
      const loopNoise=(type,freq,q)=>{const s=x.createBufferSource();s.buffer=buf;s.loop=true;const f=x.createBiquadFilter();f.type=type;f.frequency.value=freq;if(q)f.Q.value=q;const g=x.createGain();g.gain.value=0;s.connect(f).connect(g).connect(this.comp);s.start();return{f,g}};
      // motor: loop → saturação → passa-baixa → corpo (grave) → volume
      this.eShaper=x.createWaveShaper();this.eShaper.oversample='2x';
      this.eLow=x.createBiquadFilter();this.eLow.type='lowpass';this.eLow.Q.value=.8;
      this.eBody=x.createBiquadFilter();this.eBody.type='peaking';this.eBody.frequency.value=110;this.eBody.gain.value=5;this.eBody.Q.value=.9;
      this.eGain=x.createGain();this.eGain.gain.value=0;
      this.eShaper.connect(this.eLow).connect(this.eBody).connect(this.eGain).connect(this.comp);
      // sub grave na frequência de explosão (dá peso no alto-falante)
      this.sub=x.createOscillator();this.sub.type='sine';this.subGain=x.createGain();this.subGain.gain.value=0;this.sub.connect(this.subGain).connect(this.comp);this.sub.start();
      // apito do turbo
      this.whistle=x.createOscillator();this.whistle.type='sine';this.whistle.frequency.value=2400;this.wGain=x.createGain();this.wGain.gain.value=0;this.whistle.connect(this.wGain).connect(this.comp);this.whistle.start();
      this.nitroN=loopNoise('bandpass',1600,.8);this.gravel=loopNoise('lowpass',900);this.wind=loopNoise('bandpass',500,.4);
      this.rpm=0;this.gear=0;this.boostP=0;this.lastThrottle=false;this.shiftT=0;this.popT=0;
      for(const [k,n] of Object.entries(SAMPLES))fetch(SAMPLE_URL(n)).then(r=>r.arrayBuffer()).then(a=>x.decodeAudioData(a)).then(b=>{this.bufs[k]=b}).catch(()=>{});
    }catch(e){console.warn('[racing] áudio',e);this.ctx=null}
  },
  voice(modelId){return VOICES[modelId]||VOICES.kei},
  setEngine(modelId){
    if(this.engineModel===modelId&&this.eSrc)return;
    const x=this.ctx,v=this.voice(modelId);let b=this.engines.get(modelId);
    if(!b){b=buildEngineBuffer(x,v,[...modelId].reduce((a,c)=>a*31+c.charCodeAt(0),7));this.engines.set(modelId,b)}
    try{this.eSrc?.stop()}catch{}
    const s=x.createBufferSource();s.buffer=b;s.loop=true;s.connect(this.eShaper);s.start();this.eSrc=s;
    this.eShaper.curve=driveCurve(v.drive);this.engineModel=modelId;this.v=v;this.prof=ENGINE_PROFILES[modelId]||ENGINE_PROFILES.kei;
  },
  // pct = velocidade/velocidade máxima do carro
  engine(pct,throttle,nitro,offroad,modelId='kei'){
    if(!this.ctx)return;
    this.setEngine(modelId);
    const x=this.ctx,t=x.currentTime,v=this.v,gears=this.prof.gears||5,sp=Math.max(0,Math.min(1,pct));
    // relação de marchas: marchas curtas embaixo, longas em cima
    const pos=Math.pow(sp,.82)*gears,gear=Math.min(gears-1,Math.floor(pos)),frac=pos-gear;
    let rpmN=gear===0?frac*.85:.42+frac*.58;
    if(throttle&&sp<.12)rpmN=Math.max(rpmN,.32+sp*2); // embreagem patinando na saída
    if(!throttle)rpmN*=.97;
    if(gear>this.gear&&throttle&&sp>.05){this.shiftT=t;if(v.turbo&&this.boostP>.4)this.blowoff(.6)}
    this.gear=gear;
    let target=v.idle+(v.red-v.idle)*Math.min(1,rpmN);
    if(sp<.02&&!throttle)target=v.idle*(1+Math.sin(t*7.3)*.015);
    // rotação sobe mais devagar do que cai, como um motor de verdade
    const k=target>this.rpm?(throttle?.16:.05):.12;this.rpm+=(target-this.rpm)*k;if(!this.rpm)this.rpm=v.idle;
    const rpm=this.rpm,rate=rpm/BASE_RPM,fire=rpm/60*v.cyl/2,load=throttle?1:0;
    this.eSrc.playbackRate.setTargetAtTime(rate,t,.03);
    this.sub.frequency.setTargetAtTime(fire/2,t,.03);
    const shifting=t-this.shiftT<.11,limiter=throttle&&rpmN>.97&&Math.sin(t*2*Math.PI*13)>0;
    const rn=(rpm-v.idle)/(v.red-v.idle);
    let vol=.16+rn*.12+load*.14;if(shifting)vol*=.35;if(limiter)vol*=.4;
    this.eGain.gain.setTargetAtTime(vol,t,shifting||limiter?.012:.05);
    this.subGain.gain.setTargetAtTime((.05+load*.05)*(1-rn*.5),t,.06);
    this.eLow.frequency.setTargetAtTime(500+rn*(throttle?3800:1300)+load*600,t,.05);
    this.eBody.gain.setTargetAtTime(throttle?6:3,t,.1);
    // turbo enche com carga e giro
    this.boostP+=((v.turbo&&throttle&&rn>.25?Math.min(1,rn*1.3):0)-this.boostP)*(throttle?.03:.2);
    if(v.turbo&&this.lastThrottle&&!throttle&&this.boostP>.35)this.blowoff(this.boostP);
    this.whistle.frequency.setTargetAtTime(1800+this.boostP*2600,t,.05);
    this.wGain.gain.setTargetAtTime(v.turbo?this.boostP*.022:0,t,.08);
    // estalos no escape ao aliviar em giro alto
    if(!throttle&&rn>.45&&v.pops&&t>this.popT&&Math.random()<v.pops*.12){this.pop(.5+Math.random()*.5);this.popT=t+.05+Math.random()*.12}
    this.lastThrottle=throttle;
    this.nitroN.g.gain.setTargetAtTime(nitro?.18:0,t,.08);this.nitroN.f.frequency.setTargetAtTime(1300+rn*900,t,.1);
    this.gravel.g.gain.setTargetAtTime(offroad&&sp>.1?.07+sp*.12:0,t,.05);
    this.wind.g.gain.setTargetAtTime(sp*sp*.05,t,.2);this.wind.f.frequency.setTargetAtTime(350+sp*900,t,.2);
  },
  blowoff(level){if(!this.ctx)return;const x=this.ctx,s=x.createBufferSource(),f=x.createBiquadFilter(),g=x.createGain(),t=x.currentTime;s.buffer=this.noiseBuf;f.type='bandpass';f.frequency.setValueAtTime(3200,t);f.frequency.exponentialRampToValueAtTime(900,t+.35);f.Q.value=1.4;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.16*level,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+.4);s.connect(f).connect(g).connect(this.comp);s.start();s.stop(t+.45)},
  pop(level){const x=this.ctx,s=x.createBufferSource(),f=x.createBiquadFilter(),g=x.createGain(),t=x.currentTime;s.buffer=this.noiseBuf;s.playbackRate.value=.6;f.type='lowpass';f.frequency.value=700+Math.random()*900;g.gain.setValueAtTime(.32*level,t);g.gain.exponentialRampToValueAtTime(.0001,t+.07);s.connect(f).connect(g).connect(this.comp);s.start(t,Math.random()*.5);s.stop(t+.09)},
  // pneu cantando: nível 0..1, mantém um loop do trecho central da amostra
  tires(level){
    if(!this.ctx||!this.bufs.screech)return;const x=this.ctx,t=x.currentTime;
    if(!this.scr){const s=x.createBufferSource();s.buffer=this.bufs.screech;s.loop=true;s.loopStart=.08;s.loopEnd=Math.max(.2,this.bufs.screech.duration-.08);const g=x.createGain();g.gain.value=0;s.connect(g).connect(this.comp);s.start(0,.08);this.scr={s,g}}
    this.scr.g.gain.setTargetAtTime(Math.min(1,level)*.32,t,level>.05?.06:.12);this.scr.s.playbackRate.setTargetAtTime(.9+level*.2,t,.1);
  },
  // Demonstração na garagem: liga, acelera passando as marchas, alivia e volta à lenta (~6 s).
  demo(modelId){
    if(!this.ctx)return;clearInterval(this.demoT);this.play('ignition',.8);
    let t=0,pct=0;const dt=1/60;
    this.demoT=setInterval(()=>{
      t+=dt;let thr=false;
      if(t<.7)pct=0;else if(t<4.2){thr=true;pct=Math.min(1,pct+dt*.3)}else if(t<5.6)pct=Math.max(0,pct-dt*.55);else pct=0;
      this.engine(pct,thr,false,false,modelId);
      if(t>7){clearInterval(this.demoT);this.silence()}
    },dt*1000);
  },
  play(name,vol=.7,rate=1){if(!this.ctx||this.muted)return;const b=this.bufs[name];if(!b)return;const x=this.ctx,s=x.createBufferSource(),g=x.createGain();s.buffer=b;s.playbackRate.value=rate;g.gain.value=vol;s.connect(g).connect(this.comp);s.start()},
  silence(){if(!this.ctx)return;const t=this.ctx.currentTime;for(const g of [this.eGain,this.subGain,this.wGain,this.nitroN?.g,this.gravel?.g,this.wind?.g,this.scr?.g])g&&g.gain.setTargetAtTime(0,t,.1)},
  beep(freq=660,dur=.18,type='square',vol=.25){if(!this.ctx)return;const x=this.ctx,o=x.createOscillator(),g=x.createGain();o.type=type;o.frequency.value=freq;g.gain.value=vol;g.gain.setTargetAtTime(0,x.currentTime+dur*.6,dur*.25);o.connect(g).connect(this.comp);o.start();o.stop(x.currentTime+dur+.2)},
  crash(){if(!this.ctx)return;this.tone(140,.35,'square',.12,0,.4);this.noiseHit(.25,3200,'bandpass',.18);const x=this.ctx,s=x.createBufferSource(),f=x.createBiquadFilter(),g=x.createGain();s.buffer=this.noiseBuf;f.type='lowpass';f.frequency.value=500;g.gain.value=.5;g.gain.setTargetAtTime(0,x.currentTime+.05,.08);s.connect(f).connect(g).connect(this.comp);s.start();s.stop(x.currentTime+.5);this.beep(70,.2,'sine',.5);this.play('door',.35,.7)},
  // tom curto com envelope
  tone(f,dur,type='triangle',vol=.2,at=0,slide=0){if(!this.ctx||this.muted)return;const x=this.ctx,t=x.currentTime+at,o=x.createOscillator(),g=x.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,f*slide),t+dur);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.01);g.gain.exponentialRampToValueAtTime(.0008,t+dur);o.connect(g).connect(this.comp);o.start(t);o.stop(t+dur+.05)},
  noiseHit(dur,freq,type='bandpass',vol=.3,at=0,sweep=0){if(!this.ctx||this.muted)return;const x=this.ctx,t=x.currentTime+at,s=x.createBufferSource(),f=x.createBiquadFilter(),g=x.createGain();s.buffer=this.noiseBuf;f.type=type;f.frequency.setValueAtTime(freq,t);if(sweep)f.frequency.exponentialRampToValueAtTime(freq*sweep,t+dur);f.Q.value=1.2;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0008,t+dur);s.connect(f).connect(g).connect(this.comp);s.start(t);s.stop(t+dur+.05)},
  // 3, 2, 1 (n>0) e VAI (n=0)
  count(n){if(n>0){this.tone(n===1?660:520,.22,'square',.16);this.tone(n===1?1320:1040,.12,'sine',.05)}else{[523,659,784,1046].forEach((f,k)=>this.tone(f,.5,'square',.09,k*.015));this.noiseHit(.5,1800,'bandpass',.12,0,.3)}},
  pad(){this.noiseHit(.45,600,'bandpass',.32,0,6);this.tone(300,.4,'sawtooth',.09,0,4);this.tone(1200,.25,'sine',.06,.08,1.6)},
  whoosh(k=.7){this.noiseHit(.5,1400,'bandpass',.22*k,0,.35);this.tone(220,.4,'sine',.05*k,0,.6)},
  overtake(){this.tone(784,.12,'triangle',.12);this.tone(1175,.2,'triangle',.12,.1)},
  lost(){this.tone(392,.16,'triangle',.06,0,.85)},
  driftBonus(t){const n=t>2.5?4:t>1.8?3:2;for(let k=0;k<n;k++)this.tone(880*Math.pow(1.26,k),.14,'square',.06,k*.06)},
  lap(final){if(final){[523,523,784].forEach((f,k)=>this.tone(f,.2,'square',.1,k*.16))}else[659,988].forEach((f,k)=>this.tone(f,.18,'triangle',.11,k*.1))},
  fanfare(pos){const win=pos===1;const seq=win?[523,659,784,1046,784,1046,1318]:pos<=3?[523,659,784,1046]:[392,330,392,523];seq.forEach((f,k)=>this.tone(f,win&&k===seq.length-1?.9:.24,'square',.1,k*.14));if(win)this.noiseHit(1.2,5000,'highpass',.05,.3)},
  // música de corrida: baixo pulsando + arpejo, baixinha, sem atrapalhar o motor
  music(on){if(!this.ctx)return;this.musWant=on;clearInterval(this.musT);this.musT=0;if(!on||this.muted)return;const x=this.ctx,bpm=128,st=60/bpm/4;let next=x.currentTime+.05,i=0;
    const prog=[[45,57,60,64],[41,53,57,60],[43,55,59,62],[40,52,55,59]],hz=m=>440*Math.pow(2,(m-69)/12);
    this.musT=setInterval(()=>{if(this.muted||x.state!=='running')return;while(next<x.currentTime+.2){const bar=Math.floor(i/16)%4,s=i%16,ch=prog[bar],at=next-x.currentTime;
      if(s%2===0)this.tone(hz(ch[0]-12),st*1.6,'sawtooth',.045,at,.98);
      if(s%4===0)this.noiseHit(.08,120,'lowpass',.16,at);if(s%8===4)this.noiseHit(.12,2400,'bandpass',.06,at);
      const arp=[1,2,3,2,1,3,2,3][s%8];if(s%2===1)this.tone(hz(ch[arp]+12),st*1.4,'square',.018,at);
      next+=st;i++}},60)},
  toggle(){this.muted=!this.muted;if(this.muted){const w=this.musWant;this.music(false);this.musWant=w}else if(this.musWant)setTimeout(()=>this.music(true),0);localStorage.setItem('grMuted',this.muted?'1':'0');if(this.master)this.master.gain.value=this.muted?0:.55;return this.muted}
};
