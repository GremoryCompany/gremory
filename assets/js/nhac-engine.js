// Lumi & Nox: A Fome da Lua (id interno nhac) — simulação (sem DOM). Plataforma 3D em dupla:
// a criaturinha engole inimigos, copia o poder deles e resolve puzzles com a dupla.
// Eixos: x = para a frente na fase, y = para cima, z = profundidade (negativo = longe da câmera).
// Cada aparelho simula o(s) próprio(s) jogador(es) (stepPlayer); o anfitrião simula o mundo (stepWorld)
// e manda um retrato (pack/applySnapshot). O que o mundo faz com um jogador chega como evento.

export const GRAV = 28, SPEED = 5.4, JUMP = 9.6, FLAP = 5.4, MAX_FLAPS = 4, PUFF_MAX = 2.2, FALL_Y = -14;
export const POWERS = {
  fogo: { n: 'Fogo', c: '#ff7a2a', tip: 'Segure: sopro de fogo. Queima teias, derrete gelo, acende tochas.' },
  gelo: { n: 'Gelo', c: '#8fe3ff', tip: 'Segure: sopro gelado. Congela a água e apaga muralhas de fogo.' },
  pedra: { n: 'Pedra', c: '#a7a3b8', tip: 'Vira pedra: ninguém te machuca. Caia de cima para quebrar chão rachado.' },
  espada: { n: 'Espada', c: '#7ad1ff', tip: 'Golpe de espada: corta espinhos e cordas.' },
  vento: { n: 'Vento', c: '#bfe8ff', tip: 'Aperte: rajada de vento que espanta névoa e gira cata-ventos de longe. Segure no ar para planar.' },
  terra: { n: 'Terra', c: '#c08a4a', tip: 'Aperte: entra no chão e passa por baixo de raízes. Aperte de novo para sair.' },
  faisca: { n: 'Faísca', c: '#ffe14a', tip: 'Descarga elétrica em volta. Carrega os cristais.' },
};
export const ENEMY = {
  sombra: { n: 'Pesadelinho', hp: 1, pw: null, sp: 1.3, r: .45, h: .8 },
  brasa: { n: 'Velinha', hp: 1, pw: 'fogo', sp: 1.1, r: .42, h: .9 },
  geada: { n: 'Floquinho', hp: 1, pw: 'gelo', sp: 1, r: .42, h: .8 },
  rocha: { n: 'Pedregulho', hp: 2, pw: 'pedra', sp: .8, r: .55, h: 1 },
  cavaleiro: { n: 'Armadura Oca', hp: 2, pw: 'espada', sp: 1.9, r: .45, h: 1.3 },
  broto: { n: 'Ventinho', hp: 1, pw: 'vento', sp: 1, r: .42, h: .7, fly: true },
  toupeira: { n: 'Cavuco', hp: 1, pw: 'terra', sp: 1.4, r: .45, h: .8 },
  faisca: { n: 'Fagulha', hp: 1, pw: 'faisca', sp: 1.2, r: .4, h: .8, fly: true },
  morcego: { n: 'Morcego-Sono', hp: 1, pw: null, sp: 2.2, r: .4, h: .6, fly: true },
};

// ---------- fases ----------
// caixa: [x0, x1, z0, z1, topo, base, material]
const B = (x0, x1, z0, z1, y1 = 0, y0 = y1 - 3, m = 'grama') => ({ x0, x1, z0, z1, y0, y1, m });
// fala: [quem, texto, só em dupla?]  quem: A = Lumi, B = Nox, N = narrador, L = a Lua
const S = (x, lines, y = 0) => ({ k: 'story', x, y, lines });

