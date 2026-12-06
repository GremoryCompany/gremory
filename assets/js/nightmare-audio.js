import { CHECKPOINT, clearLine } from './nightmare-engine.js';

export function createNightmareAudio() {
  let context, master, rain, wind, generator, noise, enabled = false, active = false;
  let lastShot, lastPlayer, lastPhase, lastCry, footsteps;
  const warnings = new Set();
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  function initialize() {
    context = new (window.AudioContext || window.webkitAudioContext)();
    master = context.createGain();
    master.gain.value = 0;
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -18; limiter.ratio.value = 5;
    master.connect(limiter).connect(context.destination);
    noise = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
    const samples = noise.getChannelData(0);
    for (let index = 0; index < samples.length; index++) samples[index] = Math.random() * 2 - 1;
    rain = layer('highpass', 900, true);
    wind = layer('bandpass', 132, true);
    generator = context.createOscillator();
    generator.type = 'triangle'; generator.frequency.value = 53;
    const motorGain = context.createGain(); motorGain.gain.value = 0;
    generator.connect(motorGain).connect(master); generator.start();
    generator = motorGain;
  }

  function layer(type, frequency, loop = false) {
    const source = context.createBufferSource(), filter = context.createBiquadFilter(), gain = context.createGain();
    source.buffer = noise; source.loop = loop;
    filter.type = type; filter.frequency.value = frequency; filter.Q.value = type === 'bandpass' ? .75 : .45;
    gain.gain.value = 0;
    source.connect(filter).connect(gain);
    if (loop) { gain.connect(master); source.start(); }
    return { source, filter, gain };
  }

  function output(at, player) {
    if (!at || !player) return { node: master, level: 1, cutoff: 18000 };
    const dx = at.x-player.x, dy = at.y-player.y, distance = Math.hypot(dx,dy);
    const pan = context.createStereoPanner();
    pan.pan.value = distance > 1 ? clamp((dy*Math.cos(player.ear)-dx*Math.sin(player.ear))/distance,-.9,.9) : 0;
    pan.connect(master);
    setTimeout(()=>pan.disconnect(),1100);
    const blocked = !clearLine(player,at);
    return { node: pan, level: (blocked?.39:1)/(1+distance/95)**1.24, cutoff: blocked?780:15000 };
  }

  function burst(out, frequency, duration, level, delay = 0, type = 'bandpass') {
    const {source, gain} = layer(type,Math.min(frequency,out.cutoff));
    const now = context.currentTime+delay;
    gain.connect(out.node); gain.gain.setValueAtTime(level*out.level,now);
    gain.gain.exponentialRampToValueAtTime(.0002,now+duration);
    source.start(now,Math.random()); source.stop(now+duration);
    source.onended = () => gain.disconnect();
  }

  function pulse(out, from, to, duration, level, delay = 0, shape = 'sine') {
    const oscillator = context.createOscillator(), gain = context.createGain(), now = context.currentTime+delay;
    oscillator.type = shape; oscillator.frequency.setValueAtTime(Math.min(from,out.cutoff),now);
    oscillator.frequency.exponentialRampToValueAtTime(to,now+duration);
    oscillator.connect(gain).connect(out.node); gain.gain.setValueAtTime(level*out.level,now);
    gain.gain.exponentialRampToValueAtTime(.0002,now+duration);
    oscillator.start(now); oscillator.stop(now+duration);
    oscillator.onended = () => gain.disconnect();
  }

  function gunshot(shot, listener) {
    const local = shot.owner===listener.id;
    const out = local ? output() : output(shot,listener);
    const heavy = shot.weapon==='shotgun', carbine = shot.weapon==='carbine';
    burst(out,carbine?2900:1700,heavy?.24:.13,heavy?.34:.24,0,'lowpass');
    burst(out,carbine?3700:2450,.07,.16);
    pulse(out,heavy?113:170,heavy?43:68,heavy?.24:.11,.16);
    burst(out,510,.20,.05,.095);
    burst(out,370,.22,.036,.17);
    if (local) {
      burst(out,4300,.046,.032,heavy?.18:.061);
      if (shot.impact) pulse(out,660,425,.065,.035,.026,'triangle');
    }
  }

  function creature(enemy, listener, windup) {
    const out = output(enemy,listener);
    const heavy = enemy.kind==='bruto', wraith = enemy.kind==='vulto';
    burst(out,wraith?1650:heavy?310:640,wraith?.47:.35,.14);
    pulse(out,heavy?86:wraith?390:145,heavy?43:wraith?117:69,windup?.48:.36,.09,0,wraith?'triangle':'sawtooth');
    if (wraith) pulse(out,228,401,.24,.036,.08,'triangle');
  }

  function update(state, player, heading) {
    if (!active || !enabled || context?.state!=='running' || !player) return;
    const listener = {...player,ear:heading};
    const now = state.clock, room = CHECKPOINT;
    const indoors = player.x>room.x && player.x<room.x+room.w && player.y>room.y && player.y<room.y+room.h;
    rain.gain.gain.setTargetAtTime(indoors?.037:.095,context.currentTime,.14);
    wind.gain.gain.setTargetAtTime(indoors?.047:.071,context.currentTime,.25);
    generator.gain.setTargetAtTime(indoors?.058:.02,context.currentTime,.24);

    const local = output();
    if (lastPlayer) {
      const distance = Math.hypot(lastPlayer.x-player.x,lastPlayer.y-player.y);
      if (distance<65 && player.status==='alive') footsteps+=distance;
      if (footsteps>=43) {
        footsteps%=43;
        burst(local,indoors?420:760,.16,.085);
        if (!indoors) burst(local,2400,.14,.041);
        pulse(local,96,55,.085,.044);
      }
      if (lastPlayer.hp>player.hp) {
        pulse(local,84,36,.24,.18); burst(local,380,.17,.13);
      }
      if (lastPlayer.weapon!==player.weapon || (!lastPlayer.reloadTime && player.reloadTime>0)) {
        burst(local,2200,.085,.09); burst(local,3400,.075,.07,.23);
      }
      if (lastPlayer.reloadTime>0 && !player.reloadTime && lastPlayer.weapon===player.weapon) {
        burst(local,1770,.08,.12); pulse(local,220,140,.095,.038);
      }
    }
    if (lastPhase && state.phase!==lastPhase) {
      const incoming = state.phase==='wave';
      const out = output({x:656,y:707},listener);
      pulse(out,incoming?345:218,incoming?264:330,.46,.16,0,'triangle');
      pulse(out,incoming?280:330,incoming?196:385,.52,.11,.38,'triangle');
    }
    for (const shot of state.shots) if (shot.id>lastShot) { lastShot=shot.id; gunshot(shot,listener); }
    const nearest = state.enemies.filter(enemy=>enemy.hp>0).map(enemy=>({enemy,distance:Math.hypot(enemy.x-player.x,enemy.y-player.y)}))
      .filter(entry=>entry.distance<310).sort((a,b)=>a.distance-b.distance).slice(0,4);
    const liveWarnings = new Set();
    for (const {enemy,distance} of nearest) {
      if (enemy.windup>0) {
        liveWarnings.add(enemy.id);
        if (!warnings.has(enemy.id)) creature(enemy,listener,true);
      } else if (now>=lastCry && distance<240) {
        creature(enemy,listener,false); lastCry=now+1.3+Math.random();
      }
    }
    warnings.clear(); liveWarnings.forEach(id=>warnings.add(id));
    lastPhase=state.phase; lastPlayer=listener;
  }

  function mix() {
    if (master) master.gain.setTargetAtTime(enabled && active ? .54 : 0,context.currentTime,.035);
  }
  function reset() {
    lastShot=-1; lastPlayer=null; lastPhase=null; lastCry=0; footsteps=0; warnings.clear();
  }
  reset();
  return {
    update, reset,
    setActive(value) { if (active && !value) reset(); active=value; mix(); },
    async toggle() {
      if (enabled) { enabled=false; mix(); return false; }
      try {
        if (!context) initialize();
        await context.resume(); enabled=context.state==='running'; mix();
      } catch { enabled=false; }
      return enabled;
    },
  };
}
