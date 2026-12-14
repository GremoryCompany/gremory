// Sanatório São Lázaro — simulação pura (sem DOM). Unidade = 1 ladrilho da planta.
// O anfitrião roda esta simulação; os convidados só enviam comandos e recebem o estado.

export const W = 74, H = 34;
export const PLAYER_RADIUS = .3;
export const WALK = 2.7, RUN = 4.7;
export const START_DELAY = 22;          // segundos até O Interno acordar
export const BLEED = 30;                // segundos para reanimar um caído
export const GAME = 'sanatorio';

export const ROOMS = [
  { id: 'enfermaria', name: 'Enfermaria · Ala B', x: 3, y: 3, w: 11, h: 10, floor: 'ladrilho', wall: 'verde' },
  { id: 'posto', name: 'Posto de Enfermagem', x: 15, y: 6, w: 6, h: 7, floor: 'ladrilho', wall: 'verde' },
  { id: 'lavanderia', name: 'Lavanderia', x: 26, y: 3, w: 10, h: 10, floor: 'molhado', wall: 'azulejo' },
  { id: 'vestiario', name: 'Vestiário', x: 37, y: 3, w: 8, h: 10, floor: 'ladrilho', wall: 'azulejo' },
  { id: 'corredor', name: 'Corredor central', x: 3, y: 15, w: 42, h: 3, floor: 'granilite', wall: 'verde' },
  { id: 'galeria', name: 'Galeria de serviço', x: 22, y: 3, w: 3, h: 28, floor: 'granilite', wall: 'verde' },
  { id: 'necroterio', name: 'Necrotério', x: 3, y: 20, w: 9, h: 10, floor: 'azulejo', wall: 'azulejo' },
  { id: 'caldeiras', name: 'Casa de Caldeiras', x: 13, y: 20, w: 8, h: 10, floor: 'concreto', wall: 'concreto' },
  { id: 'recepcao', name: 'Recepção', x: 26, y: 20, w: 10, h: 11, floor: 'xadrez', wall: 'lambri' },
  { id: 'maquinas', name: 'Casa de Máquinas', x: 37, y: 20, w: 8, h: 10, floor: 'concreto', wall: 'concreto' },
  { id: 'patio', name: 'Pátio', x: 27, y: 32, w: 8, h: 2, floor: 'terra', wall: 'concreto', outside: true },
  // subsolo (desenhado à direita da planta; ligado pela escada norte da galeria)
  { id: 'escadaS', name: 'Subsolo · Escada', x: 50, y: 1, w: 3, h: 3, floor: 'concreto', wall: 'concreto', level: -1, stair: true },
  { id: 'corredorS', name: 'Subsolo · Corredor', x: 50, y: 5, w: 23, h: 2, floor: 'molhado', wall: 'concreto', level: -1 },
  { id: 'oficina', name: 'Subsolo · Oficina', x: 50, y: 8, w: 7, h: 7, floor: 'concreto', wall: 'concreto', level: -1 },
  { id: 'eletro', name: 'Subsolo · Sala de Eletroterapia', x: 58, y: 8, w: 7, h: 7, floor: 'azulejo', wall: 'azulejo', level: -1 },
  { id: 'caixa', name: "Subsolo · Caixa d'água", x: 66, y: 8, w: 7, h: 7, floor: 'molhado', wall: 'concreto', level: -1 },
  { id: 'arquivo', name: 'Subsolo · Arquivo morto', x: 58, y: 1, w: 15, h: 3, floor: 'ladrilho', wall: 'lambri', level: -1 },
  // 2º andar (ligado pela escada sul da galeria)
  { id: 'escadaU', name: '2º andar · Escada', x: 50, y: 30, w: 3, h: 3, floor: 'granilite', wall: 'verde', level: 1, stair: true },
  { id: 'corredorU', name: '2º andar · Corredor das celas', x: 50, y: 26, w: 23, h: 2, floor: 'granilite', wall: 'verde', level: 1 },
  { id: 'cela1', name: '2º andar · Cela 1', x: 54, y: 19, w: 4, h: 5, floor: 'concreto', wall: 'acolchoado', level: 1 },
  { id: 'cela2', name: '2º andar · Cela 2', x: 59, y: 19, w: 4, h: 5, floor: 'concreto', wall: 'acolchoado', level: 1 },
  { id: 'cela3', name: '2º andar · Cela 3', x: 64, y: 19, w: 4, h: 5, floor: 'concreto', wall: 'acolchoado', level: 1 },
  { id: 'diretor', name: '2º andar · Sala do Diretor', x: 69, y: 19, w: 4, h: 5, floor: 'xadrez', wall: 'lambri', level: 1 },
  { id: 'capela', name: '2º andar · Capela', x: 55, y: 29, w: 12, h: 4, floor: 'ladrilho', wall: 'lambri', level: 1 },
];
export const levelOf = (x, y) => x < 48 ? 0 : y < 17 ? -1 : 1;
export const LEVEL_NAMES = { '-1': 'Subsolo', 0: 'Térreo', 1: '2º andar' };