export const LEVELS = [
  {
    name: 'A Vila que Não Acorda', sub: 'Capítulo 1', sky: 0, set: 'vila',
    lane: [[-4, 124, -4.5, 4.5]], spawn: [[0, 0, -1.2], [0, 0, 1.2]],
    cine: { from: [10, 3, 9], to: [30, 7, 12], look: [34, 9, -14] },
    boxes: [
      B(-4, 20, -4.5, 4.5), B(13, 15, -4.5, -2.5, 1.2, -3, 'pedra'),
      B(25, 48, -4.5, 4.5),
      B(48, 68, -4.5, 4.5), B(53, 57, -4.5, -1.5, 1.3, -3, 'pedra'), B(56, 60, -4.5, -2, 2.6, -3, 'pedra'),
      B(68, 92, -4.5, 4.5), B(74, 76, 1, 3, 1.4, -3, 'pedra'), B(78, 80, -3, -1, 2.8, -3, 'pedra'), B(82, 84, 1, 3, 4.2, -3, 'pedra'),
      B(104, 124, -4.5, 4.5),
    ],
    decor: [
      ['dorminhoco', 3, -9, 0, 1.2, .2], ['casa', 11, -10, 0, 1, -.2], ['arvore', 17, -7, 0, 1.2], ['poste', 7, -5.2, 0, 1],
      ['dorminhoco', 31, -9.5, 0, 1.3, .1], ['sonho', 31, -9.5, 0, 1], ['casa', 38, -12, 0, 1.1, .3], ['sonho', 38, -12, 0, 1], ['tumulo', 45, -5.4, 0, 1],
      ['dorminhoco', 52, -10, 0, 1.4, -.1], ['sonho', 52, -10, 0, 1], ['torre', 63, -13, 0, 1], ['poste', 49, -5.2, 0, 1], ['arvore', 66, -7, 0, 1.3],
      ['dorminhoco', 80, -10, 0, 1.2, .2], ['sonho', 80, -10, 0, 1], ['cogumelo', 88, -5.6, 0, 1.2], ['casa', 97, -14, 0, 1.4],
      ['arvore', 108, -7, 0, 1.2], ['torre', 118, -13, 0, 1.3], ['cogumelo', 112, -5.6, 0, 1], ['arvore', 122, -7, 0, 1.6],
    ],
    ents: [
      S(3, [['A', 'Tá tudo quieto demais... ninguém acordou hoje.'], ['B', 'Nem o galo. Nem o padeiro. Nem a vovó Brígida.', 1]]),
      { k: 'enemy', t: 'sombra', x: 9, z: 0 }, { k: 'enemy', t: 'sombra', x: 16, z: 2 },
      { k: 'gem', x: 6, y: 1, z: 0 }, { k: 'gem', x: 14, y: 2.2, z: -3.5 }, { k: 'gem', x: 22.5, y: 2.5, z: 0 },
      S(27, [['A', 'Olha as chaminés! Os sonhos estão saindo das casas e subindo...'], ['B', '...direto pra boca da Lua.', 1]]),
      { k: 'enemy', t: 'brasa', x: 33, z: 1 },
      { k: 'wall', t: 'teia', box: B(40, 41, -4.5, 4.5, 7, 0) },
      { k: 'check', x: 44, z: -4.2 }, { k: 'gem', x: 46, y: 1, z: 2 },
      { k: 'enemy', t: 'sombra', x: 51, z: 2 }, { k: 'enemy', t: 'morcego', x: 60, y: 2.4, z: 0 },
      { k: 'plate', id: 'pa', x: 58, y: 2.6, z: -3.3 }, { k: 'plate', id: 'pb', x: 63, y: 0, z: 2.5 },
      { k: 'crate', x: 51, y: 0, z: 2.6, solo: true },
      { k: 'gate', id: 'g2', box: B(67, 68, -4.5, 4.5, 4.5, 0, 'portao'), when: ['pa', 'pb'], latch: true },
      { k: 'gem', x: 58, y: 3.8, z: -3.3 }, { k: 'food', x: 70, y: .6, z: 0 }, { k: 'check', x: 70, z: -4.2 },
      S(71, [['A', 'Duas tochas apagadas. Alguém apagou de propósito...'], ['B', 'Fogo nelas!', 1]]),
      { k: 'torch', id: 't2', x: 73, y: 0, z: -3.6, keep: true }, { k: 'torch', id: 't3', x: 86, y: 0, z: -3.6, keep: true },
      { k: 'enemy', t: 'brasa', x: 77, z: 2.5 }, { k: 'enemy', t: 'sombra', x: 84, z: -1 },
      { k: 'gem', x: 75, y: 2.4, z: 2 }, { k: 'gem', x: 79, y: 3.8, z: -2 }, { k: 'fita', n: 0, x: 83, y: 5.4, z: 2 },
      { k: 'gate', id: 'g3', box: B(90, 91, -4.5, 4.5, 4.5, 0, 'portao'), when: ['t2', 't3'], latch: true },
      { k: 'lift', box: B(92, 97, -1.5, 1.5, 0, -.4, 'madeira'), to: [7, 0, 0], period: 7 },
      { k: 'enemy', t: 'morcego', x: 98, y: 2.4, z: 0 }, { k: 'gem', x: 98, y: 1.6, z: 0 },
      S(105, [['A', 'Os sonhos estão indo pra floresta...'], ['B', 'Então é pra lá que a gente vai.', 1]]),
      { k: 'enemy', t: 'sombra', x: 112, z: -2 }, { k: 'gem', x: 115, y: 1, z: 3 }, { k: 'food', x: 109, y: .6, z: 3 },
      { k: 'goal', x: 119, z: 0 },
    ],
  },
  {
    name: 'Bosque do Gigante Adormecido', sub: 'Capítulo 2', sky: 1, set: 'bosque',
    lane: [[-4, 132, -4.5, 4.5]], spawn: [[0, 0, -1.2], [0, 0, 1.2]],
    cine: { from: [96, 11, 12], to: [118, 13, 8], look: [118, 10, -30] },
    boxes: [
      B(-4, 24, -4.5, 4.5, 0, -6), B(24, 30, -4.5, -2, 0, -6), B(24, 30, 2, 4.5, 0, -6),
      B(24, 39, -2, 2, -3, -6, 'terra'), B(29, 31, -4.5, 4.5, 12, -.5, 'pedra'),
      B(31, 62, -4.5, -2, 0, -6), B(31, 62, 2, 4.5, 0, -6), B(39, 62, -2, 2, 0, -6),
      B(36, 37, -2, 2, -2, -6, 'pedra'), B(37.5, 39, -2, 2, -1, -6, 'pedra'),
      B(73, 100, -4.5, 4.5), B(100, 108, -4.5, 4.5, 7.5, 0, 'pedra'), B(108, 132, -4.5, 4.5, 7.5, 0),
    ],
    decor: [
      ['arvore', 2, -7, 0, 1.5], ['arvore', 10, -8, 0, 1.7], ['cogumelo', 14, -5.6, 0, 1.4], ['arvore', 20, -9, 0, 1.3],
      ['tumulo', 34, -5.4, 0, 1], ['arvore', 42, -7, 0, 1.5], ['cogumelo', 48, -5.6, 0, 1.6], ['arvore', 56, -7.5, 0, 1.4],
      ['arvore', 76, -7, 0, 1.4], ['cogumelo', 82, -5.6, 0, 1.2], ['arvore', 90, -9, 0, 1.6],
      ['gigante', 120, -30, 2, 1], ['sonho', 70, -14, 0, 1], ['sonho', 104, -16, 0, 1],
      ['arvore', 112, -7, 7.5, 1.3], ['cogumelo', 120, -5.6, 7.5, 1.5], ['arvore', 128, -7, 7.5, 1.4],
    ],
    ents: [
      S(3, [['A', 'Essas árvores estão... sussurrando?'], ['B', 'Não são as árvores. É o Gigante. Ele fala dormindo.', 1]]),
      { k: 'enemy', t: 'sombra', x: 8, z: 1 }, { k: 'gem', x: 5, y: 1, z: 2 },
      { k: 'enemy', t: 'rocha', x: 15, z: 0 },
      S(18, [['A', 'Um muro enorme... mas o chão ali na frente tá rachado.']]),
      { k: 'crack', box: B(24, 29, -2, 2, 0, -.6, 'rachado') },
      { k: 'gem', x: 33, y: -2, z: 0 }, { k: 'fita', n: 1, x: 27, y: -2.2, z: 1.2 },
      { k: 'check', x: 44, z: -4.2 },
      { k: 'enemy', t: 'cavaleiro', x: 47, z: 0 },
      { k: 'wall', t: 'espinhos', box: B(52, 53, -4.5, 4.5, 7, 0) },
      { k: 'rope', id: 'r1', x: 60, y: 1.6, z: -3.4 },
      { k: 'bridge', box: B(62, 73, -1.6, 1.6, 0, -.4, 'madeira'), when: ['r1'] },
      { k: 'gem', x: 67, y: 1.2, z: 0 }, { k: 'check', x: 76, z: -4.2 },
      { k: 'enemy', t: 'broto', x: 78, y: 1.6, z: 0 },
      S(80, [['B', 'Que névoa roxa... tem cheiro de pesadelo.', 1], ['A', 'Um vento forte resolve isso.']]),
      { k: 'wall', t: 'nevoa', box: B(84, 85, -4.5, 4.5, 7, 0) },
      { k: 'mill', id: 'm1', x: 91, y: 0, z: 3.4 },
      { k: 'lift', id: 'L2', box: B(94, 98, -1.5, 1.5, .3, -.1, 'madeira'), to: [0, 7.2, 0], when: ['m1'], dur: 2.4, ride: true },
      { k: 'plate', id: 'q2', x: 104, y: 7.5, z: 3 },
      { k: 'stairs', box: B(88, 90, -4.5, -2.5, 1.9, 1.5, 'madeira'), when: ['q2'], latch: true },
      { k: 'stairs', box: B(90, 92, -4.5, -2.5, 3.8, 3.4, 'madeira'), when: ['q2'], latch: true },
      { k: 'stairs', box: B(92, 94, -4.5, -2.5, 5.7, 5.3, 'madeira'), when: ['q2'], latch: true },
      { k: 'stairs', box: B(96, 100, -4.5, -2.5, 7.5, 7.1, 'madeira'), when: ['q2'], latch: true },
      { k: 'gem', x: 96, y: 9, z: 0 }, { k: 'food', x: 102, y: 8.1, z: -2 },
      S(106, [['A', 'Olha lá no fundo... é o Gigante!'], ['B', 'Ele tá sonhando com a gente?', 1], ['A', 'Acho que tá sonhando com comida. Igual a Lua.']], 7.5),
      { k: 'enemy', t: 'cavaleiro', x: 116, z: 1, y: 7.5 }, { k: 'enemy', t: 'sombra', x: 122, z: -2, y: 7.5 },
      { k: 'gem', x: 120, y: 9, z: -3 }, { k: 'gem', x: 124, y: 9, z: 3 },
      { k: 'goal', x: 128, z: 0, y: 7.5 },
    ],
  },
  {
    name: 'Lago das Lágrimas', sub: 'Capítulo 3', sky: 3, set: 'lago',
    lane: [[-4, 106, -4.5, 4.5]], spawn: [[0, 0, -1.2], [0, 0, 1.2]],
    cine: { from: [14, 4, 10], to: [36, 6, 9], look: [40, 6, -26] },
    boxes: [
      B(-4, 20, -4.5, 4.5, 0, -3, 'neve'), B(20, 38, -4.5, 4.5, -2.4, -5, 'terra'),
      B(38, 80, -4.5, 4.5, 0, -3, 'neve'), B(80, 94, -4.5, 4.5, -2.4, -5, 'terra'), B(94, 106, -4.5, 4.5, 0, -3, 'neve'),
    ],
    decor: [
      ['lagrima', 8, -9, 0, 1.2], ['pinheiro', 3, -7, 0, 1.3], ['pinheiro', 15, -8, 0, 1.6], ['lagrima', 28, -14, -1, 2.2],
      ['pinheiro', 42, -7, 0, 1.4], ['lagrima', 50, -10, 0, 1.4], ['pinheiro', 60, -8, 0, 1.5], ['pinheiro', 72, -7, 0, 1.2],
      ['lagrima', 86, -13, -1, 2], ['pinheiro', 98, -7, 0, 1.4], ['torre', 104, -30, 0, 1.6],
    ],
    ents: [
      S(3, [['A', 'Essa água é salgada...'], ['B', 'É um lago de lágrimas. Alguém chorou um lago inteiro.', 1], ['A', 'E tá tão gelado que dá pra congelar.']]),
      { k: 'enemy', t: 'geada', x: 9, z: 0 }, { k: 'enemy', t: 'sombra', x: 15, z: 2 }, { k: 'gem', x: 6, y: 1, z: 2 },
      { k: 'water', box: B(20, 38, -4.5, 4.5, -.3, -2.4) },
      { k: 'gem', x: 29, y: 1, z: 0 }, { k: 'check', x: 40, z: -4.2 },
      S(41, [['B', 'Fogo de um lado, gelo do outro...', 1], ['A', 'Gelo apaga fogo, fogo derrete gelo. Vamos ter que trocar de poder!']]),
      { k: 'wall', t: 'chama', box: B(44, 45, -4.5, 4.5, 7, 0) },
      { k: 'enemy', t: 'brasa', x: 49, z: 2 },
      { k: 'wall', t: 'gelo', box: B(53, 54.5, -4.5, 4.5, 7, 0) },
      { k: 'check', x: 57, z: -4.2 }, { k: 'food', x: 58, y: .6, z: 2 },
      { k: 'enemy', t: 'toupeira', x: 62, z: 0 },
      S(60, [['A', 'Raízes até o céu. Por cima não dá...'], ['B', '...mas por baixo dá!', 1]]),
      { k: 'wall', t: 'raiz', box: B(67, 68, -4.5, 4.5, 7, 0) },
      { k: 'plate', id: 'pc', x: 72, y: 0, z: -3 }, { k: 'plate', id: 'pd', x: 76, y: 0, z: 3 }, { k: 'crate', x: 70, y: 0, z: 1, solo: true },
      { k: 'enemy', t: 'geada', x: 74, z: 0 },
      { k: 'gate', id: 'g4', box: B(79, 80, -4.5, 4.5, 4.5, 0, 'portao'), when: ['pc', 'pd'], latch: true },
      { k: 'water', box: B(80, 94, -4.5, 4.5, -.3, -2.4) },
      { k: 'fita', n: 2, x: 87, y: 1.4, z: -3.5 },
      S(95, [['B', 'Lá longe... o castelo.', 1], ['A', 'E a Lua tá bem em cima dele. Esperando a gente.']]),
      { k: 'gem', x: 98, y: 1, z: 0 }, { k: 'goal', x: 102, z: 0 },
    ],
  },
  {
    name: 'Castelo da Lua Faminta', sub: 'Capítulo 4', sky: 2, set: 'castelo',
    lane: [[-4, 58, -4.5, 4.5], [58, 92, -10, 10]], spawn: [[0, 0, -1.2], [0, 0, 1.2]],
    cine: { from: [4, 3, 6], to: [20, 3.5, 5], look: [16, 3.5, -4.5] },
    boxes: [
      B(-4, 34, -4.5, 4.5, 0, -3, 'piso'), B(-4, 34, -6, -4.5, 10, -3, 'muro'),
      B(38, 56, -4.5, 4.5, 7.5, 4, 'piso'), B(38, 56, -6, -4.5, 16, 4, 'muro'), B(56, 58, -4.5, 4.5, 7.5, -3, 'piso'),
      B(58, 92, -10, 10, 0, -3, 'piso'),
      B(58, 92, -11, -10, 9, -3, 'muro'), B(58, 92, 10, 11, .9, -3, 'muro'), B(92, 93, -11, 11, 9, -3, 'muro'),
    ],
    decor: [
      ['mural', 6, -4.45, 2.5, 1, 0], ['mural', 13, -4.45, 2.5, 1, 1], ['mural', 20, -4.45, 2.5, 1, 2], ['mural', 27, -4.45, 2.5, 1, 3],
      ['poste', 2, -4, 0, 1], ['poste', 30, -4, 0, 1], ['torre', 36, -14, 0, 1.6],
      ['vitral', 44, -4.45, 8, 1], ['vitral', 52, -4.45, 8, 1],
      ['trono', 88, -8, 0, 1.4], ['vitral', 70, -9.9, 0, 1.4], ['vitral', 80, -9.9, 0, 1.4],
    ],
    ents: [
      S(2, [['A', 'O castelo do rei... vazio.'], ['B', 'Vazio não. Aquelas armaduras se mexem sozinhas.', 1]]),
      { k: 'enemy', t: 'faisca', x: 8, y: 1.4, z: 1 }, { k: 'enemy', t: 'brasa', x: 15, z: 2.5 }, { k: 'enemy', t: 'sombra', x: 11, z: -1 },
      S(12, [['A', 'Esses quadros contam uma história...'], ['A', 'A Lua cantando. O rei com uma caixinha. A Lua chorando... e com fome.'], ['B', 'O rei roubou a canção dela!', 1]]),
      { k: 'wall', t: 'gelo', box: B(22, 23.5, -4.5, 4.5, 7, 0) },
      { k: 'crystal', id: 'c1', x: 28, y: 1, z: -3.4 },
      { k: 'lift', id: 'L3', box: B(34, 38, -2, 2, 0, -.4, 'madeira'), to: [0, 7.5, 0], when: ['c1'], dur: 2, ride: true },
      { k: 'check', x: 29, z: -4.2 }, { k: 'gem', x: 26, y: 1, z: 2 }, { k: 'food', x: 32, y: .6, z: 3 },
      { k: 'enemy', t: 'cavaleiro', x: 43, z: 0, y: 7.5 },
      { k: 'wall', t: 'espinhos', box: B(46.5, 47.5, -4.5, 4.5, 14.5, 7.5) },
      { k: 'enemy', t: 'faisca', x: 50, y: 9, z: 2 },
      { k: 'crystal', id: 'c2', x: 49, y: 8.5, z: -3.6 }, { k: 'crystal', id: 'c3', x: 54, y: 8.5, z: 3.6 },
      { k: 'gate', id: 'g3', box: B(55, 56, -4.5, 4.5, 12, 7.5, 'portao'), when: ['c2', 'c3'], latch: true },
      { k: 'gem', x: 41, y: 9, z: -3 }, { k: 'fita', n: 3, x: 51, y: 11, z: -4 },
      { k: 'check', x: 57, z: -4.2, y: 7.5 },
      S(58, [['B', 'Ela tá ali... a Lua.', 1], ['A', 'Ela não é má. Só tá com muita fome.'], ['A', 'Então vamos encher a barriga dela de estrelas!']]),
      { k: 'boss', x: 80, y: 5, z: 0 },
    ],
  },
];
export const FITAS = [
  'FITA 1 — "Dia 3. A Lua sorriu de novo. Ninguém na vila lembra quando ela começou a ter rosto."',
  'FITA 2 — "Os pesadelos não mordem. Eles só querem ser engolidos por alguém que os leve para casa."',
  'FITA 3 — "Ouvi o rei falando sozinho: quem dorme pode não acordar. Então ele decidiu nunca mais dormir."',
  'FITA 4 — "Se você está ouvindo isto, não durma na vila. Ela está esperando você sonhar."',
];
// cenas de história (entre capítulos)
export const SCENES = {
  intro: [
    ['N', 'Toda noite, a Lua cantava para o reino dormir.'],
    ['N', 'E todo sonho sonhado no reino subia até ela, como um presente.'],
    ['N', 'Até a noite em que a canção parou.'],
    ['N', 'Sem música, a Lua ficou com fome. E começou a engolir os sonhos inteiros... e quem sonhava não acordou mais.'],
    ['N', 'Só dois devoradores de pesadelo continuaram acordados: Lumi e Nox.', 1],
    ['N', 'Só um devorador de pesadelo continuou acordado: Lumi.', 2],
    ['A', 'Se a Lua tá comendo os sonhos... a gente come os pesadelos e vai buscar os sonhos de volta!'],
  ],
  1: [['N', 'Os sonhos fugiam pelas chaminés e atravessavam o bosque onde o Gigante dorme há cem anos.'], ['B', 'Se até o Gigante tá sonhando, a Lua vai ter um banquete.', 1], ['A', 'Então a gente chega antes da sobremesa.']],
  2: [['N', 'Depois do bosque fica o Lago das Lágrimas. Ninguém sabe de quem são.'], ['A', 'Tão salgadas... alguém chorou por muito tempo.']],
  3: [['N', 'As lágrimas eram da Lua. Ela chora desde que o rei roubou sua canção.'], ['N', 'O rei trancou a música numa caixinha, para nunca mais precisar dormir.'], ['B', 'Um rei que não dorme... e uma Lua que não para de comer.', 1], ['A', 'Vamos acabar com isso. No castelo.']],
  end: [
    ['L', '...'],
    ['N', 'A Lua devolveu todos os sonhos de uma vez — e eles choveram sobre o reino como estrelas.'],
    ['N', 'No trono vazio, sob a coroa do rei, estava a caixinha de música.'],
    ['A', 'Vamos abrir?'], ['B', 'Vamos devolver.', 1],
    ['N', 'Naquela noite a Lua cantou de novo. E de manhã, pela primeira vez em muito tempo, o reino acordou.'],
    ['N', 'Mas ninguém nunca encontrou o rei.'],
  ],
};

