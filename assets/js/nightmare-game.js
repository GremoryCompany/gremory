import { ref, get, set, update, remove, onValue, onDisconnect, runTransaction, serverTimestamp } from 'https://www.gstatic.com/firebasejs/12.10.0/firebase-database.js';
import { ARMORY, createNightmare, MAX_PITCH, movementFromView, packAim, RESCUE, WAVES } from './nightmare-engine.js';
import { createNightmareRenderer } from './nightmare-fps.js';
import { createNightmareAudio } from './nightmare-audio.js';

const ROOT = 'nightmareRooms';
const ROOMS = /^[23456789A-HJ-NP-Z]{12}$/;
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const SLOTS = ['p0', 'p1', 'p2', 'p3'];
const ROOM_LIFETIME = 90 * 60 * 1000;
const DONE = new Set(['won', 'lost']);
const KEY_TO_AXIS = new Map([['KeyW','up'],['ArrowUp','up'],['KeyS','down'],['ArrowDown','down'],['KeyA','left'],['ArrowLeft','left'],['KeyD','right'],['ArrowRight','right']]);
const TOUCH_CONTROLS = '(max-width: 750px), (pointer: coarse)';
const ACTION_KEYS = new Map([['KeyQ','swap'],['Space','jump'],['KeyX','adrenaline'],['KeyC','bandage'],['KeyV','kit']]);

function makeCode() {
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), byte => ALPHABET[byte & 31]).join('');
}

function failure(error) {
  if (/permission.denied/i.test(`${error?.code || ''} ${error?.message || ''}`)) return 'O acesso às salas está indisponível. Tente novamente em alguns instantes.';
  return error?.message || 'Não foi possível concluir a ação.';
}