const DOOR_CELLS = [
  [8, 13], [8, 14], [9, 13], [9, 14], [17, 13], [17, 14], [30, 13], [30, 14], [31, 13], [31, 14],
  [40, 13], [40, 14], [7, 18], [7, 19], [16, 18], [16, 19], [30, 18], [30, 19], [31, 18], [31, 19],
  [40, 18], [40, 19], [14, 9], [21, 9], [25, 8], [21, 25], [25, 25],
];
// passagens dos andares novos: [x, y, sala]
const PASSAGES = [
  [51, 4, 'corredorS'], [53, 7, 'corredorS'], [61, 7, 'corredorS'], [69, 7, 'corredorS'], [65, 4, 'corredorS'],
  [51, 28, 'corredorU'], [51, 29, 'corredorU'], [55, 24, 'corredorU'], [55, 25, 'corredorU'], [60, 24, 'corredorU'], [60, 25, 'corredorU'],
  [65, 24, 'corredorU'], [65, 25, 'corredorU'], [70, 24, 'corredorU'], [70, 25, 'corredorU'], [60, 28, 'corredorU'],
];
// Portas internas: 'h' = folha ao longo de x na linha y; 'v' = folha ao longo de y na linha x. Dobradiça no início.
export const DOORS = [
  { id: 'enf', axis: 'h', x: 8, y: 14, len: 2 }, { id: 'posto', axis: 'h', x: 17, y: 14, len: 1 },
  { id: 'lav', axis: 'h', x: 30, y: 14, len: 2 }, { id: 'vest', axis: 'h', x: 40, y: 14, len: 1 },
  { id: 'necro', axis: 'h', x: 7, y: 19, len: 1, closed: true }, { id: 'cald', axis: 'h', x: 16, y: 19, len: 1 },
  { id: 'rec', axis: 'h', x: 30, y: 19, len: 2 }, { id: 'maq', axis: 'h', x: 40, y: 19, len: 1, closed: true },
  { id: 'ep', axis: 'v', x: 14.5, y: 9, len: 1, closed: true }, { id: 'pg', axis: 'v', x: 21.5, y: 9, len: 1 },
  { id: 'gl', axis: 'v', x: 25.5, y: 8, len: 1, closed: true }, { id: 'gc', axis: 'v', x: 21.5, y: 25, len: 1 },
  { id: 'gr', axis: 'v', x: 25.5, y: 25, len: 1 },
  { id: 'ofi', axis: 'h', x: 53, y: 7.5, len: 1, closed: true }, { id: 'ele', axis: 'h', x: 61, y: 7.5, len: 1, closed: true },
  { id: 'cx', axis: 'h', x: 69, y: 7.5, len: 1 }, { id: 'arq', axis: 'h', x: 65, y: 4.5, len: 1, closed: true },
  { id: 'cela1', axis: 'h', x: 55, y: 25, len: 1, closed: true }, { id: 'cela2', axis: 'h', x: 60, y: 25, len: 1, closed: true },
  { id: 'cela3', axis: 'h', x: 65, y: 25, len: 1 }, { id: 'dir', axis: 'h', x: 70, y: 25, len: 1, closed: true },
  { id: 'cap', axis: 'h', x: 60, y: 28.5, len: 1, closed: true },
];
const doorMid = d => d.axis === 'h' ? { x: d.x + d.len / 2, y: d.y } : { x: d.x, y: d.y + d.len / 2 };
export function doorDist(d, p) {
  const nx = d.axis === 'h' ? clamp(p.x, d.x, d.x + d.len) : d.x, ny = d.axis === 'h' ? d.y : clamp(p.y, d.y, d.y + d.len);
  return Math.hypot(p.x - nx, p.y - ny);
}
const doorClosed = (d, state) => state?.doors ? state.doors[d.id] === false : false;
// a linha a→b cruza a folha fechada?
function crossesDoor(d, a, b) {
  if (d.axis === 'h') {
    if ((a.y - d.y) * (b.y - d.y) > 0 || a.y === b.y) return false;
    const x = a.x + (b.x - a.x) * (d.y - a.y) / (b.y - a.y); return x > d.x - .02 && x < d.x + d.len + .02;
  }
  if ((a.x - d.x) * (b.x - d.x) > 0 || a.x === b.x) return false;
  const y = a.y + (b.y - a.y) * (d.x - a.x) / (b.x - a.x); return y > d.y - .02 && y < d.y + d.len + .02;
}
// Escadas: segurar E leva ao outro andar
export const STAIRS = [
  { id: 'desce', label: 'Descer a escada (subsolo)', x: 23.5, y: 3.45, to: { x: 51.5, y: 2.7, a: Math.PI / 2 }, cell: [23, 3], link: [51, 1] },
  { id: 'sobeS', label: 'Subir a escada (térreo)', x: 51.5, y: 1.75, to: { x: 23.5, y: 4.7, a: Math.PI / 2 }, cell: [51, 1], link: [23, 3] },
  { id: 'sobe', label: 'Subir a escada (2º andar)', x: 23.5, y: 30.55, to: { x: 51.5, y: 31.2, a: -Math.PI / 2 }, cell: [23, 30], link: [51, 32] },
  { id: 'desceU', label: 'Descer a escada (térreo)', x: 51.5, y: 32.55, to: { x: 23.5, y: 29.3, a: -Math.PI / 2 }, cell: [51, 32], link: [23, 30] },
];
export const EXIT_CELLS = [[30, 31], [31, 31]];
export const EXIT_Y = 32;