// ---------- utilidades ----------
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const r2 = v => Math.round(v * 100) / 100;
function overlaps(a, s) {
  return a.x - a.r < s.x1 && a.x + a.r > s.x0 && a.z - a.r < s.z1 && a.z + a.r > s.z0 && a.y < s.y1 && a.y + a.h > s.y0;
}
const cond = (G, o) => o.latched || (o.when || []).every(id => G.sig[id]);

function newPlayer(i, name, at) {
  return {
    i, name: name || `Jogador ${i + 1}`, x: at[0], y: at[1], z: at[2], vx: 0, vy: 0, vz: 0, yaw: 0, r: .42, h: .86,
    hp: 6, max: 6, pw: null, mouth: null, puff: false, flaps: 0, ground: null, coyote: 0, inh: false, use: false,
    stone: false, stoneT: 0, atkT: 0, atkCd: 0, swing: 0, inv: 0, bubble: 0, fallV: 0, act: [], actSeq: 0, actDone: 0,
    present: true, lock: 0, walk: 0, puffT: 0, dig: false, glide: false, safe: null,
  };
}

export function createGame({ level = 0, names = ['Jogador 1', 'Jogador 2'], coop = false, local = [0], solo = !coop } = {}) {
  const G = {
    L: -1, t: 0, phase: 'play', clearT: 0, coop, solo, local: new Set(local), players: [], enemies: [], obj: [], items: [], proj: [],
    ev: [], evSeq: 0, sig: {}, check: null, gems: 0, fitas: [], boss: null, msg: '', nextId: 1, statics: [], lv: null, won: false,
  };
  const count = coop ? 2 : 1;
  for (let i = 0; i < count; i++) G.players.push(newPlayer(i, names[i], [0, 0, 0]));
  loadLevel(G, level);
  return G;
}

export function loadLevel(G, L) {
  const lv = LEVELS[L]; G.L = L; G.lv = lv; G.phase = 'play'; G.clearT = 0; G.t = 0;
  G.statics = lv.boxes.map(b => ({ ...b }));
  for (const e of lv.ents) if (e.k === 'gate') G.statics.push({ ...e.box, y0: e.box.y1, y1: e.box.y1 + 9, m: 'muro' });
  for (const e of lv.ents) if (e.k === 'wall') G.statics.push({ ...e.box, y0: e.box.y1, y1: 60, m: 'inv' });
  // bordas invisíveis: não dá para contornar barreiras por fora do caminho
  for (const [x0, x1, z0, z1] of lv.lane || []) G.statics.push({ x0, x1, z0: z0 - 2, z1: z0, y0: -40, y1: 60, m: 'inv' }, { x0, x1, z0: z1, z1: z1 + 2, y0: -40, y1: 60, m: 'inv' });
  const ln = lv.lane?.[0]; if (ln) G.statics.push({ x0: ln[0] - 2, x1: ln[0], z0: -20, z1: 20, y0: -40, y1: 60, m: 'inv' });
  G.obj = []; G.enemies = []; G.items = []; G.proj = []; G.sig = {}; G.boss = null; G.nextId = 1; G.resp = [];
  G.check = { x: lv.spawn[0][0], y: lv.spawn[0][1], z: 0 };
  for (const e of lv.ents) {
    const id = G.nextId++;
    if (e.k === 'enemy') { const en = spawnEnemy(G, e.t, e.x, e.y ?? 0, e.z, id); if (ENEMY[e.t].pw) en.home = { t: e.t, x: e.x, y: e.y ?? 0, z: e.z }; G.enemies.push(en); }
    else if (e.k === 'gem' || e.k === 'food' || e.k === 'fita') { if (e.k === 'fita' && G.fitas.includes(e.n)) continue; G.items.push({ id, k: e.k, x: e.x, y: e.y, z: e.z, n: e.n, y0: e.y }); }
    else if (e.k === 'boss') G.boss = { x: e.x, y: e.y, z: e.z, hx: e.x, hp: G.coop ? 44 : 32, max: G.coop ? 44 : 32, st: 'sleep', stT: 0, n: 0, inv: 0, flash: 0, yaw: 0, active: false };
    else if (e.k === 'crate') { if (e.solo && G.coop) continue; G.obj.push({ id, k: 'crate', x: e.x, y: e.y, z: e.z, r: .5, h: 1, vy: 0 }); }
    else {
      const o = { id, ...e }; if (e.box) o.box = { ...e.box };
      if (o.k === 'gate') o.o = 0; if (o.k === 'lift') { o.ph = 0; o.d = [0, 0, 0]; } if (o.k === 'torch') o.lit = 0;
      if (o.k === 'crystal') o.ch = 0; if (o.k === 'rope') o.cut = false; if (o.k === 'wall') o.hp = 1; if (o.k === 'water') o.fz = []; if (o.k === 'mill') o.sp = 0; if (o.k === 'story') o.done = false; if (o.k === 'crack') o.gone = false;
      if (o.k === 'bridge' || o.k === 'stairs') o.on = false; if (o.k === 'plate') o.on = false; if (o.k === 'check') o.on = false;
      G.obj.push(o);
    }
  }
  lv.spawn.forEach((s, i) => { const p = G.players[i]; if (p) placePlayer(p, s[0], s[1], s[2]); });
  stepKin(G, 0);
}
function spawnEnemy(G, t, x, y, z, id = G.nextId++) {
  const d = ENEMY[t];
  return { id, t, x, y, z, vx: 0, vy: 0, vz: 0, yaw: Math.PI, hp: d.hp, r: d.r, h: d.h, fly: !!d.fly, hx: x, hy: y, hz: z, dir: -1, st: 'walk', stT: 0, cd: 1 + Math.random() * 2, hurt: 0, burn: 0, hitSwing: -1, ground: null, pulled: 0 };
}
function placePlayer(p, x, y, z) {
  Object.assign(p, { x, y: y + .05, z, vx: 0, vy: 0, vz: 0, puff: false, flaps: 0, puffT: 0, stone: false, dig: false, glide: false, inh: false, use: false, ground: null, bubble: 0 });
}