export function mountNightmare(root, { db, player }) {
  const $ = name => root.querySelector(`[data-nm="${name}"]`);
  const canvas = $('canvas');
  const touchLayout = matchMedia(TOUCH_CONTROLS);
  const keyboard = new Set();
  const renderedTeams = new WeakMap();
  let visible = false, operation = false, session = null, simulation = null, snapshot = null, renderer = null;
  let frame = 0, yaw = -Math.PI / 2, pitch = 0, light = true;
  let firePointer = false, touchFire = false, touchUse = false, reloadPressed = false, lookPointer = null, dragAim = false;
  let stick = null, interval = 0, inputInterval = 0, animationAt = 0, sentAt = 0, writing = false, finalSaved = false;
  const audio = createNightmareAudio();
  const actionUntil = new Map();
  let aiming = false, touchAim = false, touchSprint = false, lastImpact = -1;

  function notice(text) { $('status').textContent = text; }
  function locked(value) {
    operation = value;
    for (const button of root.querySelectorAll('[data-nm-operation]')) button.disabled = value;
    if (session?.meta) renderLobby();
  }
  async function run(task) {
    if (operation) return;
    locked(true);
    try { await task(); } catch (error) { notice(failure(error)); } finally { locked(false); }
  }

  function drawRoster(list, roster) {
    const signature = JSON.stringify(roster.map(({id,name,status,hp}) => [id,name,status,hp,player()?.id]));
    if (renderedTeams.get(list) === signature) return;
    renderedTeams.set(list, signature);
    list.replaceChildren(...roster.map(({ id, name, status, hp }) => {
      const node = document.createElement('li');
      const label = document.createElement('span'), info = document.createElement('small');
      label.textContent = id === player()?.id ? `${name} (você)` : name;
      info.textContent = status === 'down' ? 'Caído' : status === 'dead' ? 'Aguardando resgate' : Number.isFinite(hp) ? `${hp} PV` : session?.meta?.host === id ? 'Anfitrião' : 'Na sala';
      node.append(label, info);
      return node;
    }));
  }

  function roster() {
    return SLOTS.map(slot => session?.seats?.[slot]).filter(entry => entry?.id);
  }

  function renderLobby() {
    if (!session?.meta) return;
    const players = roster(), host = session.meta.host === player()?.id;
    $('roomCode').textContent = session.code;
    drawRoster($('lobbyPlayers'), players);
    $('start').hidden = !host;
    $('start').disabled = operation || players.length < 2 || session.meta.phase !== 'lobby';
    $('roomMessage').textContent = session.meta.phase === 'running' ? 'Sincronizando a partida…' :
      players.length < 2 ? 'Envie o link a um amigo para iniciar.' : host ? 'Equipe pronta. Inicie quando quiser.' : 'Aguardando o anfitrião iniciar.';
  }

  function changeView() {
    $('menu').hidden = Boolean(session || simulation);
    $('lobby').hidden = !session || Boolean(snapshot);
    $('stage').hidden = !snapshot;
    syncAudio();
    syncAimControl();
    if (visible && snapshot && !frame) frame = requestAnimationFrame(renderFrame);
  }

  function syncAudio() { audio.setActive(Boolean(visible && !document.hidden && snapshot)); }

  function syncHud(view) {
    const mine = view.players.find(entry => entry.id === player()?.id) || view.players[0];
    if (mine) {
      const weaponName=(ARMORY[mine.weapon]||ARMORY.pistol).name;
      if ($('swap').textContent !== weaponName) $('swap').textContent=weaponName;
      $('swap').disabled=!mine.weapon;
      $('health').textContent = `${mine.hp} PV`;
      const magazine = mine.magazine;
      $('ammo').textContent = mine.reloadTime > 0 ? 'Recarregando…' : Number.isFinite(magazine) ? `${magazine} / ${mine.ammo-magazine} munição` : `${mine.ammo} munição`;
      $('syringes').textContent = `${mine.syringes} adrenalina`;
      $('badge').hidden = !mine.carrying;
      $('bandage').textContent = 'Bandagem '+(mine.bandages||0);
      $('kit').textContent = 'Kit '+(mine.kits||0);
      $('stamina').value = mine.stamina ?? 1;
      for (const [control,count] of [['syringes',mine.syringes],['bandage',mine.bandages],['kit',mine.kits]]) {
        $(control).disabled=!mine.weapon||!count||mine.status==='dead'||control!=='syringes'&&mine.status==='down';
      }
      const listener=mine.status==='dead'?view.players.find(member=>member.status==='alive')||mine:mine;
      audio.update(view,listener,listener===mine?yaw:listener.angle);
      const hit=view.shots.findLast(shot=>shot.id>lastImpact&&shot.owner===mine.id&&shot.impact);
      if(hit) {
        lastImpact=hit.id;
        $('reticle').getAnimations().forEach(animation=>animation.cancel());
        $('reticle').animate([{scale:1.25,color:'#fc9e64'},{scale:1,color:'#f1ead8'}],{duration:200});
      }
    }
    $('wave').textContent = view.phase === 'preparing' ? `Prepare-se · ${Math.max(0, Math.ceil(view.timer))} s` :
      view.phase === 'intermission' ? `Intervalo · ${Math.max(0, Math.ceil(view.timer))} s` : `Onda ${view.round}/${WAVES}`;
    $('remaining').textContent = view.phase === 'wave' ? `${view.enemies.length + view.queued} ameaças` : '';
    if ($('event').textContent !== view.event) $('event').textContent = view.event;
    drawRoster($('team'), view.players);
    $('result').hidden = !DONE.has(view.phase);
    if (DONE.has(view.phase)) {
      releaseMouse();
      $('resultTitle').textContent = view.phase === 'won' ? 'A equipe sobreviveu' : 'Fim da partida';
      $('resultStats').textContent = `${view.round} de ${WAVES} ondas alcançadas · ${view.kills} criaturas derrotadas`;
    }
    const nextHint = actionHint(view, mine);
    if ($('interaction').textContent !== nextHint) $('interaction').textContent = nextHint;
  }

  function actionHint(view,mine) {
    if(!mine||DONE.has(view.phase))return '';
    if(mine.status==='dead')return 'Espectador · sua equipe pode recuperar seu crachá';
    if(mine.status==='down')return mine.syringes ? (touchLayout.matches?'Toque em adrenalina para se levantar':'X · use adrenalina para se levantar') : 'Caído · aguarde um aliado com adrenalina';
    const close = (object, radius) => Math.hypot(object.x-mine.x,object.y-mine.y)<radius;
    const action = touchLayout.matches ? 'Interagir' : 'E';
    if(mine.carrying&&close(RESCUE,RESCUE.radius))return `${action} · depositar crachá na van`;
    if(view.players.some(ally=>ally.id!==mine.id&&ally.status==='down'&&close(ally,51)))
      return mine.syringes ? `Segure ${action} · reanimar aliado` : 'Você precisa de adrenalina para reanimar';
    if(view.loot.some(item=>close(item,43)))return `${action} · recolher suprimento`;
    return mine.carrying?'Leve o crachá à van iluminada':'';
  }

  function pressed(...keys) { return keys.some(key => keyboard.has(key)); }
  function queueAction(action) { actionUntil.set(action,performance.now()+550); }
  function movementAxes() {
    const strafe = stick ? stick.x : Number(pressed('KeyD','ArrowRight')) - Number(pressed('KeyA','ArrowLeft'));
    const forward = stick ? -stick.y : Number(pressed('KeyW','ArrowUp')) - Number(pressed('KeyS','ArrowDown'));
    return {strafe,forward};
  }
  function input() {
    if (!visible || document.hidden || DONE.has(snapshot?.phase)) return { x: 0, y: 0, angle:yaw, pitch, fire: false, use: false, reload:false, light };
    const {strafe,forward}=movementAxes();
    const now=performance.now();
    const actions=Object.fromEntries([...actionUntil].filter(([,until])=>now<until).map(([action])=>[action,true]));
    return { ...movementFromView(strafe,forward,yaw), angle:yaw, pitch,
      fire: firePointer || touchFire, use: touchUse || pressed('KeyE'), reload:reloadPressed,
      ...actions, sprint:touchSprint||pressed('ShiftLeft','ShiftRight'), light };
  }

  function stopControls() {
    keyboard.clear(); actionUntil.clear();
    firePointer=touchFire=touchUse=reloadPressed=aiming=touchAim=touchSprint=false;
    stick=null; lookPointer=null; if (knob) knob.style.transform='';
  }
  function releaseMouse() { if (document.pointerLockElement === canvas) document.exitPointerLock(); }

  function renderFrame(now) {
    if (!visible || !snapshot) { frame = 0; return; }
    const {strafe,forward}=movementAxes();
    renderer?.draw(snapshot, player()?.id || snapshot.players[0]?.id, now, {yaw,pitch,light,strafe,forward,aiming:aiming||touchAim});
    frame = requestAnimationFrame(renderFrame);
  }

  function updateSnapshot(next) {
    const newMatch = !snapshot;
    snapshot = next;
    if (newMatch) {
      audio.reset(); lastImpact=-1; yaw = -Math.PI/2; pitch = 0; light = true; dragAim = false; notice('');
      try { renderer ||= createNightmareRenderer(canvas); renderer.reset(); }
      catch { notice('O navegador não conseguiu iniciar o 3D. Confira se a aceleração gráfica está disponível.'); }
    }
    syncHud(next); changeView();
    if (newMatch && visible) canvas.focus({ preventScroll: true });
  }

  function teardown() {
    const previous = session;
    session = null; simulation = null; snapshot = null; finalSaved = false; releaseMouse(); stopControls();
    clearInterval(interval); clearInterval(inputInterval); interval = inputInterval = 0;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    previous?.listeners.forEach(unsubscribe => unsubscribe());
    changeView();
    return previous;
  }

  async function leave() {
    const current = teardown();
    if (!current) { notice(''); return; }
    if (current.isHost) {
      await remove(ref(db, current.path));
    } else {
      await remove(ref(db, `${current.path}/inputs/${current.uid}`));
      await remove(ref(db, `${current.path}/seats/${current.slot}`));
    }
    await Promise.all(current.disconnects.map(task => task.cancel().catch(() => {})));
    notice('Você saiu da sala.');
  }

  function publishInput(current) {
    if (session !== current || current.inputWriting) return;
    if (current.meta?.phase !== 'running' || DONE.has(snapshot?.phase)) return;
    current.inputWriting = true;
    const {angle,pitch:aimPitch,reload,x,y,fire,use,light,...actions}=input();
    const host=snapshot?.players[0];
    const networkAngle=typeof host?.pitch==='number' ? packAim(angle,aimPitch,reload,host.weapon?actions:{}) : angle;
    reloadPressed=false;
    set(ref(db, `${current.path}/inputs/${current.uid}`), { x,y,fire,use,light,angle:networkAngle,at:serverTimestamp() })
      .catch(error => { if (session === current) notice(failure(error)); })
      .finally(() => { current.inputWriting = false; });
  }

  function attach(code, entry, isHost, slot) {
    const path = `${ROOT}/${code}`;
    const current = { code, path, uid: entry.id, slot, isHost, listeners: [], disconnects: [], inputs: new Map(), seats: {}, meta: null };
    session = current;
    const roomRef = ref(db, path);
    function listen(child, receive) {
      current.listeners.push(onValue(ref(db, `${path}/${child}`), value => { if (session === current) receive(value.val()); }, error => {
        if (session === current) { teardown(); notice(failure(error)); }
      }));
    }
    const disconnectPaths = isHost ? [roomRef] : [ref(db, `${path}/inputs/${entry.id}`), ref(db, `${path}/seats/${slot}`)];
    for (const target of disconnectPaths) {
      const task = onDisconnect(target); current.disconnects.push(task);
      task.remove().catch(() => { if (session === current) notice('A conexão ainda está sendo estabelecida.'); });
    }
    listen('meta', meta => {
      if (!meta) { teardown(); notice('O anfitrião encerrou a sala.'); return; }
      current.meta = meta; renderLobby();
    });
    listen('seats', seats => {
      if (!seats) { teardown(); notice('O anfitrião encerrou a sala.'); return; }
      current.seats = seats;
      if (!roster().some(member => member.id === current.uid)) { teardown(); notice('Você saiu da sala.'); return; }
      renderLobby();
    });
    if (isHost) listen('inputs', value => {
      const now = performance.now();
      for (const [id, row] of Object.entries(value || {})) if (current.inputs.get(id)?.at !== row.at) current.inputs.set(id, { ...row, receivedAt: now });
    });
    else {
      listen('snapshot', value => {
        if (typeof value !== 'string' || value.length > 28000) return;
        try {
          const data = JSON.parse(value);
          if (['preparing','wave','intermission','won','lost'].includes(data.phase) &&
              ['players','enemies','loot','shots'].every(key => Array.isArray(data[key])) && data.players.some(p => p.id === current.uid)) updateSnapshot(data);
        } catch { notice('Aguardando a atualização da partida…'); }
      });
      inputInterval = setInterval(() => publishInput(current), 115);
    }
    changeView();
  }

  async function createRoom() {
    const entry = player(); if (!entry) throw new Error('Entre na sua conta para criar a sala.');
    const code = makeCode(), path = `${ROOT}/${code}`;
    const offset = Number((await get(ref(db, '.info/serverTimeOffset')).catch(() => null))?.val() || 0);
    await set(ref(db, path), { meta: { host: entry.id, phase: 'lobby', expiresAt: Date.now() + offset + ROOM_LIFETIME }, seats: { p0: entry } });
    attach(code, entry, true, 'p0'); notice('Sala criada. Compartilhe o link com seus amigos.');
  }

  async function joinRoom(code) {
    const entry = player(); if (!entry) throw new Error('Entre na sua conta para entrar na sala.');
    code = code.trim().toUpperCase();
    if (!ROOMS.test(code)) throw new Error('Digite o código de 12 caracteres da sala.');
    const path = `${ROOT}/${code}`, room = (await get(ref(db, path))).val();
    if (!room?.meta) throw new Error('A sala não existe ou já foi encerrada.');
    if (room.meta.host === entry.id) throw new Error('Você já é o anfitrião. Abra a aba original da sala.');
    const known = SLOTS.find(slot => room.seats?.[slot]?.id === entry.id);
    if (known) { attach(code, entry, false, known); return; }
    if (room.meta.phase !== 'lobby') throw new Error('A partida já começou. Peça ao anfitrião um link para a próxima.');
    for (const slot of SLOTS.slice(1).filter(candidate => !room.seats?.[candidate])) {
      const claim = await runTransaction(ref(db, `${path}/seats/${slot}`), value => value ? undefined : entry, { applyLocally: false })
        .catch(error => { if (/permission.denied/i.test(`${error?.code || ''} ${error?.message || ''}`)) return null; throw error; });
      if (claim?.committed) { attach(code, entry, false, slot); notice('Você entrou na equipe.'); return; }
    }
    throw new Error('A sala está cheia ou a partida já começou.');
  }

  async function writeSnapshot(current, now) {
    if (writing || session !== current || now - sentAt < 108 || finalSaved) return;
    writing = true; sentAt = now;
    const ending = DONE.has(snapshot.phase);
    try {
      await set(ref(db, `${current.path}/snapshot`), JSON.stringify(snapshot));
      if (ending && session === current) finalSaved = true;
    } catch (error) { if (session === current) notice(failure(error)); }
    finally { writing = false; }
  }

  function runSimulation(team) {
    simulation = createNightmare(team);
    animationAt = performance.now(); sentAt = 0; finalSaved = false;
    updateSnapshot(simulation.state);
    clearInterval(interval);
    interval = setInterval(() => {
      if (!simulation || !snapshot) return;
      const now = performance.now(), dt = (now - animationAt) / 1000;
      animationAt = now;
      const current = session, localId = current?.uid || team[0].id;
      if (!current && !visible) return;
      const inputs = new Map([[localId, input()]]);
      reloadPressed=false;
      const present = current ? new Set(roster().map(p => p.id)) : null;
      if (current) for (const [id, row] of current.inputs) {
        if (now - row.receivedAt < 560) inputs.set(id, row);
        if (now - row.receivedAt > 15000) present.delete(id);
      }
      simulation.step(dt, inputs, present); syncHud(snapshot);
      if (current) writeSnapshot(current, now);
      if (DONE.has(snapshot.phase) && (!current || finalSaved)) { clearInterval(interval); interval = 0; }
    }, 50);
  }

  async function startRoom() {
    const current = session;
    if (!current?.isHost || current.meta?.phase !== 'lobby' || roster().length < 2) return;
    const meta = ref(db, `${current.path}/meta/phase`);
    await set(meta, 'running');
    const seats = (await get(ref(db, `${current.path}/seats`))).val() || {};
    const team = SLOTS.map(slot => seats[slot]).filter(Boolean);
    if (team.length < 2) { await set(meta, 'lobby'); throw new Error('São necessários pelo menos dois jogadores na sala.'); }
    if (session === current) runSimulation(team);
  }

  function acceptKey(event, down) {
    if (!visible || !snapshot || event.target?.closest?.('input,textarea,select,[contenteditable=true]')) return;
    if (event.code === 'Space' && event.target?.closest?.('button')) return;
    if (!KEY_TO_AXIS.has(event.code) && !ACTION_KEYS.has(event.code) && !['KeyE','KeyF','KeyR','ShiftLeft','ShiftRight'].includes(event.code)) return;
    event.preventDefault();
    if (event.code === 'KeyF') { if (down && !event.repeat) light = !light; return; }
    if (event.code === 'KeyR') { if (down && !event.repeat) reloadPressed=true; return; }
    if (ACTION_KEYS.has(event.code)) { if (down && !event.repeat) queueAction(ACTION_KEYS.get(event.code)); return; }
    if (down) keyboard.add(event.code); else keyboard.delete(event.code);
  }
  window.addEventListener('keydown', event => acceptKey(event, true));
  window.addEventListener('keyup', event => acceptKey(event, false));
  window.addEventListener('blur', stopControls);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopControls(); syncAudio(); });

  function syncAimControl() {
    $('aimPrompt').hidden = !snapshot || DONE.has(snapshot.phase) || touchLayout.matches || dragAim || document.pointerLockElement === canvas;
  }
  function rotate(dx,dy,gain) {
    yaw = Math.atan2(Math.sin(yaw+dx*gain),Math.cos(yaw+dx*gain));
    pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH,pitch-dy*gain));
  }
  function allowDragAim() { dragAim=true;syncAimControl();notice('Arraste para mirar. Use o clique para disparar.'); }
  function lockAim() {
    canvas.focus({preventScroll:true});
    if (!canvas.requestPointerLock) { allowDragAim(); return; }
    try { canvas.requestPointerLock()?.catch(allowDragAim); } catch { allowDragAim(); }
  }
  $('aim').addEventListener('click',lockAim);
  document.addEventListener('pointerlockchange',()=>{firePointer=aiming=false;syncAimControl();});
  document.addEventListener('pointerlockerror',()=>{if(visible&&snapshot)allowDragAim();});
  document.addEventListener('mousemove',event=>{
    if(visible&&snapshot&&document.pointerLockElement===canvas)rotate(event.movementX,event.movementY,aiming?.00135:.0025);
  });
  touchLayout.addEventListener('change',syncAimControl);
  canvas.addEventListener('pointerdown', event => {
    if(!snapshot||DONE.has(snapshot.phase))return;
    canvas.focus({preventScroll:true});
    if(document.pointerLockElement===canvas)return;
    if(event.pointerType==='touch'||touchLayout.matches||dragAim){
      lookPointer={id:event.pointerId,x:event.clientX,y:event.clientY};canvas.setPointerCapture(event.pointerId);
    }
  });
  canvas.addEventListener('pointermove',event=>{
    if(lookPointer?.id!==event.pointerId)return;
    rotate(event.clientX-lookPointer.x,event.clientY-lookPointer.y,(aiming||touchAim) ? .0031 : .006);
    lookPointer.x=event.clientX;lookPointer.y=event.clientY;
  });
  const release = event => { firePointer = false; if(lookPointer?.id===event.pointerId)lookPointer=null; };
  canvas.addEventListener('pointerup', release); canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('lostpointercapture',release);
  canvas.addEventListener('contextmenu',event=>event.preventDefault());
  canvas.addEventListener('mousedown',event=>{
    if(!snapshot||DONE.has(snapshot.phase))return;
    if(event.button===2){event.preventDefault();aiming=true;}
    if(event.button===0&&(document.pointerLockElement===canvas||dragAim))firePointer=true;
  });
  window.addEventListener('mouseup',event=>{if(event.button===0)firePointer=false;if(event.button===2)aiming=false;});
  function hold(button, callback) {
    button.addEventListener('pointerdown', event => {
      event.preventDefault(); button.setPointerCapture(event.pointerId); callback(true, event);
    });
    button.addEventListener('pointerup', () => callback(false));
    button.addEventListener('pointercancel', () => callback(false));
  }
  const joystick = $('stick'), knob = joystick.querySelector('i');
  function steer(event) {
    const bounds = joystick.getBoundingClientRect(), length = bounds.width * .38;
    let x = (event.clientX - bounds.left - bounds.width / 2) / length;
    let y = (event.clientY - bounds.top - bounds.height / 2) / length;
    const norm = Math.max(1, Math.hypot(x, y)); x /= norm; y /= norm; stick = { x, y, id: event.pointerId };
    knob.style.transform = `translate(${x * length}px,${y * length}px)`;
  }
  hold(joystick, (active, event) => {
    if (active) steer(event); else { stick = null; knob.style.transform = ''; }
  });
  joystick.addEventListener('pointermove', event => { if (stick?.id === event.pointerId) steer(event); });
  hold($('fire'), value => { touchFire = value; });
  hold($('use'), value => { touchUse = value; });
  hold($('aimTouch'),value=>{touchAim=value;});
  hold($('sprint'),value=>{touchSprint=value;});
  $('jump').addEventListener('click',()=>queueAction('jump'));
  for (const [control,action] of [['swap','swap'],['syringes','adrenaline'],['bandage','bandage'],['kit','kit']]) {
    $(control).addEventListener('click',()=>queueAction(action));
  }
  $('ammo').addEventListener('click',()=>{reloadPressed=true;});
  $('light').addEventListener('click', () => { light = !light; });
  $('sound').addEventListener('click', async () => {
    const soundEnabled=await audio.toggle();
    $('sound').textContent = soundEnabled ? 'Som ligado' : 'Som desligado'; $('sound').setAttribute('aria-pressed', String(soundEnabled));
  });

  $('roomForm').addEventListener('submit', event => { event.preventDefault(); run(() => joinRoom($('codeInput').value)); });
  $('create').addEventListener('click', () => run(createRoom));
  $('start').addEventListener('click', () => run(startRoom));
  $('practice').addEventListener('click', () => { notice(''); runSimulation([player() || { id: 'solo', name: 'Você' }]); });
  $('copy').addEventListener('click', () => run(async () => {
    if (!session) return;
    const url = new URL('/', location.origin); url.searchParams.set('nightmare', session.code); url.hash = '#games/entre-pesadelos';
    await navigator.clipboard.writeText(url.href); notice('Link da sala copiado.');
  }));
  for (const button of root.querySelectorAll('[data-nm-exit]')) button.addEventListener('click', () => run(leave));
  const linkCode = new URLSearchParams(location.search).get('nightmare');
  if (ROOMS.test(linkCode || '')) $('codeInput').value = linkCode;
  $('codeInput').disabled = false;
  $('practice').disabled = false;
  locked(false);
  notice('');
  changeView();
  return { show(value) { visible = value; if (!value) {releaseMouse();stopControls();} changeView(); },
    authChanged() { if (session && session.uid !== player()?.id) teardown(); } };
}