// Móveis que bloqueiam passagem (retângulos em ladrilhos)
export const SOLIDS = [
  ...[3.6, 5.6, 7.6, 9.6, 11.6].map((x, i) => ({ id: `cama${i}`, kind: 'cama', x, y: 3.1, w: .95, h: 1.9 })),
  ...[3.6, 5.6, 11.6].map((x, i) => ({ id: `camaS${i}`, kind: 'cama', x, y: 10.95, w: .95, h: 1.9, flip: true })),
  { id: 'balcao', kind: 'balcao', x: 15.2, y: 6.15, w: 5.6, h: .8 },
  ...[27, 29, 31].map((x, i) => ({ id: `lav${i}`, kind: 'lavadora', x, y: 3.1, w: 1.2, h: 1.1 })),
  { id: 'g2', kind: 'gerador', x: 33.3, y: 3.2, w: 2.2, h: 1.6 },
  { id: 'mesaLav', kind: 'mesa', x: 28, y: 8, w: 3, h: 1.2 },
  ...[37.5, 39, 40.5, 42, 43.5].map((x, i) => ({ id: `arm${i}`, kind: 'armario', x, y: 3.05, w: .9, h: .6 })),
  { id: 'bancoVest', kind: 'banco', x: 38, y: 7.5, w: 6, h: .5 },
  { id: 'gavetas', kind: 'gavetas', x: 3.02, y: 20.5, w: .7, h: 8.5 },
  { id: 'maca1', kind: 'maca', x: 6, y: 22, w: 1, h: 2.2 },
  { id: 'maca2', kind: 'maca', x: 9, y: 22, w: 1, h: 2.2 },
  { id: 'maca3', kind: 'maca', x: 7.5, y: 26, w: 1, h: 2.2 },
  { id: 'g3', kind: 'gerador', x: 13.3, y: 20.3, w: 2.2, h: 1.8 },
  { id: 'cald1', kind: 'caldeira', x: 18.6, y: 21, w: 1.8, h: 1.8 },
  { id: 'cald2', kind: 'caldeira', x: 18.6, y: 26.3, w: 1.8, h: 1.8 },
  { id: 'recepcaoBalcao', kind: 'balcao', x: 28, y: 22.5, w: 4, h: 1 },
  { id: 'bancoRec1', kind: 'banco', x: 34.9, y: 23.5, w: .6, h: 3 },
  { id: 'bancoRec2', kind: 'banco', x: 26.2, y: 26.5, w: .6, h: 2.5 },
  { id: 'barricada', kind: 'barricada', x: 29.4, y: 30.15, w: 3.2, h: .75, dynamic: 'barricade' },
  { id: 'g1', kind: 'gerador', x: 42.3, y: 20.3, w: 2.4, h: 1.8 },
  { id: 'compressor', kind: 'compressor', x: 37.3, y: 23, w: 1.4, h: 1.4 },
  { id: 'bancada1', kind: 'bancada', x: 42.8, y: 27.6, w: 2, h: .9 },
  { id: 'bancada2', kind: 'bancada', x: 37.2, y: 28.2, w: 2, h: .8 },
  // armários de esconderijo (altos)
  { id: 'escH1', kind: 'esconderijo', x: 13.1, y: 7, w: .85, h: 1 },
  { id: 'escH2', kind: 'esconderijo', x: 44.1, y: 9, w: .85, h: 1 },
  { id: 'escH3', kind: 'esconderijo', x: 35.1, y: 9, w: .85, h: 1 },
  { id: 'escH4', kind: 'esconderijo', x: 19, y: 15.05, w: 1, h: .8 },
  { id: 'escH5', kind: 'esconderijo', x: 11.1, y: 26, w: .85, h: 1 },
  { id: 'escH6', kind: 'esconderijo', x: 44.1, y: 24, w: .85, h: 1 },
  { id: 'escH7', kind: 'esconderijo', x: 35.1, y: 28, w: .85, h: 1 },
  { id: 'escH8', kind: 'esconderijo', x: 34, y: 17.15, w: 1, h: .8 },
  // subsolo
  { id: 'degraus', kind: 'degraus', x: 50.55, y: 1, w: 1.9, h: 1.15 },
  { id: 'bancadaO1', kind: 'bancada', x: 50.05, y: 10.5, w: .9, h: 2.2 },
  { id: 'bancadaO2', kind: 'bancada', x: 54.7, y: 8.05, w: 2.2, h: .85 },
  { id: 'estanteO', kind: 'estante', x: 56.35, y: 11, w: .6, h: 3 },
  { id: 'escH9', kind: 'esconderijo', x: 50.1, y: 13.6, w: .85, h: 1 },
  { id: 'eletrochoque', kind: 'eletrochoque', x: 60.8, y: 11, w: 1.4, h: 1.6 },
  { id: 'console', kind: 'console', x: 63.9, y: 8.2, w: 1, h: 1.6 },
  { id: 'macaE', kind: 'maca', x: 58.3, y: 12, w: 1, h: 2.2 },
  { id: 'escH10', kind: 'esconderijo', x: 64.1, y: 12.5, w: .85, h: 1 },
  { id: 'tanque', kind: 'tanque', x: 68, y: 10.2, w: 3.4, h: 3 },
  { id: 'caixaFerr', kind: 'bancada', x: 72.1, y: 12.6, w: .85, h: 1.3 },
  ...[58.4, 61, 66.6, 69.2].map((x, i) => ({ id: `estA${i}`, kind: 'estante', x, y: 1.05, w: 2, h: .6 })),
  { id: 'escH11', kind: 'esconderijo', x: 72.1, y: 2, w: .85, h: 1 },
  // 2º andar
  ...[54.1, 59.1, 64.1].map((x, i) => ({ id: `camaC${i}`, kind: 'cama', x, y: 19.1, w: .95, h: 1.9 })),
  { id: 'mesaDiretor', kind: 'mesaDiretor', x: 70, y: 20, w: 2.4, h: 1 },
  { id: 'estanteD', kind: 'estante', x: 72.35, y: 21.6, w: .6, h: 2 },
  { id: 'escH12', kind: 'esconderijo', x: 66, y: 26.05, w: 1, h: .8 },
  { id: 'altar', kind: 'altar', x: 59.6, y: 31.95, w: 2.8, h: .9 },
  ...[[56, 30], [62.4, 30], [56, 31], [62.4, 31]].map(([x, y], i) => ({ id: `bancoC${i}`, kind: 'bancoIgreja', x, y, w: 2.8, h: .42 })),
  { id: 'escH13', kind: 'esconderijo', x: 66.1, y: 29.2, w: .85, h: 1 },
  // móveis com modelo 3D (Poly Haven, CC0) — a forma vem do arquivo .glb
  { id: 'mCadeira1', kind: 'modelo', model: 'wheelchair_01', x: 12, y: 15.08, w: .55, h: .45, rot: Math.PI / 2 },
  { id: 'mCadeira2', kind: 'modelo', model: 'wheelchair_01', x: 58.3, y: 26.05, w: .55, h: .45, rot: Math.PI / 2 },
  { id: 'mMesaPosto', kind: 'modelo', model: 'metal_office_desk', x: 19.6, y: 11.7, w: 1.2, h: .48, rot: Math.PI },
  { id: 'mEstanteO', kind: 'modelo', model: 'steel_frame_shelves_01', x: 52.2, y: 14.55, w: 1.1, h: .42, rot: Math.PI },
  { id: 'mRack', kind: 'modelo', model: 'worn_metal_rack', x: 64.3, y: 1.03, w: .5, h: .32 },
];

export const HIDES = [
  { id: 'H1', x: 12.55, y: 7.5 }, { id: 'H2', x: 43.55, y: 9.5 }, { id: 'H3', x: 34.55, y: 9.5 },
  { id: 'H4', x: 19.5, y: 16.35 }, { id: 'H5', x: 10.55, y: 26.5 }, { id: 'H6', x: 43.55, y: 24.5 },
  { id: 'H7', x: 34.55, y: 28.5 }, { id: 'H8', x: 34.5, y: 16.45 },
  { id: 'H9', x: 51.45, y: 14.1 }, { id: 'H10', x: 63.55, y: 13 }, { id: 'H11', x: 71.55, y: 2.5 },
  { id: 'H12', x: 66.5, y: 27.4 }, { id: 'H13', x: 65.55, y: 29.7 },
];

export const ITEMS = {
  fusivel: 'Fusível', correia: 'Correia B-52', volante: 'Volante da válvula', alicate: 'Alicate de corte', chave: 'Chave do quadro',
};

// Lugares que podem ser revistados; cada item fica em um deles, sorteado por partida
export const SPOTS = [
  { id: 'L1', item: 'correia', label: 'Revistar lavadora 1', x: 27.6, y: 4.6 },
  { id: 'L2', item: 'correia', label: 'Revistar lavadora 2', x: 29.6, y: 4.6 },
  { id: 'L3', item: 'correia', label: 'Revistar lavadora 3', x: 31.6, y: 4.6 },
  ...[37.95, 39.45, 40.95, 42.45, 43.95].map((x, i) => ({ id: `A${i + 1}`, item: 'fusivel', label: `Abrir armário ${i + 3}`, x, y: 4.1 })),
  { id: 'N1', item: 'volante', label: 'Abrir gaveta 2', x: 4.25, y: 21.6 },
  { id: 'N2', item: 'volante', label: 'Abrir gaveta 5', x: 4.25, y: 24.6 },
  { id: 'N3', item: 'volante', label: 'Abrir gaveta 8', x: 4.25, y: 27.6 },
  { id: 'C1', item: 'volante', label: 'Revistar caixa de ferramentas', x: 71.5, y: 13.25 },
  { id: 'F1', item: 'fusivel', label: 'Revistar arquivo', x: 62, y: 2.3 },
  { id: 'O1', item: 'alicate', label: 'Revistar bancada da oficina', x: 51.5, y: 11.6 },
  { id: 'O2', item: 'alicate', label: 'Revistar bancada da oficina', x: 55.8, y: 9.45 },
  { id: 'E1', item: 'alicate', label: 'Revistar console', x: 63.3, y: 9 },
  { id: 'K1', item: 'chave', label: 'Revistar mesa do diretor', x: 71.2, y: 21.6 },
  { id: 'K2', item: 'chave', label: 'Revistar o altar', x: 61, y: 31.35 },
  { id: 'K3', item: 'chave', label: 'Revistar colchão', x: 59.6, y: 21.6 },
];