// ---------- colisão ----------
const CELL = 1.5;
function cellBox(o, c) { return [o.box.x0 + Math.floor(c / 100) * CELL, o.box.z0 + (c % 100) * CELL]; }
function freezeAt(G, o, x, z) {
  if (x < o.box.x0 || x >= o.box.x1 || z < o.box.z0 || z >= o.box.z1) return false;
  const c = Math.floor((x - o.box.x0) / CELL) * 100 + Math.floor((z - o.box.z0) / CELL);
  if (o.fz.includes(c)) return false; o.fz.push(c); emit(G, { k: 'fx', fx: 'freeze', x, z, y: o.box.y1 }); return true;
}
export function solids(G) {
  const out = G.statics.slice();
  for (const o of G.obj) {
    if (o.k === 'gate') { if (o.o < .9) { const dy = o.o * (o.box.y1 - o.box.y0); out.push({ ...o.box, y0: o.box.y0 - dy, y1: o.box.y1 - dy, obj: o }); } }
    else if (o.k === 'lift') out.push(o.cur);
    else if ((o.k === 'bridge' || o.k === 'stairs') && o.on) out.push({ ...o.box, obj: o });
    else if (o.k === 'crack' && !o.gone) out.push({ ...o.box, obj: o });
    else if (o.k === 'wall' && o.hp > 0) out.push({ ...o.box, obj: o, root: o.t === 'raiz' });
    else if (o.k === 'water') for (const c of o.fz) { const [x0, z0] = cellBox(o, c); out.push({ x0, x1: x0 + CELL, z0, z1: z0 + CELL, y0: o.box.y1 - .6, y1: o.box.y1, obj: o, ice: 1 }); }
    else if (o.k === 'crate') out.push({ x0: o.x - o.r, x1: o.x + o.r, z0: o.z - o.r, z1: o.z + o.r, y0: o.y, y1: o.y + o.h, crate: o });
  }
  return out;
}
function moveActor(G, a, dx, dy, dz, list, pusher = false) {
  const res = { ground: null, hitX: false, hitZ: false, ceil: false };
  const grounded = !!a.ground;
  const axis = (k, d) => {
    if (!d) return;
    a[k] += d;
    for (const s of list) {
      if (s.crate === a || (a.dig && s.root) || !overlaps(a, s)) continue;
      if (s.obj?.k === 'lift' && a.k !== 'crate' && a.y >= s.y1 - .8) { a.y = s.y1; if (a.vy < 0) a.vy = 0; continue; }
      if (grounded && a.k !== 'crate' && s.y1 - a.y > 0 && s.y1 - a.y <= .42 && !s.crate) { a.y = s.y1; continue; }
      if (s.crate && pusher && grounded) {
        const c = s.crate, lo = k === 'x' ? 'x0' : 'z0', hi = k === 'x' ? 'x1' : 'z1';
        const pen = d > 0 ? a[k] + a.r - s[lo] : a[k] - a.r - s[hi];
        moveActor(G, c, k === 'x' ? pen : 0, 0, k === 'z' ? pen : 0, list.filter(q => q !== s), false);
        s.x0 = c.x - c.r; s.x1 = c.x + c.r; s.z0 = c.z - c.r; s.z1 = c.z + c.r;
        if (!overlaps(a, s)) continue;
      }
      a[k] = d > 0 ? s[k === 'x' ? 'x0' : 'z0'] - a.r - 1e-4 : s[k === 'x' ? 'x1' : 'z1'] + a.r + 1e-4;
      res[k === 'x' ? 'hitX' : 'hitZ'] = true;
    }
  };
  axis('x', dx); axis('z', dz);
  a.y += dy;
  for (const s of list) {
    if (s.crate === a || (a.dig && s.root) || !overlaps(a, s)) continue;
    if (dy <= 0 || (s.obj?.k === 'lift' && a.y >= s.y1 - .8)) { a.y = s.y1; res.ground = s; } else { a.y = s.y0 - a.h; res.ceil = true; }
  }
  return res;
}
function groundAt(list, x, z, y, r = .1) {
  for (const s of list) if (x + r > s.x0 && x - r < s.x1 && z + r > s.z0 && z - r < s.z1 && y <= s.y1 + .05 && y >= s.y1 - 1.2) return s;
  return null;
}

// ---------- jogador (roda no aparelho dono do jogador) ----------
export function stepPlayer(G, p, inp = {}, dt) {
  if (!p.present) return;
  p.inv = Math.max(0, p.inv - dt); p.atkT = Math.max(0, p.atkT - dt); p.atkCd = Math.max(0, p.atkCd - dt);
  if (G.phase !== 'play' && G.phase !== 'boss') { p.vx = p.vz = 0; p.inh = p.use = false; }
  if (p.bubble > 0) {
    p.bubble -= dt; p.inh = p.use = p.stone = p.puff = false;
    const mate = G.players.find(q => q !== p && q.present && q.bubble <= 0);
    if (mate) { p.x += (mate.x - p.x) * Math.min(1, dt * 1.5); p.y += (mate.y + 2 - p.y) * Math.min(1, dt * 1.5); p.z += (mate.z - p.z) * Math.min(1, dt * 1.5); }
    else p.y += Math.sin(G.t * 3) * dt * .3;
    if (p.bubble <= 0) {
      const m2 = G.players.find(q => q !== p && q.present && q.bubble <= 0);
      if (m2) placePlayer(p, m2.x, m2.y + .3, m2.z); else placePlayer(p, G.check.x, G.check.y + .3, G.check.z);
      p.hp = m2 ? Math.ceil(p.max / 2) : p.max; p.inv = 2;
    }
    return;
  }
  const list = solids(G);
  // plataforma que se mexe leva junto
  if (p.ground?.obj?.k === 'lift') { const d = p.ground.obj.d; p.y += Math.max(0, d[1]); moveActor(G, p, d[0], 0, d[2], list); }
  let mx = clamp(inp.mx || 0, -1, 1), mz = clamp(inp.mz || 0, -1, 1);
  const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
  const busy = G.phase === 'clear' || G.phase === 'win';
  if (busy) mx = mz = 0;
  // poder / boca
  p.use = false;
  if (inp.actP && p.puff) { p.puff = false; act(p, 'air'); }
  else if (inp.actP && p.mouth) { p.mouth = null; act(p, 'spit'); }
  else if (p.pw === 'fogo' || p.pw === 'gelo') p.use = !!inp.act && !p.puff;
  else if (p.pw === 'vento') { if (inp.actP && p.atkCd <= 0) { p.atkCd = .45; p.atkT = .3; p.swing++; act(p, 'gust'); } }
  else if (p.pw === 'terra') {
    if (inp.actP && !p.dig && p.ground && !p.puff) { p.dig = true; act(p, 'fx', { fx: 'dig' }); }
    else if (inp.actP && p.dig && !solids(G).some(s => s.root && overlaps({ x: p.x, y: p.y, z: p.z, r: p.r, h: p.h }, s))) { p.dig = false; p.vy = 7; p.ground = null; act(p, 'pop', { x: r2(p.x), y: r2(p.y), z: r2(p.z) }); }
  }
  else if (p.pw === 'pedra') {
    if (inp.actP && !p.stone) { p.stone = true; p.stoneT = 0; p.puff = false; }
    else if (inp.actP && p.stone && p.stoneT > .35) p.stone = false;
  } else if (p.pw === 'espada') { if (inp.actP && p.atkCd <= 0) { p.atkT = .28; p.atkCd = .36; p.swing++; } }
  else if (p.pw === 'faisca') { if (inp.actP && p.atkCd <= 0) { p.atkT = .5; p.atkCd = .95; p.swing++; } }
  p.inh = !p.pw && !p.mouth && !p.puff && !!inp.act && !busy;
  if (inp.dropP && p.pw && !p.dig) { act(p, 'drop', { pw: p.pw }); p.pw = null; p.stone = false; }
  p.glide = p.pw === 'vento' && !!inp.act && !p.ground && !p.puff && p.vy < 0;
  if (p.stone) p.stoneT += dt;
  // andar
  const sp = SPEED * (p.inh ? .35 : p.use ? .55 : p.puff ? .55 : p.glide ? 1.1 : p.dig ? .85 : p.mouth ? .85 : 1);
  if (p.stone) { p.vx *= Math.pow(.02, dt); p.vz *= Math.pow(.02, dt); }
  else {
    const acc = (p.ground ? 34 : 16) * dt;
    p.vx += clamp(mx * sp - p.vx, -acc, acc); p.vz += clamp(mz * sp - p.vz, -acc, acc);
    if (ml > .15 && !p.inh && !p.use && p.atkT <= 0) p.yaw = Math.atan2(mz, mx);
  }
  // pular / flutuar
  p.coyote = p.ground ? .1 : Math.max(0, p.coyote - dt);
  if (inp.jumpP && !p.stone && !p.dig && !busy) {
    if (p.coyote > 0) { p.vy = JUMP; p.coyote = 0; p.ground = null; act(p, 'fx', { fx: 'jump' }); }
    else if (!p.mouth && !p.inh && p.flaps < MAX_FLAPS && p.puffT < PUFF_MAX) { p.puff = true; p.flaps++; p.vy = FLAP; act(p, 'fx', { fx: 'flap' }); }
  }
  if (!inp.jump && p.vy > 3 && !p.puff) p.vy -= GRAV * dt * 1.2; // pulo curto
  if (p.puff) { p.puffT += dt; if (p.puffT > PUFF_MAX) { p.puff = false; act(p, 'air'); } }
  if (p.puff) p.vy = Math.max(p.vy - 13 * dt, -2.4);
  else if (p.glide) p.vy = Math.max(p.vy - 8 * dt, -1.1);
  else p.vy = Math.max(p.vy - GRAV * dt - (p.stone ? 34 * dt : 0), p.stone ? -26 : -20);
  const fallV = p.vy;
  const res = moveActor(G, p, p.vx * dt, p.vy * dt, p.vz * dt, list, true);
  if (res.ceil && p.vy > 0) p.vy = 0;
  if (res.ground) {
    if (!p.ground && p.stone && fallV < -9) act(p, 'slam', { x: r2(p.x), y: r2(p.y), z: r2(p.z), on: res.ground.obj?.id || 0 });
    else if (!p.ground && fallV < -6) act(p, 'fx', { fx: 'land' });
    p.ground = res.ground; p.vy = 0; p.flaps = 0; p.puff = false; p.puffT = 0;
    if (!res.ground.crate && !res.ground.obj?.k?.match(/lift|crack/)) p.safe = { x: r2(p.x), y: r2(p.y), z: r2(p.z) };
  } else p.ground = null;
  // água: cair no lago machuca e volta para o último chão seguro
  for (const o of G.obj) if (o.k === 'water' && p.x > o.box.x0 && p.x < o.box.x1 && p.z > o.box.z0 && p.z < o.box.z1 && p.y < o.box.y1 - .25) {
    p.hp -= 1; act(p, 'fx', { fx: 'splash' });
    if (p.hp <= 0) die(G, p); else { const s = p.safe || G.check; placePlayer(p, s.x, s.y + .3, s.z); p.inv = 1.4; }
    break;
  }
  if (res.ground?.obj?.k === 'crack' && p.stone && fallV < -9) { /* quebra pelo anfitrião */ }
  if (p.ground && ml > .15 && !p.stone) p.walk += dt * 9;
  if (p.pw !== 'terra') p.dig = false;
  if (p.y < FALL_Y) {
    p.hp -= 1; act(p, 'fx', { fx: 'fall' });
    if (p.hp <= 0) die(G, p); else { placePlayer(p, G.check.x, G.check.y + .4, G.check.z + (p.i ? 1.2 : -1.2)); p.inv = 1.5; }
  }
}
function act(p, k, extra = {}) { p.act.push({ id: ++p.actSeq, k, ...extra }); if (p.act.length > 40) p.act.splice(0, p.act.length - 40); }
function die(G, p) {
  p.hp = 0; p.pw = null; p.mouth = null; p.stone = false; p.dig = false;
  p.bubble = G.coop ? 4 : 1.6;
  act(p, 'fx', { fx: 'down' });
}