export const GENERATORS = {
  g1: { name: 'Gerador 1', room: 'maquinas', x: 43.5, y: 22.55, steps: [
    { label: 'Instalar fusível', item: 'fusivel', hold: 2, noise: 4 },
    { label: 'Encher pressão do compressor', hold: 6, noise: 9 },
    { label: 'Dar partida', hold: 2.2, noise: 15 },
  ] },
  g2: { name: 'Gerador 2', room: 'lavanderia', x: 34.4, y: 5.25, steps: [
    { label: 'Instalar correia', item: 'correia', hold: 2.4, noise: 4 },
    { label: 'Dar partida', hold: 3, noise: 15 },
  ] },
  g3: { name: 'Gerador 3', room: 'caldeiras', x: 14.4, y: 22.55, steps: [
    { label: 'Encaixar volante', item: 'volante', hold: 2, noise: 4 },
    { label: 'Abrir dreno', hold: 3, noise: 8 },
    { label: 'Girar manivela', hold: 4, noise: 15 },
  ] },
};
export const NOTES = [
  { id: 'n1', x: 4.6, y: 6.6, title: 'Prontuário — Interno 31', text: 'Perdeu a visão depois do tratamento de 1958. Desde então reage a qualquer ruído: passos, portas, até respiração. Proibido correr na Ala B.' },
  { id: 'n2', x: 18, y: 7.6, title: 'Escala da noite', text: 'Se as luzes piscarem e uma caixinha de música tocar, APAGUEM A LANTERNA e fiquem parados. Ela não suporta luz. Se ela gritar, ele vem. — Ir. Celeste' },
  { id: 'n3', x: 32.2, y: 9.7, title: 'Manutenção', text: 'A correia do gerador 2 ficou dentro de uma das lavadoras. Não deem partida à noite: o motor é alto demais.' },
  { id: 'n4', x: 7.5, y: 24.7, title: 'Necrotério — inventário', text: 'Gavetas 2, 5 e 8 abertas sem autorização. O volante da válvula de dreno sumiu da caldeira. Quem está mexendo aqui embaixo?' },
  { id: 'n5', x: 39.6, y: 25.8, title: 'Compressor', text: 'Encham a pressão de uma vez só e deem partida logo depois. Ele vai ouvir. Tenham um armário por perto.' },
  { id: 'n6', x: 33, y: 21.6, title: 'Aviso da diretoria', text: 'A porta principal só destrava com o circuito de emergência. Corrente e barricada colocadas a pedido da polícia. NINGUÉM SAI.' },
  { id: 'n7', x: 67, y: 9.1, title: 'Zelador', text: 'Ele aprendeu a usar a escada. Ontem desceu atrás do barulho da bomba d\'água. Portas fechadas o seguram por um instante — só um instante.' },
  { id: 'n8', x: 59.6, y: 9.2, title: 'Eletroterapia — sessão 114', text: 'Interno 31: 12 descargas. Parou de enxergar na 9ª. Continua sorrindo. O alicate da oficina sumiu de novo; procurem nas bancadas.' },
  { id: 'n9', x: 69.6, y: 23.3, title: 'Diretor Albuquerque', text: 'Escondi a chave do quadro de emergência: na minha mesa, no altar da capela ou com o interno da cela 2. Sem ela, a alavanca não desce.' },
];
export const LEVER = { x: 26.55, y: 21.2 };
export const CHAIN = { x: 30.95, y: 29.75 };
export const BARRICADE_HOLD = 9;
export const POWER = { g1: ['maquinas', 'corredor'], g2: ['lavanderia', 'vestiario'], g3: ['caldeiras', 'necroterio', 'escadaS', 'corredorS', 'oficina', 'eletro', 'caixa', 'arquivo'] };

const STARTS = [[6, 7], [7.2, 7], [6, 8.2], [7.2, 8.2]];
const PATROL = ROOMS.filter(r => !r.outside && !r.stair).map(r => [r.x + r.w / 2, r.y + r.h / 2, levelOf(r.x + r.w / 2, r.y + r.h / 2)]);
const COLORS = ['#f3d18c', '#8fe0cf', '#a9c4ff', '#f5a7c6'];
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const finite = v => typeof v === 'number' && Number.isFinite(v) ? v : 0;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// ---- planta -----------------------------------------------------------
export const FLOOR = new Uint8Array(W * H);         // 1 = chão
export const ROOM_AT = new Int8Array(W * H).fill(-1);
ROOMS.forEach((r, index) => {
  for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) { FLOOR[y * W + x] = 1; ROOM_AT[y * W + x] = index; }
});
for (const [x, y] of DOOR_CELLS) FLOOR[y * W + x] = 1;
for (const [x, y] of EXIT_CELLS) { FLOOR[y * W + x] = 1; ROOM_AT[y * W + x] = ROOMS.findIndex(r => r.id === 'recepcao'); }
for (const [x, y] of DOOR_CELLS) if (ROOM_AT[y * W + x] < 0) ROOM_AT[y * W + x] = ROOMS.findIndex(r => r.id === 'corredor');
for (const [x, y, id] of PASSAGES) { FLOOR[y * W + x] = 1; ROOM_AT[y * W + x] = ROOMS.findIndex(r => r.id === id); }

export function roomAt(x, y) {
  const cx = Math.floor(x), cy = Math.floor(y);
  if (cx < 0 || cy < 0 || cx >= W || cy >= H) return null;
  const index = ROOM_AT[cy * W + cx];
  return index >= 0 ? ROOMS[index] : null;
}

export function wallAt(cx, cy, doorOpen = false) {
  if (cx < 0 || cy < 0 || cx >= W || cy >= H) return true;
  if (!doorOpen && cy === 31 && (cx === 30 || cx === 31)) return true;
  return !FLOOR[cy * W + cx];
}

function solidActive(s, state) { return !(s.dynamic === 'barricade' && state?.barricade >= 1); }

export function blocked(x, y, r, state, withSolids = true) {
  const open = !!state?.doorOpen;
  for (let cy = Math.floor(y - r); cy <= Math.floor(y + r); cy++) {
    for (let cx = Math.floor(x - r); cx <= Math.floor(x + r); cx++) {
      if (!wallAt(cx, cy, open)) continue;
      const nx = clamp(x, cx, cx + 1), ny = clamp(y, cy, cy + 1);
      if (Math.hypot(x - nx, y - ny) < r) return true;
    }
  }
  if (state?.doors) for (const d of DOORS) {
    if (!doorClosed(d, state)) continue;
    if (doorDist(d, { x, y }) < r + .06) return true;
  }
  if (withSolids) for (const s of SOLIDS) {
    if (!solidActive(s, state)) continue;
    const nx = clamp(x, s.x, s.x + s.w), ny = clamp(y, s.y, s.y + s.h);
    if (Math.hypot(x - nx, y - ny) < r) return true;
  }
  return false;
}

export function move(actor, dx, dy, r, state, withSolids = true) {
  // passos pequenos para não atravessar paredes em quadros longos
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / .2));
  for (let i = 0; i < steps; i++) {
    if (!blocked(actor.x + dx / steps, actor.y, r, state, withSolids)) actor.x += dx / steps;
    if (!blocked(actor.x, actor.y + dy / steps, r, state, withSolids)) actor.y += dy / steps;
  }
}