// eventos do mundo para um jogador (dano, poder, cura...) — aplicados pelo dono do jogador
export function applyEvent(G, p, e) {
  if (!p) return;
  if (e.k === 'hurt') {
    if (p.inv > 0 || p.stone || p.dig || p.bubble > 0) return;
    p.hp -= e.d || 1; p.inv = 1.3; p.puff = false; p.inh = false; p.mouth = null;
    p.vx = (e.dx || 0) * 7; p.vz = (e.dz || 0) * 7; p.vy = 6; p.ground = null;
    if (p.hp <= 0) die(G, p);
  } else if (e.k === 'power') { p.pw = e.v; p.mouth = null; p.inh = false; }
  else if (e.k === 'mouth') { p.mouth = e.v; p.inh = false; }
  else if (e.k === 'heal') p.hp = Math.min(p.max, p.hp + (e.n || 2));
  else if (e.k === 'warp') { placePlayer(p, e.x, e.y, e.z); }
}
function emit(G, e) {
  e.s = ++G.evSeq; G.ev.push(e); if (G.ev.length > 40) G.ev.splice(0, G.ev.length - 40);
  if (e.to != null) {
    const p = G.players[e.to];
    if (G.local.has(e.to)) applyEvent(G, p, e);
    else if (p && ['hurt', 'power', 'mouth', 'heal'].includes(e.k)) { applyEvent(G, p, e); p.lock = G.t + .9; }
  }
}
function say(G, text) { G.msg = text; emit(G, { k: 'msg', text }); }

// ---------- partes que se mexem (rodam nos dois aparelhos) ----------
export function stepKin(G, dt) {
  for (const o of G.obj) {
    if (o.k === 'gate') { const c = cond(G, o); if (c && o.latch) o.latched = true; const tgt = c ? 1 : 0; o.o = clamp(o.o + Math.sign(tgt - o.o) * dt * 1.4, 0, 1); }
    else if (o.k === 'bridge' || o.k === 'stairs') { const c = cond(G, o); if (c && o.latch) o.latched = true; o.on = c; }
    else if (o.k === 'lift') {
      // ride: com o sinal ligado só sobe com alguém em cima (parada no meio espera); sem sinal desce
      if (o.when) { const on = cond(G, o), dir = !on ? -1 : !o.ride || o.ph >= 1 || G.players.some(q => q.present && q.ground?.obj === o) ? 1 : 0; o.ph = clamp(o.ph + dir * dt / (o.dur || 2), 0, 1); }
      else o.ph = (1 - Math.cos(G.t * Math.PI * 2 / o.period)) / 2;
      const b = o.box, px = b.x0 + o.to[0] * o.ph, py = b.y0 + o.to[1] * o.ph, pz = b.z0 + o.to[2] * o.ph;
      const prev = o.cur;
      o.cur = { x0: px, x1: px + b.x1 - b.x0, y0: py, y1: py + b.y1 - b.y0, z0: pz, z1: pz + b.z1 - b.z0, obj: o, m: b.m };
      o.d = prev ? [o.cur.x0 - prev.x0, o.cur.y0 - prev.y0, o.cur.z0 - prev.z0] : [0, 0, 0];
    }
  }
}

// ---------- mundo (só o anfitrião) ----------
export function stepWorld(G, dt) {
  G.t += dt;
  const P = G.players.filter(p => p.present);
  // ações dos jogadores
  for (const p of P) {
    for (const a of p.act) {
      if (a.id <= p.actDone) continue;
      p.actDone = a.id;
      const fx = Math.cos(p.yaw), fz = Math.sin(p.yaw);
      if (a.k === 'spit') { G.proj.push({ id: G.nextId++, k: 'star', o: p.i, x: p.x + fx * .6, y: p.y + .45, z: p.z + fz * .6, vx: fx * 14, vy: 0, vz: fz * 14, life: 1.1, dmg: 4 }); emit(G, { k: 'fx', fx: 'spit', x: p.x, z: p.z }); }
      else if (a.k === 'gust') { for (const s of [-.35, 0, .35]) { const c = Math.cos(p.yaw + s), d = Math.sin(p.yaw + s); G.proj.push({ id: G.nextId++, k: 'leaf', o: p.i, x: p.x + c * .5, y: p.y + .45, z: p.z + d * .5, vx: c * 13, vy: 0, vz: d * 13, life: .7, dmg: 1 }); }
        for (const o of G.obj) if (o.k === 'mill') { const dx = o.x - p.x, dz = o.z - p.z, l = Math.hypot(dx, dz); let da = Math.abs(Math.atan2(dz, dx) - p.yaw) % (Math.PI * 2); if (da > Math.PI) da = Math.PI * 2 - da; if (l < 10 && (da < .8 || l < 2.5)) { if (o.sp <= 0) emit(G, { k: 'fx', fx: 'mill', x: o.x, z: o.z }); o.sp = o.keep ? 1e6 : 12; } }
        emit(G, { k: 'fx', fx: 'gust', x: p.x, z: p.z, who: p.i }); }
      else if (a.k === 'pop') { emit(G, { k: 'fx', fx: 'pop', x: a.x, z: a.z, y: a.y }); for (const e of G.enemies) if (Math.hypot(e.x - a.x, e.z - a.z) < 1.6 && Math.abs(e.y - a.y) < 1.4) hitEnemy(G, e, 2, p); }
      else if (a.k === 'air') G.proj.push({ id: G.nextId++, k: 'air', o: p.i, x: p.x + fx * .5, y: p.y + .45, z: p.z + fz * .5, vx: fx * 9, vy: 0, vz: fz * 9, life: .3, dmg: 1 });
      else if (a.k === 'drop') { G.items.push({ id: G.nextId++, k: 'pstar', pw: a.pw, x: p.x, y: p.y + .6, z: p.z, vy: 5, vx: -Math.cos(p.yaw) * 2, vz: -Math.sin(p.yaw) * 2, life: 9, from: p.i, grab: .8 }); emit(G, { k: 'fx', fx: 'drop', x: p.x, z: p.z }); }
      else if (a.k === 'slam') {
        emit(G, { k: 'fx', fx: 'slam', x: a.x, z: a.z });
        for (const o of G.obj) if (o.k === 'crack' && !o.gone && a.x > o.box.x0 - .5 && a.x < o.box.x1 + .5 && a.z > o.box.z0 - .5 && a.z < o.box.z1 + .5 && Math.abs(a.y - o.box.y1) < .4) { o.gone = true; emit(G, { k: 'fx', fx: 'break', x: a.x, z: a.z }); }
        for (const e of G.enemies) if (Math.hypot(e.x - a.x, e.z - a.z) < 1.8 && Math.abs(e.y - a.y) < 1.2) hitEnemy(G, e, 3, p);
      } else if (a.k === 'fx') emit(G, { k: 'fx', fx: a.fx, x: p.x, z: p.z, who: p.i });
    }
  }
  // sinais
  for (const o of G.obj) {
    if (o.k === 'plate') {
      let w = 0;
      for (const p of P) if (p.bubble <= 0 && Math.abs(p.x - o.x) < 1.05 && Math.abs(p.z - o.z) < 1.05 && Math.abs(p.y - o.y) < .35) w += p.stone ? 2 : 1;
      for (const c of G.obj) if (c.k === 'crate' && Math.abs(c.x - o.x) < 1.1 && Math.abs(c.z - o.z) < 1.1 && Math.abs(c.y - o.y) < .35) w += 1;
      const on = w >= (o.need || 1); if (on && !o.on) emit(G, { k: 'fx', fx: 'click', x: o.x, z: o.z }); o.on = on;
    }
    if (o.k === 'torch') { if (!o.keep) o.lit = Math.max(0, o.lit - dt); }
    if (o.k === 'crystal') o.ch = Math.max(0, o.ch - dt);
    if (o.k === 'mill') o.sp = Math.max(0, o.sp - dt);
  }
  for (const o of G.obj) {
    const key = o.id;
    if (o.k === 'plate') G.sig[key] = o.on;
    else if (o.k === 'torch') G.sig[key] = o.lit > 0;
    else if (o.k === 'crystal') G.sig[key] = o.ch > 0;
    else if (o.k === 'rope') G.sig[key] = o.cut;
    else if (o.k === 'mill') G.sig[key] = o.sp > 0;
  }
  const opened = new Set(G.obj.filter(o => (o.k === 'gate' || o.k === 'bridge') && cond(G, o) && !o.wasOpen).map(o => o.id));
  stepKin(G, dt);
  for (const o of G.obj) if (opened.has(o.id)) { o.wasOpen = true; emit(G, { k: 'fx', fx: 'open', x: (o.box.x0 + o.box.x1) / 2, z: 0 }); }
  const list = solids(G);
  // caixotes caem
  for (const c of G.obj) if (c.k === 'crate') {
    c.vy = Math.max((c.vy || 0) - GRAV * dt, -20);
    const res = moveActor(G, c, 0, c.vy * dt, 0, list.filter(s => s.crate !== c));
    if (res.ground) { c.vy = 0; c.ground = res.ground; } else c.ground = null;
    if (c.y < FALL_Y) { const e = G.lv.ents.find(q => q.k === 'crate'); Object.assign(c, { x: e.x, y: e.y + .5, z: e.z, vy: 0 }); }
  }
  // inimigos
  for (const e of G.enemies) stepEnemy(G, e, dt, list, P);
  // interação jogador × mundo
  for (const p of P) {
    if (p.bubble > 0) continue;
    const fx = Math.cos(p.yaw), fz = Math.sin(p.yaw);
    const inCone = (x, y, z, len, half) => {
      const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d > len || Math.abs(y - p.y) > 1.6) return false;
      if (d < .3) return true; return (dx * fx + dz * fz) / d > Math.cos(half);
    };
    // sugar
    if (p.inh && !p.mouth && !p.pw && G.t > p.lock) {
      for (const e of G.enemies) {
        if (e.dead || e.st === 'under' || !inCone(e.x, e.y + .3, e.z, 4.2, .7)) continue;
        e.pulled = .15; const dx = p.x + fx * .3 - e.x, dz = p.z + fz * .3 - e.z, d = Math.hypot(dx, dz) || 1;
        const pull = (8 - d) * dt; e.x += dx / d * pull; e.z += dz / d * pull; e.y += (p.y - e.y) * Math.min(1, dt * 4);
        if (d < .85) {
          e.dead = true; const pw = ENEMY[e.t].pw;
          emit(G, pw ? { k: 'power', to: p.i, v: pw } : { k: 'mouth', to: p.i, v: e.t });
          emit(G, { k: 'fx', fx: pw ? 'copy' : 'gulp', x: p.x, z: p.z, who: p.i, v: pw || '' });
          if (pw) say(G, `${p.name} ganhou ${POWERS[pw].n}!`);
          break;
        }
      }
      for (const it of G.items) {
        if (it.k !== 'pstar' || it.taken || !inCone(it.x, it.y, it.z, 4.2, .7)) continue;
        const dx = p.x - it.x, dz = p.z - it.z, d = Math.hypot(dx, dz) || 1; it.x += dx / d * 7 * dt; it.z += dz / d * 7 * dt; it.y += (p.y + .4 - it.y) * Math.min(1, dt * 4);
      }
    }
    // fogo
    const wallHit = (types, amount, reach = 1.4, fxName = 'melt') => {
      for (const o of G.obj) {
        if (o.k !== 'wall' || o.hp <= 0 || !types.includes(o.t)) continue;
        const tx = p.x + fx * reach, tz = p.z + fz * reach, cx = clamp(tx, o.box.x0, o.box.x1), cz = clamp(tz, o.box.z0, o.box.z1);
        if (Math.hypot(cx - tx, cz - tz) < 1.4 && p.y + .5 > o.box.y0 && p.y < o.box.y1) { o.hp -= amount; emit(G, { k: 'fx', fx: 'chip', x: cx, z: cz, y: p.y + .5, v: o.t }); if (o.hp <= 0) emit(G, { k: 'fx', fx: fxName, x: cx, z: cz, v: o.t }); }
      }
    };
    if (p.use && (p.pw === 'fogo' || p.pw === 'gelo')) {
      const ice = p.pw === 'gelo';
      for (const e of G.enemies) if (!e.dead && inCone(e.x, e.y + .3, e.z, 2.9, .6)) { e.burn -= dt; if (e.burn <= 0) { e.burn = .25; hitEnemy(G, e, 1, p); } }
      if (!ice) for (const o of G.obj) if (o.k === 'torch' && inCone(o.x, o.y + 1.2, o.z, 3, .8)) { if (o.lit <= 0) emit(G, { k: 'fx', fx: 'torch', x: o.x, z: o.z }); o.lit = o.keep ? 1e6 : 9; }
      if (G.t % .2 < dt) wallHit(ice ? ['chama'] : ['teia', 'gelo'], ice ? .18 : .2, 1.4, ice ? 'steam' : 'melt');
      if (ice) for (const o of G.obj) if (o.k === 'water') for (const d of [.9, 1.9, 2.7]) for (const s of [-.6, 0, .6]) freezeAt(G, o, p.x + fx * d - fz * s, p.z + fz * d + fx * s);
      bossHit(G, p, inCone, 2.9, .6, 'burn', 1);
    }
    // muralha de fogo queima quem encosta
    for (const o of G.obj) if (o.k === 'wall' && o.t === 'chama' && o.hp > 0 && p.inv <= 0 && !p.stone && !p.dig && G.t > p.lock && p.x + p.r > o.box.x0 - .3 && p.x - p.r < o.box.x1 + .3 && p.z > o.box.z0 && p.z < o.box.z1 && p.y < o.box.y1) hurt(G, p, o.box.x0 - 1, p.z, 1);
    // espada / faísca
    if (p.atkT > 0 && (p.pw === 'espada' || p.pw === 'faisca')) {
      const spark = p.pw === 'faisca', air = !p.ground;
      const reach = spark ? 4.2 : 2, half = spark || air ? Math.PI : .95;
      for (const e of G.enemies) if (!e.dead && e.hitSwing !== p.i * 1e6 + p.swing && inCone(e.x, e.y + .3, e.z, reach, half)) { e.hitSwing = p.i * 1e6 + p.swing; hitEnemy(G, e, spark ? 2 : 2, p); }
      if (!spark && p.swingWall !== p.swing) { p.swingWall = p.swing; wallHit(['espinhos'], .34, 1.2, 'cutwall'); }
      for (const o of G.obj) {
        if (o.k === 'rope' && !o.cut && !spark && inCone(o.x, o.y, o.z, reach + .3, half)) { o.cut = true; emit(G, { k: 'fx', fx: 'cut', x: o.x, z: o.z }); }
        if (o.k === 'crystal' && spark && inCone(o.x, o.y, o.z, reach + 2, Math.PI)) { if (o.ch <= 0) emit(G, { k: 'fx', fx: 'charge', x: o.x, z: o.z }); o.ch = 12; }
      }
      if (p.swingDone !== p.swing) { p.swingDone = p.swing; bossHit(G, p, inCone, reach + 1, half, 'swing', spark ? 3 : 2); }
    }
    // pedra amassa
    if (p.stone) for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - p.x, e.z - p.z) < e.r + p.r + .1 && Math.abs(e.y - p.y) < 1) hitEnemy(G, e, 3, p);
    // encostar em inimigo
    if (p.dig) for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - p.x, e.z - p.z) < e.r + p.r && Math.abs(e.y - p.y) < 1) { e.vx = (e.x - p.x) * 6; e.vz = (e.z - p.z) * 6; e.hurt = Math.max(e.hurt, .2); }
    if (p.inv <= 0 && !p.stone && !p.dig && G.t > p.lock) {
      for (const e of G.enemies) {
        if (e.dead || e.pulled > 0 || e.st === 'under') continue;
        if (Math.hypot(e.x - p.x, e.z - p.z) < e.r + p.r - .05 && p.y < e.y + e.h && p.y + p.h > e.y) { hurt(G, p, e.x, e.z, 1); break; }
      }
    }
    // itens
    for (const it of G.items) {
      if (it.taken) continue;
      const near = Math.hypot(it.x - p.x, it.z - p.z) < .95 && it.y > p.y - .6 && it.y < p.y + 1.6;
      if (!near) continue;
      if (it.k === 'gem') { it.taken = true; G.gems++; emit(G, { k: 'fx', fx: 'gem', x: it.x, z: it.z, who: p.i }); }
      else if (it.k === 'food' && p.hp < p.max) { it.taken = true; emit(G, { k: 'heal', to: p.i, n: 3 }); emit(G, { k: 'fx', fx: 'heal', x: it.x, z: it.z, who: p.i }); }
      else if (it.k === 'fita') { it.taken = true; if (!G.fitas.includes(it.n)) G.fitas.push(it.n); emit(G, { k: 'fita', n: it.n, who: p.i }); }
      else if (it.k === 'pstar' && !p.pw && !p.mouth && it.grab <= 0 && G.t > p.lock) { it.taken = true; emit(G, { k: 'power', to: p.i, v: it.pw }); emit(G, { k: 'fx', fx: 'copy', x: p.x, z: p.z, who: p.i, v: it.pw }); }
    }
    // falas da história
    for (const o of G.obj) if (o.k === 'story' && !o.done && p.x > o.x && Math.abs(p.y - (o.y || 0)) < 4) { o.done = true; emit(G, { k: 'story', id: o.id }); }
    // marcos de volta
    for (const o of G.obj) if (o.k === 'check' && !o.on && Math.abs(p.x - o.x) < 2.2 && Math.abs(p.y - (o.y || 0)) < 3) {
      o.on = true; G.check = { x: o.x, y: (o.y || 0), z: 0 }; emit(G, { k: 'fx', fx: 'check', x: o.x, z: o.z });
    }
  }
  // estrela de poder solta
  for (const it of G.items) if (it.k === 'pstar' && !it.taken) {
    it.life -= dt; it.grab -= dt; it.vy = (it.vy || 0) - 14 * dt;
    const res = moveActor(G, Object.assign(it, { r: .3, h: .6 }), (it.vx || 0) * dt, it.vy * dt, (it.vz || 0) * dt, list);
    if (res.ground) { it.vy = 4.5; it.vx *= .8; it.vz *= .8; }
    if (it.life <= 0 || it.y < FALL_Y) it.taken = true;
  }
  G.items = G.items.filter(it => !(it.k === 'pstar' && it.taken));
  stepProj(G, dt, list, P);
  stepBoss(G, dt, P);
  for (const e of G.enemies) if (e.dead && e.home) G.resp.push({ ...e.home, at: G.t + 4 });
  G.enemies = G.enemies.filter(e => !e.dead);
  // inimigos de poder voltam depois de um tempo (o poder deles é necessário para passar)
  for (let n = G.resp.length - 1; n >= 0; n--) {
    const r = G.resp[n]; if (G.t < r.at || G.phase === 'clear') continue;
    if (P.some(p => Math.hypot(p.x - r.x, p.z - r.z) < 3 && Math.abs(p.y - r.y) < 3)) { r.at = G.t + 1; continue; }
    const en = spawnEnemy(G, r.t, r.x, r.y, r.z); en.home = { t: r.t, x: r.x, y: r.y, z: r.z }; G.enemies.push(en); G.resp.splice(n, 1);
    emit(G, { k: 'fx', fx: 'respawn', x: r.x, y: r.y, z: r.z });
  }
  // fim da fase
  if (G.phase === 'play') {
    const goal = G.lv.ents.find(e => e.k === 'goal');
    if (goal) {
      const alive = P.filter(p => p.bubble <= 0);
      const at = alive.filter(p => Math.hypot(p.x - goal.x, p.z - goal.z) < 2.3 && p.y > (goal.y || 0) - 1);
      if (at.length && at.length === alive.length) { G.phase = 'clear'; G.clearT = 3; emit(G, { k: 'fx', fx: 'clear' }); say(G, 'Capítulo completo!'); }
      G.waiting = at.length > 0 && at.length < alive.length;
    }
  } else if (G.phase === 'clear') {
    G.clearT -= dt;
    if (G.clearT <= 0) { if (G.L + 1 < LEVELS.length) loadLevel(G, G.L + 1); else { G.phase = 'win'; G.won = true; } }
  } else if (G.phase === 'bossdead') {
    G.clearT -= dt; if (G.clearT <= 0) { G.phase = 'win'; G.won = true; emit(G, { k: 'fx', fx: 'win' }); }
  }
}
function hurt(G, p, fromX, fromZ, d) {
  const dx = p.x - fromX, dz = p.z - fromZ, l = Math.hypot(dx, dz) || 1;
  emit(G, { k: 'hurt', to: p.i, d, dx: r2(dx / l), dz: r2(dz / l) });
  emit(G, { k: 'fx', fx: 'hurt', x: p.x, z: p.z, who: p.i });
}
function hitEnemy(G, e, dmg, p) {
  if (e.dead || e.hurt > .05) return;
  e.hp -= dmg; e.hurt = .3;
  const dx = e.x - (p?.x ?? e.x), dz = e.z - (p?.z ?? e.z), l = Math.hypot(dx, dz) || 1;
  e.vx = dx / l * 5; e.vz = dz / l * 5; if (!e.fly) e.vy = 4;
  emit(G, { k: 'fx', fx: 'hit', x: e.x, z: e.z });
  if (e.hp <= 0) { e.dead = true; emit(G, { k: 'fx', fx: 'poof', x: e.x, y: e.y, z: e.z }); }
}