// Linha de visão (para o renderer e para sons atrás de paredes)
export function clearLine(a, b, state) {
  const steps = Math.ceil(dist(a, b) / .25);
  for (let i = 1; i < steps; i++) {
    const x = a.x + (b.x - a.x) * i / steps, y = a.y + (b.y - a.y) * i / steps;
    if (wallAt(Math.floor(x), Math.floor(y), !!state?.doorOpen)) return false;
  }
  if (state?.doors) for (const d of DOORS) if (doorClosed(d, state) && crossesDoor(d, a, b)) return false;
  return true;
}

export function cleanInput(value) {
  const x = clamp(finite(value?.x), -1, 1), y = clamp(finite(value?.y), -1, 1);
  const length = Math.max(1, Math.hypot(x, y));
  return { x: x / length, y: y / length, angle: finite(value?.angle) % TAU,
    fire: value?.fire === true, use: value?.use === true, light: value?.light !== false };
}

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---- navegação do monstro (BFS na grade) -------------------------------
const SOLID_CELL = new Uint8Array(W * H);
for (const s of SOLIDS) {
  if (s.dynamic) continue;
  for (let y = Math.floor(s.y); y <= Math.floor(s.y + s.h); y++) for (let x = Math.floor(s.x); x <= Math.floor(s.x + s.w); x++) {
    const cxm = x + .5, cym = y + .5;
    if (cxm > s.x - .15 && cxm < s.x + s.w + .15 && cym > s.y - .15 && cym < s.y + s.h + .15) SOLID_CELL[y * W + x] = 1;
  }
}
const LINKS = new Map(STAIRS.map(s => [s.cell[1] * W + s.cell[0], s.link[1] * W + s.link[0]]));
function pathTo(from, to, state) {
  const open = !!state.doorOpen;
  const start = Math.floor(from.y) * W + Math.floor(from.x);
  let goal = Math.floor(to.y) * W + Math.floor(to.x);
  const ok = i => !wallAt(i % W, Math.floor(i / W), open) && !SOLID_CELL[i];
  if (!ok(goal)) {
    // alvo dentro de móvel: usa a célula livre mais próxima
    let best = -1, bestD = 1e9;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const i = goal + dy * W + dx; if (i < 0 || i >= W * H || !ok(i)) continue;
      const d = dx * dx + dy * dy; if (d < bestD) { bestD = d; best = i; }
    }
    if (best < 0) return [];
    goal = best;
  }
  const prev = new Int32Array(W * H).fill(-1); prev[start] = start;
  const queue = [start];
  for (let q = 0; q < queue.length; q++) {
    const c = queue[q]; if (c === goal) break;
    const x = c % W;
    for (const n of [x > 0 ? c - 1 : -1, x < W - 1 ? c + 1 : -1, c - W, c + W, LINKS.get(c) ?? -1]) {
      if (n < 0 || n >= W * H || prev[n] !== -1 || !ok(n)) continue;
      prev[n] = c; queue.push(n);
    }
  }
  if (prev[goal] === -1) return [];
  const path = [];
  for (let c = goal; c !== start; c = prev[c]) path.push({ x: c % W + .5, y: Math.floor(c / W) + .5, tp: LINKS.get(c) === prev[c] });
  return path.reverse();
}