function stepEnemy(G, e, dt, list, P) {
  const d = ENEMY[e.t];
  e.hurt = Math.max(0, e.hurt - dt); e.cd -= dt; e.stT -= dt;
  if (e.pulled > 0) { e.pulled -= dt; return; }
  let near = null, nd = 1e9;
  for (const p of P) { if (p.bubble > 0) continue; const dd = Math.hypot(p.x - e.x, p.z - e.z) + Math.abs(p.y - e.y) * .5; if (dd < nd) { nd = dd; near = p; } }
  let wx = 0, wz = 0;
  if (e.hurt > 0) { wx = e.vx; wz = e.vz; e.vx *= .85; e.vz *= .85; }
  else if (e.t === 'cavaleiro' && near && nd < 7 && Math.abs(near.y - e.y) < 2) {
    const dx = near.x - e.x, dz = near.z - e.z, l = Math.hypot(dx, dz) || 1;
    if (e.st === 'wind') { if (e.stT <= 0) { e.st = 'atk'; e.stT = .25; emit(G, { k: 'fx', fx: 'slash', x: e.x, z: e.z }); } }
    else if (e.st === 'atk') {
      const fx = Math.cos(e.yaw), fz = Math.sin(e.yaw);
      for (const p of P) if (p.bubble <= 0 && p.inv <= 0 && !p.stone && G.t > p.lock && Math.hypot(p.x - (e.x + fx), p.z - (e.z + fz)) < 1.1 && Math.abs(p.y - e.y) < 1.4) hurt(G, p, e.x, e.z, 1);
      if (e.stT <= 0) { e.st = 'walk'; e.cd = 1.3; }
    } else {
      e.yaw = Math.atan2(dz, dx);
      if (l < 1.6 && e.cd <= 0) { e.st = 'wind'; e.stT = .45; }
      else if (l > 1.2) { wx = dx / l * d.sp; wz = dz / l * d.sp; }
    }
  } else if (e.fly) {
    e.ph = (e.ph || Math.random() * 6) + dt;
    if (e.t === 'broto') {
      // ventinho: balança de um lado para o outro e às vezes sopra lufadas
      e.x = e.hx + Math.sin(e.ph * .9) * 2.2; e.z = e.hz + Math.sin(e.ph * .5) * 1.2; e.y = e.hy + Math.abs(Math.sin(e.ph * 1.8)) * .6;
      e.yaw = Math.cos(e.ph * .9) > 0 ? 0 : Math.PI;
      if (near && nd < 7 && e.cd <= 0) { const dx = near.x - e.x, dz = near.z - e.z, l = Math.hypot(dx, dz) || 1; e.cd = 3; G.proj.push({ id: G.nextId++, k: 'leafe', o: -1, x: e.x, y: e.y + .3, z: e.z, vx: dx / l * 5, vy: 0, vz: dz / l * 5, life: 1.6, dmg: 1 }); }
      return;
    }
    if (e.t === 'morcego') {
      e.x = e.hx + Math.sin(e.ph * .8) * 3; e.z = e.hz + Math.sin(e.ph * 1.6) * 1.6; e.y = e.hy + Math.sin(e.ph * 2.4) * .5;
      e.yaw = Math.cos(e.ph * .8) > 0 ? 0 : Math.PI;
      return;
    }
    // fagulha: flutua e dá choque perto
    e.y = e.hy + Math.sin(e.ph * 2) * .3;
    if (e.st === 'charge') {
      if (e.stT <= 0) {
        e.st = 'idle'; e.cd = 2.6; emit(G, { k: 'fx', fx: 'zap', x: e.x, z: e.z });
        for (const p of P) if (p.bubble <= 0 && Math.hypot(p.x - e.x, p.z - e.z) < 2.3 && Math.abs(p.y - e.y) < 2) hurt(G, p, e.x, e.z, 1);
      }
      return;
    }
    if (near && nd < 2.6 && e.cd <= 0) { e.st = 'charge'; e.stT = .75; return; }
    if (near && nd < 7) { const dx = near.x - e.x, dz = near.z - e.z, l = Math.hypot(dx, dz) || 1; if (l > 1.5) { e.x += dx / l * d.sp * dt * .6; e.z += dz / l * d.sp * dt * .6; } e.yaw = Math.atan2(dz, dx); }
    return;
  } else {
    // anda de um lado para o outro e vira na beirada
    if ((e.t === 'brasa' || e.t === 'geada') && near && nd < 7.5 && e.cd <= 0 && Math.abs(near.y - e.y) < 2) {
      const dx = near.x - e.x, dz = near.z - e.z, l = Math.hypot(dx, dz) || 1; e.yaw = Math.atan2(dz, dx); e.cd = 3.2;
      const k = e.t === 'brasa' ? 'fire' : 'shard';
      G.proj.push({ id: G.nextId++, k, o: -1, x: e.x + dx / l * .5, y: e.y + .4, z: e.z + dz / l * .5, vx: dx / l * 6, vy: 0, vz: dz / l * 6, life: 1.6, dmg: 1 });
      emit(G, { k: 'fx', fx: k === 'fire' ? 'fireball' : 'shardshot', x: e.x, z: e.z });
    }
    if (e.t === 'toupeira') {
      if (e.st === 'under') {
        if (near && nd < 8) { const dx = near.x - e.x, dz = near.z - e.z, l = Math.hypot(dx, dz) || 1; if (l > .6) { e.x += dx / l * 2.2 * dt; e.z += dz / l * 2.2 * dt; } }
        if (e.stT <= 0) { e.st = 'walk'; e.cd = 2.4; emit(G, { k: 'fx', fx: 'pop', x: e.x, z: e.z, y: e.y }); for (const p of P) if (p.bubble <= 0 && p.inv <= 0 && !p.stone && G.t > p.lock && Math.hypot(p.x - e.x, p.z - e.z) < 1.2 && Math.abs(p.y - e.y) < 1) hurt(G, p, e.x, e.z, 1); }
        e.vy = 0; return;
      }
      if (near && nd < 7 && e.cd <= 0) { e.st = 'under'; e.stT = 1.6; emit(G, { k: 'fx', fx: 'dig', x: e.x, z: e.z, y: e.y }); return; }
    }
    const ax = e.x + e.dir * (e.r + .25);
    if (Math.abs(e.x - e.hx) > 2.6 && Math.sign(e.x - e.hx) === e.dir) e.dir *= -1;
    else if (e.ground && !groundAt(list, ax, e.z, e.y)) e.dir *= -1;
    wx = e.dir * d.sp; e.yaw = e.dir > 0 ? 0 : Math.PI;
  }
  e.vy = Math.max(e.vy - GRAV * dt, -20);
  const res = moveActor(G, e, wx * dt, e.vy * dt, wz * dt, list);
  if (res.ground) { e.vy = 0; e.ground = res.ground; } else e.ground = null;
  if (res.hitX && e.hurt <= 0) e.dir *= -1;
  if (e.y < FALL_Y) e.dead = true;
}

function stepProj(G, dt, list, P) {
  for (const j of G.proj) {
    j.life -= dt; j.x += j.vx * dt; j.y += j.vy * dt; j.z += j.vz * dt;
    if (j.k === 'tear') { j.vy -= 18 * dt; }
    const box = { x: j.x, y: j.y - .2, z: j.z, r: .2, h: .4 };
    if (j.k === 'leaf') {
      for (const o of G.obj) {
        if (o.k === 'mill' && Math.hypot(o.x - j.x, o.z - j.z) < 1.8) { if (o.sp <= 0) emit(G, { k: 'fx', fx: 'mill', x: o.x, z: o.z }); o.sp = o.keep ? 1e6 : 12; j.life = 0; }
        if (o.k === 'wall' && o.t === 'nevoa' && o.hp > 0 && overlaps({ ...box, r: .5 }, o.box)) { o.hp -= .12; j.life = 0; emit(G, { k: 'fx', fx: 'chip', x: j.x, z: j.z, y: j.y, v: 'nevoa' }); if (o.hp <= 0) emit(G, { k: 'fx', fx: 'clearfog', x: j.x, z: j.z }); }
      }
    }
    if (j.k !== 'ring' && list.some(s => !s.crate && !s.ice && overlaps(box, s))) { j.life = 0; if (j.k === 'tear') emit(G, { k: 'fx', fx: 'boom', x: j.x, z: j.z }); }
    if (j.o >= 0) {
      for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - j.x, e.z - j.z) < e.r + .45 && j.y > e.y - .3 && j.y < e.y + e.h + .3) { hitEnemy(G, e, j.dmg, { x: j.x - j.vx, z: j.z - j.vz }); j.life = 0; break; }
      for (const o of G.obj) {
        if (o.k === 'rope' && !o.cut && j.k === 'star' && Math.hypot(o.x - j.x, o.z - j.z) < 1 && Math.abs(o.y - j.y) < 1.5) { o.cut = true; j.life = 0; emit(G, { k: 'fx', fx: 'cut', x: o.x, z: o.z }); }
      }
      const b = G.boss;
      if (b && b.active && b.st !== 'dead' && Math.hypot(b.x - j.x, b.z - j.z) < 2.8 && j.y > b.y - 4.6 && j.y < b.y + 2.6) { j.life = 0; damageBoss(G, j.dmg + (j.k === 'star' ? 1 : 0)); }
    } else if (j.k !== 'ring') {
      for (const p of P) if (p.bubble <= 0 && p.inv <= 0 && !p.stone && G.t > p.lock && Math.hypot(p.x - j.x, p.z - j.z) < p.r + .4 && j.y > p.y - .3 && j.y < p.y + p.h + .3) { hurt(G, p, j.x - j.vx, j.z - j.vz, j.dmg); j.life = 0; break; }
    } else {
      // onda de choque do chefe: pule por cima
      j.rad += j.sp * dt;
      for (const p of P) {
        if (p.bubble > 0 || p.inv > 0 || p.stone || G.t < p.lock || (j.hit || []).includes(p.i)) continue;
        const d = Math.hypot(p.x - j.x, p.z - j.z);
        if (Math.abs(d - j.rad) < .55 && p.y < .55) { (j.hit ||= []).push(p.i); hurt(G, p, j.x, j.z, 1); }
      }
      if (j.rad > 22) j.life = 0;
    }
  }
  G.proj = G.proj.filter(j => j.life > 0);
}