// ---- partida -------------------------------------------------------------
export function createSanatorio(team, seed = Math.floor(Math.random() * 2 ** 31)) {
  const random = rng(seed);
  const solo = team.length === 1;
  const hidden = {};
  for (const kind of Object.keys(ITEMS)) {
    const options = SPOTS.filter(s => s.item === kind);
    hidden[options[Math.floor(random() * options.length)].id] = kind;
  }
  const state = {
    game: GAME, phase: 'playing', clock: 0, seed, solo,
    players: team.map((entry, slot) => ({
      id: entry.id, name: entry.name, color: COLORS[slot], x: STARTS[slot][0], y: STARTS[slot][1], a: -Math.PI / 2,
      status: 'alive', stamina: 1, tired: false, item: '', hide: '', light: true, run: false, moving: false,
      bleed: 0, prompt: '', progress: 0, lock: false, note: '',
    })),
    monster: { x: 41, y: 25.5, a: Math.PI, mode: 'dormant', moving: false },
    gens: { g1: 0, g2: 0, g3: 0 }, doors: Object.fromEntries(DOORS.map(d => [d.id, !d.closed])), circuit: false, chain: false, barricade: 0, doorOpen: false,
    nurse: null, searched: {}, ground: [], fx: [], event: 'Vocês acordam na enfermaria. Achem um jeito de sair do sanatório.', fxId: 0,
  };
  const internal = { holds: new Map(), prevUse: new Map(), release: new Set(), noises: [], path: [], pathAt: 0, target: null, timer: START_DELAY,
    huntId: '', lastHeard: 0, doorWait: 0, nextNoise: new Map(), nextId: 0, nextScare: 16 + random() * 12, nextNurse: 65 + random() * 35 };

  const gensDone = () => Object.entries(state.gens).filter(([id, n]) => n >= GENERATORS[id].steps.length).length;
  function fx(type, x, y, extra = {}) {
    state.fx.push({ id: ++state.fxId, type, x, y, t: state.clock, ...extra });
    if (state.fx.length > 12) state.fx.shift();
  }
  function noise(x, y, r, src = '') { internal.noises.push({ x, y, r, src, t: state.clock }); }
  function say(text) { state.event = text; }

  function interactionFor(p) {
    if (p.status !== 'alive') return null;
    if (p.hide) return { key: 'unhide', label: 'Sair do armário', instant: true };
    let best = null, bestD = 1.15;
    const consider = (d, value) => { if (d < bestD) { bestD = d; best = value; } };
    for (const other of state.players) {
      if (other !== p && other.status === 'down') consider(dist(p, other) - .2, { key: `revive:${other.id}`, label: `Reanimar ${other.name}`, hold: 3, noise: 3, target: other });
    }
    for (const g of state.ground) consider(dist(p, g), { key: `ground:${g.id}`, label: `Pegar ${ITEMS[g.item]}`, hold: .5, noise: 1, ground: g });
    for (const s of SPOTS) {
      if (state.searched[s.id] && !hidden[s.id]) continue;
      consider(dist(p, s), { key: `spot:${s.id}`, label: s.label, hold: 1.2, noise: 2.5, spot: s });
    }
    for (const [id, g] of Object.entries(GENERATORS)) {
      const step = g.steps[state.gens[id]];
      if (!step) continue;
      if (step.item && p.item !== step.item) consider(dist(p, g), { key: `gen:${id}`, label: `${g.name}: precisa de ${ITEMS[step.item].toLowerCase()}`, locked: true });
      else consider(dist(p, g), { key: `gen:${id}`, label: `${g.name}: ${step.label}`, hold: step.hold, noise: step.noise, gen: id, step });
    }
    if (!state.circuit) {
      consider(dist(p, LEVER), gensDone() < 3 ? { key: 'lever', label: `Quadro de emergência: ${gensDone()}/3 geradores`, locked: true }
        : p.item !== 'chave' ? { key: 'lever', label: 'Quadro trancado: precisa da chave do quadro', locked: true }
        : { key: 'lever', label: 'Destrancar e puxar a alavanca', hold: 1.6, noise: 8 });
    }
    for (const st of STAIRS) consider(dist(p, st), { key: `stairs:${st.id}`, label: st.label, hold: .8, noise: 2, stairs: st });
    if (!state.chain) {
      consider(dist(p, CHAIN), p.item === 'alicate' ? { key: 'chain', label: 'Cortar a corrente', hold: 2.5, noise: 6 }
        : { key: 'chain', label: 'Corrente: precisa de alicate', locked: true });
    } else if (state.barricade < 1) {
      consider(dist(p, CHAIN), { key: 'barricade', label: solo ? 'Desmontar a barricada' : 'Desmontar a barricada (mais rápido em dupla)', hold: BARRICADE_HOLD, noise: 10, shared: true });
    }
    for (const n of NOTES) consider(dist(p, n) + .05, { key: `note:${n.id}`, label: p.note === n.id ? 'Guardar bilhete' : 'Ler bilhete', instant: true, note: n });
    for (const d of DOORS) {
      const open = state.doors[d.id];
      consider(doorDist(d, p) + .3, { key: `door:${d.id}`, label: open ? 'Fechar a porta' : 'Abrir a porta', instant: true, door: d });
    }
    if (!best || best.door) for (const h of HIDES) {
      if (state.players.some(o => o.hide === h.id)) continue;
      consider(dist(p, h), { key: `hide:${h.id}`, label: 'Esconder no armário', instant: true, hide: h });
    }
    return best;
  }

  function toggleDoor(d, who) {
    const open = state.doors[d.id];
    if (open) {
      const actors = [...state.players.filter(o => o.status === 'alive' || o.status === 'down'), state.monster];
      if (actors.some(o => doorDist(d, o) < PLAYER_RADIUS + .12)) { if (who?.id) say('Tem alguém no caminho da porta.'); return false; }
    }
    state.doors[d.id] = !open;
    const mid = doorMid(d);
    fx(open ? 'doorClose' : 'doorOpen', mid.x, mid.y, { door: d.id, who: who?.id || '' });
    noise(mid.x, mid.y, who?.run ? 6 : 3, who?.id || '');
    return true;
  }

  function dropItem(p) {
    if (!p.item) return;
    state.ground.push({ id: ++internal.nextId, item: p.item, x: p.x, y: p.y });
    p.item = '';
  }

  function complete(p, action) {
    if (action.target) {
      action.target.status = 'alive'; action.target.bleed = 0; action.target.stamina = .4;
      say(`${p.name} reanimou ${action.target.name}.`); fx('revive', p.x, p.y);
    } else if (action.ground) {
      state.ground = state.ground.filter(g => g !== action.ground);
      if (p.item) dropItem(p);
      p.item = action.ground.item; say(`${p.name} pegou ${ITEMS[p.item].toLowerCase()}.`);
    } else if (action.spot) {
      state.searched[action.spot.id] = true;
      const found = hidden[action.spot.id];
      if (found) {
        delete hidden[action.spot.id];
        if (p.item) dropItem(p);
        p.item = found; say(`${p.name} encontrou: ${ITEMS[found]}.`); fx('item', action.spot.x, action.spot.y);
      } else { say('Vazio.'); }
    } else if (action.gen) {
      if (action.step.item) p.item = '';
      state.gens[action.gen]++;
      const g = GENERATORS[action.gen];
      if (state.gens[action.gen] >= g.steps.length) {
        noise(g.x, g.y, 22, 'gerador'); fx('gen', g.x, g.y, { gen: action.gen });
        say(`${g.name} ligado! ${gensDone()}/3 geradores. O barulho ecoa pelo prédio…`);
      } else say(`${g.name}: ${action.step.label.toLowerCase()} — feito.`);
    } else if (action.stairs) {
      const to = action.stairs.to;
      internal.release.add(p.id);
      p.x = to.x; p.y = to.y; p.a = to.a; fx('stairs', to.x, to.y, { who: p.id, level: levelOf(to.x, to.y) });
      say(`${p.name} foi para: ${LEVEL_NAMES[levelOf(to.x, to.y)]}.`);
    } else if (action.key === 'lever') {
      p.item = '';
      state.circuit = true; fx('circuit', LEVER.x, LEVER.y); say('O circuito de emergência voltou. A trava da porta principal soltou.');
    } else if (action.key === 'chain') {
      state.chain = true; p.item = ''; fx('chain', CHAIN.x, CHAIN.y); say('Corrente cortada. Falta desmontar a barricada.');
    }
    if (state.circuit && state.chain && state.barricade >= 1 && !state.doorOpen) {
      state.doorOpen = true; fx('door', CHAIN.x, CHAIN.y); noise(CHAIN.x, CHAIN.y, 25, 'porta');
      say('A porta principal abriu! Corram para o pátio!');
    }
  }

  function updatePlayer(p, raw, dt) {
    const input = cleanInput(raw);
    p.a = input.angle; p.light = input.light;
    const usePressed = input.use && !internal.prevUse.get(p.id);
    internal.prevUse.set(p.id, input.use);
    if (p.status === 'down') {
      p.bleed -= dt; p.prompt = `Caído — ${Math.ceil(Math.max(0, p.bleed))} s para alguém te reanimar`; p.progress = 0;
      if (p.bleed <= 0) { p.status = 'dead'; say(`${p.name} não resistiu.`); fx('dead', p.x, p.y); }
      return;
    }
    if (p.status !== 'alive') { p.prompt = ''; p.progress = 0; return; }

    const action = interactionFor(p);
    p.prompt = action?.label || ''; p.lock = !!action?.locked;
    if (action?.instant) {
      p.progress = 0;
      if (usePressed) {
        if (action.key === 'unhide') { p.hide = ''; say(`${p.name} saiu do armário.`); }
        else if (action.note) { p.note = p.note === action.note.id ? '' : action.note.id; }
        else if (action.door) { toggleDoor(action.door, p); }
        else {
          const m = state.monster;
          const hunting = m.mode === 'hunt' && internal.huntId === p.id && dist(m, p) < 2.4;
          p.hide = action.hide.id; p.x = action.hide.x; p.y = action.hide.y; p.moving = false; p.run = false;
          fx('hide', p.x, p.y);
          if (hunting) { catchPlayer(p, 'O Interno ouviu a porta do armário.'); return; }
        }
      }
    }
    if (p.note) { const n = NOTES.find(x => x.id === p.note); if (!n || dist(p, n) > 1.5) p.note = ''; }
    if (p.hide) { p.moving = false; p.run = false; p.stamina = Math.min(1, p.stamina + dt * .2); internal.holds.delete(p.id); return; }

    // segurar E
    // depois de usar a escada, precisa soltar o E (senão volta pelo outro lado)
    if (!input.use) internal.release.delete(p.id);
    const holding = input.use && action && !action.locked && !action.instant && !internal.release.has(p.id);
    if (holding) {
      const current = internal.holds.get(p.id);
      const hold = current?.key === action.key ? current : { key: action.key, t: 0 };
      if (!action.shared) hold.t += dt;
      internal.holds.set(p.id, hold);
      p.progress = action.shared ? state.barricade : clamp(hold.t / action.hold, 0, 1);
      const next = internal.nextNoise.get(p.id) || 0;
      if (state.clock >= next && action.noise) { noise(p.x, p.y, action.noise, p.id); internal.nextNoise.set(p.id, state.clock + .5); }
      if (!action.shared && hold.t >= action.hold) { internal.holds.delete(p.id); p.progress = 0; complete(p, action); }
    } else { internal.holds.delete(p.id); p.progress = 0; }

    // movimento (parado enquanto mexe em algo)
    const mx = holding ? 0 : input.x, my = holding ? 0 : input.y;
    const moving = Math.hypot(mx, my) > .08;
    if (p.tired && p.stamina > .35) p.tired = false;
    const run = moving && input.fire && !p.tired && p.stamina > 0;
    const speed = run ? RUN : WALK * (p.item === 'volante' ? .92 : 1);
    if (moving) move(p, mx * speed * dt, my * speed * dt, PLAYER_RADIUS, state);
    p.moving = moving; p.run = run;
    if (run) { p.stamina = Math.max(0, p.stamina - dt / 6.5); if (p.stamina === 0) { p.tired = true; say(`${p.name} está sem fôlego.`); } }
    else p.stamina = Math.min(1, p.stamina + dt * (moving ? .09 : .16));
    if (moving) {
      const next = internal.nextNoise.get(`step:${p.id}`) || 0;
      if (state.clock >= next) { noise(p.x, p.y, run ? 7.5 : 2.3, p.id); internal.nextNoise.set(`step:${p.id}`, state.clock + .4); }
    }
    if (p.y >= EXIT_Y && p.x < 48 && state.doorOpen) {
      p.status = 'escaped'; p.moving = false; dropItem(p); say(`${p.name} escapou do sanatório!`); fx('escape', p.x, p.y);
    }
  }

  function catchPlayer(p, why) {
    const m = state.monster;
    dropItem(p); p.hide = ''; p.moving = false;
    if (solo) { p.status = 'dead'; } else { p.status = 'down'; p.bleed = BLEED; }
    fx('caught', p.x, p.y, { who: p.id });
    say(solo ? `${why} Você foi pego.` : `${why} ${p.name} caiu! Reanimem antes que seja tarde.`);
    m.mode = 'retreat'; internal.timer = 7; internal.huntId = '';
    const far = PATROL.reduce((best, pt) => Math.hypot(pt[0] - p.x, pt[1] - p.y) > Math.hypot(best[0] - p.x, best[1] - p.y) ? pt : best, PATROL[0]);
    internal.target = { x: far[0], y: far[1] }; internal.pathAt = -1;
  }

  function updateMonster(dt) {
    const m = state.monster;
    const hearing = 1 + gensDone() * .13;
    if (m.mode === 'dormant') {
      internal.timer -= dt;
      if (internal.timer <= 0) { m.mode = 'patrol'; say('Algo arrasta os pés no andar de baixo… O Interno acordou. Ele é cego, mas ouve tudo.'); fx('wake', m.x, m.y); }
      internal.noises = []; return;
    }
    // ouvir
    let heard = null;
    for (const n of internal.noises) {
      const d = Math.hypot(n.x - m.x, n.y - m.y);
      const muffled = levelOf(m.x, m.y) !== levelOf(n.x, n.y) ? .3 : clearLine(m, n, state) ? 1 : .62;
      const reach = n.r * hearing * muffled;
      if (d > reach) continue;
      const score = reach - d;
      if (!heard || score > heard.score) heard = { ...n, d, score };
    }
    internal.noises = [];
    if (heard && m.mode !== 'retreat') {
      const victim = state.players.find(p => p.id === heard.src && p.status === 'alive' && !p.hide);
      if (victim && heard.d < Math.max(5.5, heard.r * hearing * .6)) {
        if (m.mode !== 'hunt') { fx('hunt', m.x, m.y); }
        m.mode = 'hunt'; internal.huntId = victim.id; internal.lastHeard = state.clock;
        internal.target = { x: victim.x, y: victim.y };
      } else if (m.mode !== 'hunt') {
        m.mode = 'investigate'; internal.target = { x: heard.x, y: heard.y }; internal.timer = 9;
      }
      internal.pathAt = -1;
    }
    if (m.mode === 'hunt') {
      const victim = state.players.find(p => p.id === internal.huntId);
      if (!victim || victim.status !== 'alive' || state.clock - internal.lastHeard > 3.5) {
        m.mode = 'investigate'; internal.timer = 6; internal.huntId = '';
      }
    }
    if (m.mode === 'retreat') { internal.timer -= dt; if (internal.timer <= 0) m.mode = 'patrol'; }
    if (m.mode === 'investigate') {
      internal.timer -= dt;
      if (internal.timer <= 0 || (internal.target && dist(m, internal.target) < .7)) { m.mode = 'patrol'; internal.target = null; }
    }
    if (m.mode === 'patrol' && (!internal.target || dist(m, internal.target) < .8)) {
      const ref = state.players.filter(p => p.status === 'alive');
      const who = ref.length && random() < .7 ? ref[Math.floor(random() * ref.length)] : null;
      const lv = who ? levelOf(who.x, who.y) : null;
      const pool = lv === null ? PATROL : PATROL.filter(q => q[2] === lv);
      const pt = (pool.length ? pool : PATROL)[Math.floor(random() * (pool.length || PATROL.length))];
      internal.target = { x: pt[0] + (random() - .5) * 2, y: pt[1] + (random() - .5) * 2 }; internal.pathAt = -1;
    }
    // caminho
    if (internal.target && (internal.pathAt < 0 || state.clock - internal.pathAt > (m.mode === 'hunt' ? .35 : 1.2))) {
      internal.path = pathTo(m, internal.target, state); internal.pathAt = state.clock;
    }
    const speed = { patrol: 1.9, investigate: 2.8, hunt: 4.05, retreat: 3 }[m.mode] * (1 + gensDone() * .05);
    let budget = speed * dt; m.moving = false;
    while (budget > 0 && internal.path.length) {
      const node = internal.path[0];
      const dx = node.x - m.x, dy = node.y - m.y, d = Math.hypot(dx, dy);
      if (d < .08) { internal.path.shift(); continue; }
      if (node.tp) { m.x = node.x; m.y = node.y; internal.path.shift(); fx('monsterStairs', m.x, m.y); budget = 0; break; }
      const door = DOORS.find(dr => doorClosed(dr, state) && crossesDoor(dr, m, { x: m.x + dx / d * Math.min(d, .7), y: m.y + dy / d * Math.min(d, .7) }));
      if (door) {
        internal.doorWait += dt; m.a = Math.atan2(dy, dx);
        if (internal.doorWait >= (m.mode === 'hunt' ? .45 : .9)) {
          internal.doorWait = 0; state.doors[door.id] = true; const mid = doorMid(door);
          fx('doorBang', mid.x, mid.y, { door: door.id });
        }
        budget = 0; break;
      }
      internal.doorWait = 0;
      const stepLen = Math.min(budget, d);
      move(m, dx / d * stepLen, dy / d * stepLen, .34, state, false);
      m.a = Math.atan2(dy, dx); m.moving = true; budget -= stepLen;
      if (Math.hypot(node.x - m.x, node.y - m.y) > d - stepLen * .3) { internal.path.shift(); break; } // preso
    }
    if (m.mode === 'hunt' && !internal.path.length) {
      const victim = state.players.find(p => p.id === internal.huntId);
      if (victim) { const dx = victim.x - m.x, dy = victim.y - m.y, d = Math.hypot(dx, dy); if (d > .01) move(m, dx / d * speed * dt, dy / d * speed * dt, .34, state, false); }
    }
    // pegar
    if (m.mode !== 'retreat') for (const p of state.players) {
      if (p.status !== 'alive' || p.hide) continue;
      if (dist(m, p) < .62) { catchPlayer(p, 'O Interno te agarrou.'); break; }
    }
  }

  // ---- sustos e A Enfermeira ----
  function pointAhead(p, d, side = 0) {
    const a = p.a + side;
    const pt = { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d };
    return !blocked(pt.x, pt.y, .3, state) && clearLine(p, pt, state) ? pt : null;
  }
  function updateEvents(dt, inputs) {
    const m = state.monster;
    const alive = state.players.filter(p => p.status === 'alive' && !p.hide && !(p.y >= EXIT_Y && p.x < 48));
    internal.nextScare -= dt;
    if (internal.nextScare <= 0 && alive.length) {
      internal.nextScare = 20 + random() * 22 - gensDone() * 3;
      const p = alive[Math.floor(random() * alive.length)];
      const kinds = ['slam', 'whisper', 'run', 'blackout', 'cry', 'run', 'blackout'];
      let kind = kinds[Math.floor(random() * kinds.length)];
      let at = { x: p.x + (random() - .5) * 10, y: p.y + (random() - .5) * 10 };
      if (kind === 'run') {
        const ahead = [6, 5, 4.5].map(d => pointAhead(p, d)).find(Boolean);
        if (ahead) at = ahead; else kind = 'whisper';
      }
      if (kind === 'whisper') at = { x: p.x + Math.cos(p.a + Math.PI) * 1.2, y: p.y + Math.sin(p.a + Math.PI) * 1.2 };
      fx('scare', at.x, at.y, { kind, who: p.id, room: roomAt(p.x, p.y)?.id || '', a: p.a + Math.PI / 2 });
    }
    if (m.mode === 'dormant') return;
    if (!state.nurse) {
      internal.nextNurse -= dt;
      if (internal.nextNurse <= 0 && alive.length) {
        internal.nextNurse = 60 + random() * 40;
        const p = alive[Math.floor(random() * alive.length)];
        const pt = pointAhead(p, 3.2) || pointAhead(p, 2.6, Math.PI) || pointAhead(p, 2.4, Math.PI / 2);
        if (pt) {
          state.nurse = { x: pt.x, y: pt.y, a: Math.atan2(p.y - pt.y, p.x - pt.x), target: p.id, phase: 'warn', t: 2.2 };
          fx('nurse', pt.x, pt.y, { who: p.id });
          say(p.id ? `Uma caixinha de música toca perto de ${p.name}… Apague a lanterna (F) e fique parado!` : '');
        }
      }
      return;
    }
    const n = state.nurse, target = state.players.find(p => p.id === n.target);
    n.t -= dt;
    if (target) n.a = Math.atan2(target.y - n.y, target.x - n.x);
    if (!target || target.status !== 'alive' || target.hide) { state.nurse = null; fx('nurseGone', n.x, n.y); return; }
    if (n.phase === 'warn' && n.t <= 0) { n.phase = 'here'; n.t = 3.6; }
    else if (n.phase === 'here') {
      const input = cleanInput(inputs.get(target.id));
      if (input.light || target.moving) {
        fx('nurseScream', n.x, n.y, { who: target.id });
        say(`A Enfermeira gritou! O Interno sabe onde ${target.name} está — corra ou se esconda!`);
        noise(target.x, target.y, 60, target.id);
        m.mode = 'hunt'; internal.huntId = target.id; internal.lastHeard = state.clock + 2.5;
        internal.target = { x: target.x, y: target.y }; internal.pathAt = -1;
        state.nurse = null;
      } else if (n.t <= 0) { fx('nurseGone', n.x, n.y); say('A caixinha de música parou. Ela foi embora.'); state.nurse = null; }
    }
  }

  function updateBarricade(dt, inputs) {
    if (!state.chain || state.barricade >= 1) return;
    let holders = 0;
    for (const p of state.players) {
      if (p.status !== 'alive' || p.hide) continue;
      const input = inputs.get(p.id);
      if (input?.use && dist(p, CHAIN) < 1.15) holders++;
    }
    if (!holders) return;
    const rate = holders >= 2 ? 2.4 : 1;
    state.barricade = Math.min(1, state.barricade + dt * rate / BARRICADE_HOLD);
    if (state.barricade >= 1) {
      say('Barricada desmontada.'); fx('barricade', CHAIN.x, CHAIN.y);
      const anyone = state.players.find(p => p.status === 'alive') || state.players[0];
      complete(anyone, { key: 'barricade-done' });
    }
  }

  function step(dt, inputs = new Map(), present = null) {
    if (state.phase !== 'playing') return state;
    dt = Math.min(dt, .1);
    state.clock += dt;
    for (const p of state.players) {
      if (present && !present.has(p.id) && p.status === 'alive') { p.status = 'dead'; dropItem(p); say(`${p.name} perdeu a conexão.`); }
      updatePlayer(p, inputs.get(p.id), dt);
    }
    updateBarricade(dt, new Map([...inputs].map(([id, v]) => [id, cleanInput(v)])));
    updateEvents(dt, inputs);
    updateMonster(dt);
    const inside = state.players.filter(p => p.status === 'alive' || p.status === 'down').length;
    if (!inside) {
      state.phase = state.players.some(p => p.status === 'escaped') ? 'escaped' : 'lost';
      say(state.phase === 'escaped' ? 'Vocês saíram do Sanatório São Lázaro.' : 'O sanatório ficou com todos.');
    }
    return state;
  }

  return { state, step, interactionFor, debug: { hidden, internal } };
}

// Movimento local do convidado (previsão), mesmas regras de colisão do anfitrião
export function predict(player, input, dt, state) {
  const i = cleanInput(input);
  if (player.status !== 'alive' || player.hide || i.use) return;
  const moving = Math.hypot(i.x, i.y) > .08;
  if (!moving) return;
  const speed = i.fire && !player.tired && player.stamina > 0 ? RUN : WALK;
  move(player, i.x * speed * dt, i.y * speed * dt, PLAYER_RADIUS, state);
}