// ---------- chefe: a Lua Faminta ----------
function bossHit(G, p, inCone, reach, half, kind, dmg) {
  const b = G.boss; if (!b || !b.active || b.st === 'dead') return;
  const dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz) - 2.2, py = p.y + .4;
  if (d > reach || py < b.y - 4.8 || py > b.y + 2.6) return;
  if (d > .3 && (dx * Math.cos(p.yaw) + dz * Math.sin(p.yaw)) / (Math.hypot(dx, dz) || 1) < Math.cos(Math.min(half, 1.2))) return;
  if (kind === 'burn') { b.burn = (b.burn || 0) - 1 / 60; if (b.burn > 0) return; b.burn = .3; }
  damageBoss(G, dmg);
}
function damageBoss(G, dmg) {
  const b = G.boss; if (b.inv > 0 || b.st === 'dead') return;
  b.hp = Math.max(0, b.hp - dmg * (b.st === 'tired' ? 2 : 1)); b.flash = .25; b.inv = .12;
  emit(G, { k: 'fx', fx: 'bosshit', x: b.x, z: b.z });
  if (b.hp <= 0) { b.st = 'dead'; b.stT = 3.5; G.phase = 'bossdead'; G.clearT = 3.6; say(G, 'A Lua parou de ter fome...'); emit(G, { k: 'fx', fx: 'bossdie', x: b.x, z: b.z }); G.proj = []; G.enemies = []; }
}
function stepBoss(G, dt, P) {
  const b = G.boss; if (!b) return;
  b.flash = Math.max(0, b.flash - dt); b.inv = Math.max(0, b.inv - dt); b.stT -= dt;
  if (!b.active) {
    if (P.some(p => p.x > 61 && p.bubble <= 0)) { b.active = true; b.st = 'intro'; b.stT = 2.4; G.phase = 'boss'; say(G, 'A Lua Faminta acordou!'); emit(G, { k: 'fx', fx: 'boss' }); }
    return;
  }
  if (b.st === 'dead') { b.y -= dt * 1.2; b.yaw += dt * 2; return; }
  const angry = b.hp < b.max / 2;
  const targets = P.filter(p => p.bubble <= 0);
  const tgt = targets[Math.floor(G.t / 4) % Math.max(1, targets.length)];
  if (b.st === 'tired') { b.y += (1.9 - b.y) * Math.min(1, dt * 3); if (b.stT <= 0) { b.st = 'float'; b.stT = 1; } }
  else {
    b.y += (5.4 + Math.sin(G.t * 1.3) * .5 - b.y) * Math.min(1, dt * 2);
    if (tgt) b.x += clamp(tgt.x - b.x, -1, 1) * dt * (angry ? 2.4 : 1.6), b.z += clamp(tgt.z - b.z, -1, 1) * dt * (angry ? 2 : 1.3);
    b.x = clamp(b.x, 63, 88); b.z = clamp(b.z, -6, 6);
  }
  if (tgt) b.yaw = Math.atan2(tgt.z - b.z, tgt.x - b.x);
  if (b.stT > 0) return;
  if (b.st === 'intro' || b.st === 'float') {
    const seq = ['spawn', 'ring', 'tears', 'tired'];
    b.st = seq[b.n++ % seq.length];
    if (b.st === 'spawn') {
      const n = angry ? 3 : 2;
      for (let k = 0; k < n; k++) { const e = spawnEnemy(G, k === 2 ? 'brasa' : 'sombra', b.x + (k - 1) * 1.6, 3, b.z + 1.5); e.hx = e.x; G.enemies.push(e); }
      emit(G, { k: 'fx', fx: 'spawn', x: b.x, z: b.z }); say(G, 'Engula os pesadelos e cuspa estrelas na Lua!'); b.stT = 3;
    } else if (b.st === 'ring') {
      G.proj.push({ id: G.nextId++, k: 'ring', o: -1, x: b.x, y: 0, z: b.z, vx: 0, vy: 0, vz: 0, life: 9, rad: 1, sp: angry ? 8 : 6.5, dmg: 1 });
      if (angry) setTimeoutRing(G, b);
      emit(G, { k: 'fx', fx: 'ring', x: b.x, z: b.z }); b.stT = angry ? 3.4 : 2.8;
    } else if (b.st === 'tears') {
      for (const p of targets) for (let k = 0; k < (angry ? 3 : 2); k++) {
        const tx = p.x + (Math.random() - .5) * 3, tz = p.z + (Math.random() - .5) * 3;
        G.proj.push({ id: G.nextId++, k: 'tear', o: -1, x: tx, y: 11 + k * 3, z: tz, vx: 0, vy: -2, vz: 0, life: 4, dmg: 1, mark: true });
      }
      emit(G, { k: 'fx', fx: 'tears', x: b.x, z: b.z }); b.stT = 3;
    } else if (b.st === 'tired') { b.stT = angry ? 3.6 : 4.6; say(G, 'Ele cansou! Ataquem agora!'); emit(G, { k: 'fx', fx: 'tired', x: b.x, z: b.z }); }
  } else { b.st = 'float'; b.stT = angry ? .8 : 1.4; }
}
function setTimeoutRing(G, b) { G.proj.push({ id: G.nextId++, k: 'ring', o: -1, x: b.x, y: 0, z: b.z, vx: 0, vy: 0, vz: 0, life: 9, rad: -3, sp: 8, dmg: 1 }); }

// ---------- rede: retrato do mundo ----------
const DYN = { gate: ['o', 'latched'], lift: ['ph'], torch: ['lit'], crystal: ['ch'], rope: ['cut'], crack: ['gone'], wall: ['hp'], water: ['fz'], mill: ['sp'], story: ['done'], crate: ['x', 'y', 'z'], plate: ['on'], bridge: ['on', 'latched'], stairs: ['on'], check: ['on'] };
const FLAGS = ['puff', 'inh', 'use', 'stone', 'dig', 'glide'];
export function packPlayer(p) {
  let f = 0; FLAGS.forEach((k, n) => { if (p[k]) f |= 1 << n; });
  return [r2(p.x), r2(p.y), r2(p.z), r2(p.yaw), p.hp, p.pw || '', p.mouth || '', f, r2(p.bubble), r2(p.atkT), p.swing, r2(p.inv), r2(p.vy), r2(p.walk % 100), p.ground ? 1 : 0];
}
export function unpackPlayer(p, a) {
  if (!a) return;
  [p.x, p.y, p.z, p.yaw, p.hp, p.pw, p.mouth] = a; p.pw ||= null; p.mouth ||= null;
  FLAGS.forEach((k, n) => { p[k] = !!(a[7] & (1 << n)); });
  p.bubble = a[8]; p.atkT = a[9]; p.swing = a[10]; p.inv = a[11]; p.vy = a[12]; p.walk = a[13]; p.onGround = !!a[14];
}
export function pack(G) {
  return {
    t: r2(G.t), L: G.L, ph: G.phase, cT: r2(G.clearT), ck: G.check, gm: G.gems, ft: G.fitas, sig: G.sig, w: G.waiting ? 1 : 0,
    P: G.players.map(packPlayer), A: G.players.map(p => p.actDone), N: G.players.map(p => p.name),
    E: G.enemies.map(e => [e.id, e.t, r2(e.x), r2(e.y), r2(e.z), r2(e.yaw), e.hp, e.st, r2(e.hurt), e.pulled > 0 ? 1 : 0]),
    O: G.obj.map(o => (DYN[o.k] || []).map(k => typeof o[k] === 'number' ? r2(o[k]) : o[k])),
    I: G.items.filter(it => !it.taken).map(it => [it.id, it.k, r2(it.x), r2(it.y), r2(it.z), it.pw || it.n || 0]),
    J: G.proj.map(j => [j.id, j.k, r2(j.x), r2(j.y), r2(j.z), r2(j.vx), r2(j.vz), j.rad != null ? r2(j.rad) : 0]),
    B: G.boss ? [r2(G.boss.x), r2(G.boss.y), r2(G.boss.z), G.boss.hp, G.boss.max, G.boss.st, r2(G.boss.flash), G.boss.active ? 1 : 0, r2(G.boss.yaw)] : null,
    ev: G.ev.slice(-24),
  };
}
export function applySnapshot(G, s, mine) {
  if (s.L !== G.L) {
    const keep = G.players.map(p => ({ hp: p.hp, pw: p.pw }));
    loadLevel(G, s.L);
    G.players.forEach((p, i) => Object.assign(p, keep[i]));
  }
  G.t = s.t; G.phase = s.ph; G.clearT = s.cT; G.check = s.ck; G.gems = s.gm; G.fitas = s.ft || []; G.sig = s.sig || {}; G.waiting = !!s.w;
  s.P.forEach((a, i) => {
    const p = G.players[i] || (G.players[i] = newPlayer(i, s.N?.[i], [0, 0, 0]));
    if (s.N?.[i]) p.name = s.N[i];
    if (i === mine) { const ack = s.A?.[i] || 0; p.act = p.act.filter(x => x.id > ack); return; }
    unpackPlayer(p, a);
  });
  G.enemies = s.E.map(a => ({ id: a[0], t: a[1], x: a[2], y: a[3], z: a[4], yaw: a[5], hp: a[6], st: a[7], hurt: a[8], pulled: a[9], r: ENEMY[a[1]].r, h: ENEMY[a[1]].h }));
  G.obj.forEach((o, n) => { const v = s.O[n]; if (!v) return; (DYN[o.k] || []).forEach((k, m) => { o[k] = v[m]; }); });
  G.items = s.I.map(a => ({ id: a[0], k: a[1], x: a[2], y: a[3], z: a[4], pw: a[1] === 'pstar' ? a[5] : null, n: a[5] }));
  G.proj = s.J.map(a => ({ id: a[0], k: a[1], x: a[2], y: a[3], z: a[4], vx: a[5], vz: a[6], rad: a[7] }));
  if (s.B && G.boss) { const b = G.boss; [b.x, b.y, b.z, b.hp, b.max, b.st, b.flash] = s.B; b.active = !!s.B[7]; b.yaw = s.B[8]; }
  stepKin(G, 0);
}
// o convidado manda isto; o anfitrião copia para o jogador dele
export function guestPacket(p) { return { s: packPlayer(p), a: p.act.slice(-20) }; }
export function applyGuest(G, i, pk) {
  const p = G.players[i]; if (!p || !pk) return;
  const keep = G.t < p.lock ? { hp: p.hp, pw: p.pw, mouth: p.mouth, inv: p.inv } : null;
  unpackPlayer(p, pk.s);
  if (keep) Object.assign(p, keep);
  p.ground = p.onGround ? (p.ground || {}) : null;
  for (const a of pk.a || []) if (a.id > p.actDone && !p.act.some(x => x.id === a.id)) p.act.push(a);
  p.act = p.act.filter(a => a.id > p.actDone);
}
