// Lumi & Nox — fases, falas e cenas (só dados). O motor (nhac-engine.js) lê daqui.
// ---------- fases ----------
// caixa: [x0, x1, z0, z1, topo, base, material]
export const B = (x0, x1, z0, z1, y1 = 0, y0 = y1 - 3, m = 'grama') => ({ x0, x1, z0, z1, y0, y1, m });
// fala: [quem, texto, filtro]  quem: A = Lumi, B = Nox, N = narrador, L = a Lua, K = Sir Ninguém, W = a Bruxa, M = Mestre Badalo, R = o Rei
// filtro: 1 = só em dupla, 2 = só sozinho. Nox fala nos dois modos: sozinho, ele é a sombra de Lumi.
export const S = (x, lines, y = 0) => ({ k: 'story', x, y, lines });
// personagem parado no mapa: fala quando alguém chega perto (raio r)
export const NPC = (x, z, npc, lines, y = 0, r = 3.2) => ({ k: 'story', x, z, y, r, npc, lines });
// escada em espiral em volta de um pilar: n degraus por volta, subindo dy por degrau
export function spiral(cx, cz, rad, n, a0, y0, dy, count, size = 3.3, m = 'pedra', skip = []) {
  const out = [];
  for (let i = 0; i < count; i++) {
    if (skip.includes(i)) continue;
    const a = a0 + i * Math.PI * 2 / n, x = cx + Math.cos(a) * rad, z = cz + Math.sin(a) * rad, y = y0 + i * dy, h = size / 2;
    out.push(B(x - h, x + h, z - h, z + h, y, y - 1.2, m));
  }
  return out;
}
export const seg = (cx, cz, rad, n, a0, y0, dy, i) => { const a = a0 + i * Math.PI * 2 / n; return { x: cx + Math.cos(a) * rad, y: y0 + i * dy, z: cz + Math.sin(a) * rad }; };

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
      S(2, [['A', 'Tá tudo quieto demais... ninguém acordou hoje.'], ['B', 'Nem o galo. Nem o Seu Bento da padaria. Nem a vovó Brígida.'], ['B', 'Psiu. Tô aqui no chão. Eu sou a sua sombra, lembra?', 2]]),
      { k: 'enemy', t: 'sombra', x: 9, z: 0 }, { k: 'enemy', t: 'sombra', x: 16, z: 2 },
      { k: 'gem', x: 6, y: 1, z: 0 }, { k: 'gem', x: 14, y: 2.2, z: -3.5 }, { k: 'gem', x: 22.5, y: 2.5, z: 0 },
      S(24, [['A', 'Esses pesadelos não param de sair das casas!'], ['B', 'Sem a canção da princesa, todo mundo dorme e sonha feio. E os sonhos feios ganham perninhas.']]),
      S(30, [['A', 'Olha as chaminés! Os sonhos estão saindo das casas e subindo...'], ['B', '...direto pra boca da Lua.']]),
      { k: 'enemy', t: 'brasa', x: 33, z: 1 },
      { k: 'wall', t: 'teia', box: B(40, 41, -4.5, 4.5, 7, 0) },
      { k: 'check', x: 44, z: -4.2 }, { k: 'gem', x: 46, y: 1, z: 2 },
      { k: 'enemy', t: 'sombra', x: 51, z: 2 }, { k: 'enemy', t: 'morcego', x: 60, y: 2.4, z: 0 },
      { k: 'plate', id: 'pa', x: 58, y: 2.6, z: -3.3 }, { k: 'plate', id: 'pb', x: 63, y: 0, z: 2.5 },
      { k: 'crate', x: 51, y: 0, z: 2.6, solo: true },
      { k: 'gate', id: 'g2', box: B(67, 68, -4.5, 4.5, 4.5, 0, 'portao'), when: ['pa', 'pb'], latch: true },
      { k: 'gem', x: 58, y: 3.8, z: -3.3 }, { k: 'food', x: 70, y: .6, z: 0 }, { k: 'check', x: 70, z: -4.2 },
      S(71, [['A', 'Duas tochas apagadas. Alguém apagou de propósito...'], ['B', 'Fogo nelas! E cuidado com aquele de capuz — é ladrão de poder.']]),
      { k: 'torch', id: 't2', x: 73, y: 0, z: -3.6, keep: true }, { k: 'torch', id: 't3', x: 86, y: 0, z: -3.6, keep: true },
      { k: 'enemy', t: 'brasa', x: 77, z: 2.5 }, { k: 'enemy', t: 'sombra', x: 84, z: -1 }, { k: 'enemy', t: 'gatuno', x: 88, z: 2 },
      { k: 'gem', x: 75, y: 2.4, z: 2 }, { k: 'gem', x: 79, y: 3.8, z: -2 }, { k: 'fita', n: 0, x: 83, y: 5.4, z: 2 },
      { k: 'gate', id: 'g3', box: B(90, 91, -4.5, 4.5, 4.5, 0, 'portao'), when: ['t2', 't3'], latch: true },
      { k: 'lift', box: B(92, 97, -1.5, 1.5, 0, -.4, 'madeira'), to: [7, 0, 0], period: 7 },
      { k: 'enemy', t: 'morcego', x: 98, y: 2.4, z: 0 }, { k: 'gem', x: 98, y: 1.6, z: 0 },
      S(105, [['B', 'Lobos de cera! Eles cercam antes de pular — quando abaixarem, sai da frente.'], ['A', 'Os sonhos estão indo pra floresta...'], ['B', 'Então é pra lá que a gente vai.']]),
      { k: 'enemy', t: 'lobo', x: 112, z: -2 }, { k: 'enemy', t: 'lobo', x: 116, z: 2.5 }, { k: 'gem', x: 115, y: 1, z: 3 }, { k: 'food', x: 109, y: .6, z: 3 },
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
      S(3, [['A', 'Essas árvores estão... sussurrando?'], ['B', 'Não são as árvores. É o Gigante. Ele fala dormindo.']]),
      NPC(12, -3.4, 'cavaleiro', [['K', 'Alto lá! Quem vem... ah. São só duas bolinhas.', 1], ['K', 'Alto lá! Quem vem... ah. É só uma bolinha. E a sombra dela.', 2], ['A', 'Quem é você?'], ['K', 'Sir Leandro, guarda da princesa Alba. Ou o que sobrou dele.'], ['K', 'A Lua desceu do céu e levou a princesa bem na minha frente. Eu... não consegui fazer nada.'], ['A', 'A gente vai buscar ela!'], ['K', 'Vocês? Hah. Então corram. O caminho passa pelo lago, pela Torre do Sino e pelo castelo. Eu encontro vocês lá.']]),
      { k: 'enemy', t: 'sombra', x: 8, z: 1 }, { k: 'gem', x: 5, y: 1, z: 2 },
      { k: 'enemy', t: 'rocha', x: 17, z: 0 },
      S(18, [['A', 'Um muro enorme... mas o chão ali na frente tá rachado.']]),
      { k: 'crack', box: B(24, 29, -2, 2, 0, -.6, 'rachado') },
      { k: 'gem', x: 33, y: -2, z: 0 }, { k: 'fita', n: 1, x: 27, y: -2.2, z: 1.2 },
      { k: 'check', x: 44, z: -4.2 },
      { k: 'enemy', t: 'cavaleiro', x: 47, z: 0 },
      { k: 'wall', t: 'espinhos', box: B(52, 53, -4.5, 4.5, 7, 0) },
      { k: 'rope', id: 'r1', x: 60, y: 1.6, z: -3.4 },
      { k: 'bridge', box: B(62, 73, -1.6, 1.6, 0, -.4, 'madeira'), when: ['r1'] },
      { k: 'gem', x: 67, y: 1.2, z: 0 }, { k: 'check', x: 76, z: -4.2 }, { k: 'enemy', t: 'morcego', x: 70, y: 2.6, z: 0 },
      { k: 'enemy', t: 'broto', x: 78, y: 1.6, z: 0 },
      S(80, [['B', 'Que névoa roxa... tem cheiro de pesadelo.'], ['A', 'Um vento forte resolve isso.']]),
      { k: 'wall', t: 'nevoa', box: B(84, 85, -4.5, 4.5, 7, 0) },
      { k: 'mill', id: 'm1', x: 91, y: 0, z: 3.4 },
      { k: 'lift', id: 'L2', box: B(94, 98, -1.5, 1.5, .3, -.1, 'madeira'), to: [0, 7.2, 0], when: ['m1'], dur: 2.4, ride: true },
      { k: 'plate', id: 'q2', x: 104, y: 7.5, z: 3 },
      { k: 'stairs', box: B(88, 90, -4.5, -2.5, 1.9, 1.5, 'madeira'), when: ['q2'], latch: true },
      { k: 'stairs', box: B(90, 92, -4.5, -2.5, 3.8, 3.4, 'madeira'), when: ['q2'], latch: true },
      { k: 'stairs', box: B(92, 94, -4.5, -2.5, 5.7, 5.3, 'madeira'), when: ['q2'], latch: true },
      { k: 'stairs', box: B(96, 100, -4.5, -2.5, 7.5, 7.1, 'madeira'), when: ['q2'], latch: true },
      { k: 'gem', x: 96, y: 9, z: 0 }, { k: 'food', x: 102, y: 8.1, z: -2 },
      S(106, [['A', 'Olha lá no fundo... é o Gigante!'], ['B', 'Cem anos dormindo e a Lua nunca conseguiu engolir o sonho dele.'], ['A', 'Por quê?'], ['B', 'Dizem que ele sonha que tá acordado. Esperto, né?']], 7.5),
      { k: 'enemy', t: 'cavaleiro', x: 116, z: 1, y: 7.5 }, { k: 'enemy', t: 'lobo', x: 122, z: -2, y: 7.5 },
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
      S(3, [['A', 'Essa água é salgada...'], ['B', 'É um lago de lágrimas. Alguém chorou um lago inteiro.'], ['A', 'Quem chorou tanto assim?'], ['B', 'A princesa. Dizem que ela chorou daqui de baixo até a Lua ouvir.']]),
      { k: 'enemy', t: 'geada', x: 9, z: 0 }, { k: 'enemy', t: 'sombra', x: 15, z: 2 }, { k: 'gem', x: 6, y: 1, z: 2 },
      { k: 'water', box: B(20, 38, -4.5, 4.5, -.3, -2.4) },
      { k: 'gem', x: 29, y: 1, z: 0 }, { k: 'check', x: 40, z: -4.2 },
      S(41, [['B', 'Fogo de um lado, gelo do outro...'], ['A', 'Gelo apaga fogo, fogo derrete gelo. Vamos ter que trocar de poder!']]),
      NPC(42.5, 3.2, 'bruxa', [['W', 'Hihi. Duas boquinhas famintas no meu lago.', 1], ['W', 'Hihi. Uma boquinha faminta e uma sombra falante no meu lago.', 2], ['W', 'Eu sou a Bruxa do Lago. Vi a Lua passar voando com a princesa no colo.'], ['W', 'Ela levou a menina para cantar só pra ela. Uma Lua com fome de canção, imagina.'], ['A', 'Como a gente chega lá em cima?'], ['W', 'Pela Torre do Sino. Toquem o sino grande e o céu abre caminho. Hihi.']]),
      { k: 'wall', t: 'chama', box: B(44, 45, -4.5, 4.5, 7, 0) },
      { k: 'enemy', t: 'brasa', x: 49, z: 2 },
      { k: 'wall', t: 'gelo', box: B(53, 54.5, -4.5, 4.5, 7, 0) },
      { k: 'check', x: 57, z: -4.2 }, { k: 'food', x: 58, y: .6, z: 2 },
      { k: 'enemy', t: 'toupeira', x: 62, z: 0 },
      S(60, [['A', 'Raízes até o céu. Por cima não dá...'], ['B', '...mas por baixo dá!']]),
      { k: 'enemy', t: 'gosma', x: 64, z: -2.5 },
      { k: 'wall', t: 'raiz', box: B(67, 68, -4.5, 4.5, 7, 0) },
      { k: 'plate', id: 'pc', x: 72, y: 0, z: -3 }, { k: 'plate', id: 'pd', x: 76, y: 0, z: 3 }, { k: 'crate', x: 70, y: 0, z: 1, solo: true },
      { k: 'enemy', t: 'geada', x: 74, z: 0 }, { k: 'enemy', t: 'arqueiro', x: 99, z: -3 },
      { k: 'gate', id: 'g4', box: B(79, 80, -4.5, 4.5, 4.5, 0, 'portao'), when: ['pc', 'pd'], latch: true },
      { k: 'water', box: B(80, 94, -4.5, 4.5, -.3, -2.4) },
      { k: 'fita', n: 2, x: 87, y: 1.4, z: -3.5 },
      S(95, [['B', 'Lá longe... uma torre com um sino enorme.'], ['A', 'E depois dela, o castelo. A Lua tá bem em cima dele. Esperando a gente.']]),
      { k: 'gem', x: 98, y: 1, z: 0 }, { k: 'goal', x: 102, z: 0 },
    ],
  },
  // ---------- Capítulo 4: a torre em espiral (sobe girando em volta do pilar; a câmera gira junto) ----------
  (() => {
    const cx = 20, cz = -10, rad = 5.8, n = 12, a0 = Math.PI / 2, y0 = .4, dy = .4;
    const at = i => seg(cx, cz, rad, n, a0, y0, dy, i);
    // cerca invisível do lado de fora dos degraus com obstáculo (não dá para contornar flutuando)
    const fence = i => { const q = seg(cx, cz, rad + 2.6, n, a0, y0, dy, i); return { x0: q.x - 1.4, x1: q.x + 1.4, z0: q.z - 1.4, z1: q.z + 1.4, y0: q.y - 1, y1: q.y + 3.5, m: 'inv' }; };
    const foot = (i, h = 3.5) => { const q = at(i); return B(q.x - 1.65, q.x + 1.65, q.z - 1.65, q.z + 1.65, q.y + h, q.y, 'portao'); };
    const top = at(30).y + .4;
    const S2 = (i, lines) => ({ ...S(0, lines, at(i).y), x: at(i).x, z: at(i).z, r: 2.6 });
    const E = (t, i, extra = {}) => ({ k: 'enemy', t, x: at(i).x, y: at(i).y + (extra.up || 0), z: at(i).z, pa: Math.PI / 2 + i * Math.PI * 2 / n + Math.PI / 2, range: 1.2, ...extra });
    const gem = (i, up = 1) => ({ k: 'gem', x: at(i).x, y: at(i).y + up, z: at(i).z });
    const bellAt = (i, id) => { const q = seg(cx, cz, rad + 1.1, n, a0, y0, dy, i); return { k: 'bell', id, x: q.x, y: q.y, z: q.z }; };
    const chk = i => ({ k: 'check', x: at(i).x, y: at(i).y, z: at(i).z, r: 1 });
    const lf = at(20);
    return {
      name: 'A Torre do Sino', sub: 'Capítulo 4', sky: 2, set: 'torre', decorAll: true, fallRel: 7,
      spawn: [[19, 0, 3], [21, 0, 3]],
      cams: [{ x0: -20, x1: 60, z0: -50, z1: 30, orbit: [cx, cz], up: 2.6, dist: 2 }],
      cine: { from: [20, 2, 16], to: [26, 16, 8], look: [20, 14, -10] },
      boxes: [
        B(4, 36, -26, 6, 0, -3, 'grama'),
        B(cx - 4, cx + 4, cz - 4, cz + 4, top, -3, 'muro'),
        ...spiral(cx, cz, rad, n, a0, y0, dy, 31, 3.3, 'pedra', [20]),
        // bordas do pátio
        { x0: 2, x1: 4, z0: -28, z1: 8, y0: -5, y1: 40, m: 'inv' }, { x0: 36, x1: 38, z0: -28, z1: 8, y0: -5, y1: 40, m: 'inv' },
        { x0: 2, x1: 38, z0: 6, z1: 8, y0: -5, y1: 40, m: 'inv' }, { x0: 2, x1: 38, z0: -28, z1: -26, y0: -5, y1: 40, m: 'inv' },
        ...[5, 6, 7, 14, 15, 16, 27, 28, 29].map(fence),
      ],
      decor: [
        ['torre', 6, -40, 0, 2.2], ['torre', 40, -36, 0, 1.8], ['pinheiro', 8, -24, 0, 1.6], ['pinheiro', 32, -24, 0, 1.4], ['pinheiro', 6, 2, 0, 1.3], ['pinheiro', 34, 3, 0, 1.5],
        ['tumulo', 10, -4, 0, 1], ['poste', 14, 2, 0, 1], ['poste', 26, 2, 0, 1], ['sinao', cx, cz, top, 1.4],
        ['torre', -20, -10, 0, 2.4], ['torre', 60, -14, 0, 2.6], ['pinheiro', -8, 14, 0, 2], ['pinheiro', 48, 16, 0, 2],
      ],
      ents: [
        S(18, [['A', 'Que torre enorme... o sino tá lá no topo!'], ['B', 'A escada dá a volta no pilar. Gira a câmera se precisar: Q e E, ou arrasta o mouse.']]),
        { k: 'enemy', t: 'sombra', x: 14, z: 0 }, { k: 'enemy', t: 'sombra', x: 27, z: -1 },
        E('sineiro', 2),
        S2(1, [['B', 'Aquele ali bate sino. Ele é duro demais pra sugar de primeira.'], ['B', 'Pula e cai em cima dele com tudo — Shift no ar — ou cospe uma estrela. Quando ele ficar tonto, suga!']]),
        bellAt(4, 'b1'),
        S2(5, [['A', 'Uma porta de ferro... e um sino ali do lado.'], ['B', 'Martelada no sino!']]),
        { k: 'gate', id: 'g1', box: foot(6), when: ['b1'], latch: true, noTop: true },
        gem(3), gem(5), chk(8), gem(9, 1.4),
        S2(9, [['A', 'Falta um degrau!'], ['B', 'Pula! Se cair, você volta pro último lampião.']]),
        E('gosma', 12), gem(13),
        { k: 'wall', t: 'tabua', box: foot(15), cap: 0 },
        S2(14, [['B', 'Tábuas pregadas. Martelo resolve.']]),
        E('arqueiro', 17), chk(18), gem(19, 1.2),
        { k: 'lift', box: B(lf.x - 1.5, lf.x + 1.5, lf.z - 1.5, lf.z + 1.5, lf.y - 1.4, lf.y - 1.8, 'madeira'), to: [0, 2.6, 0], period: 5 },
        { k: 'enemy', t: 'morcego', x: lf.x, y: lf.y + 2, z: lf.z },
        E('sineiro', 23), gem(22), { k: 'food', x: at(24).x, y: at(24).y + .6, z: at(24).z },
        bellAt(25, 'b2'), bellAt(27, 'b3'),
        S2(24, [['A', 'Dois sinos e mais uma porta.'], ['B', 'Tem que tocar os dois quase juntos. Um de cada vez, bem rapidinho!', 2], ['B', 'Cada um toca um. Ao mesmo tempo!', 1]]),
        E('lobo', 26), chk(26),
        { k: 'gate', id: 'g2', box: foot(28), when: ['b2', 'b3'], latch: true, noTop: true },
        { k: 'fita', n: 3, x: 20, y: .6, z: -22 }, { k: 'gem', x: 32, y: 1, z: -20 }, { k: 'gem', x: 8, y: 1, z: -20 },
        { ...S(0, [['A', 'O sino grande!'], ['B', 'Toca ele com tudo! Esse som a Lua ouve lá de cima.'], ['N', 'DONNNG... O som do sino rolou pelo céu inteiro. Lá em cima, a Lua tremeu — e o caminho até o castelo se abriu.']], top), x: cx, z: cz + 2, r: 3 },
        { k: 'goal', x: cx, z: cz - 1.5, y: top },
      ],
    };
  })(),
  // ---------- Capítulo 5: jardim aberto, três caminhos em qualquer ordem ----------
  {
    name: 'O Jardim Real', sub: 'Capítulo 5', sky: 0, set: 'jardim', decorAll: true,
    spawn: [[-1.2, 0, 22], [1.2, 0, 22]],
    cine: { from: [0, 3, 30], to: [0, 9, 12], look: [0, 3, -14] },
    boxes: [
      B(-2.5, 2.5, 8, 26), B(-9, 9, -9, 8),
      B(-24, -9, -2.5, 2.5, 0, -3, 'pedra'), B(-48, -38, -5, 5),
      B(9, 26, -2.5, 2.5, 0, -3, 'pedra'), B(26, 44, -9, 9, 0, -3, 'piso'), B(26, 44, -10, -9, 4, -3, 'muro'), B(44, 45, -10, 10, 4, -3, 'muro'),
      B(-2.5, 2.5, -26, -9, 0, -3, 'piso'), B(-4, 4, -32, -26, 0, -3, 'piso'),
      // não dá para contornar o portão por fora
      { x0: -9, x1: -3, z0: -10.5, z1: -9, y0: -5, y1: 40, m: 'inv' }, { x0: 3, x1: 9, z0: -10.5, z1: -9, y0: -5, y1: 40, m: 'inv' },
    ],
    decor: [
      ['arvore', -7, 12, 0, 1.2], ['arvore', 7, 12, 0, 1.2], ['cogumelo', -6, -6, 0, 1.3], ['cogumelo', 6, -6, 0, 1.3],
      ['poste', -8.5, 7.5, 0, 1], ['poste', 8.5, 7.5, 0, 1], ['poste', -2.8, -25, 0, 1], ['poste', 2.8, -25, 0, 1],
      ['arvore', -20, -8, 0, 1.6], ['arvore', -14, 7, 0, 1.4], ['tumulo', -44, -4, 0, 1], ['arvore', -50, 8, 0, 2],
      ['torre', 0, -60, 0, 3], ['torre', -24, -52, 0, 2.2], ['torre', 24, -52, 0, 2.2],
      ['arvore', 20, -8, 0, 1.4], ['arvore', 16, 8, 0, 1.5], ['vitral', 35, -9.9, 0, 1.4],
      ['sonho', -43, -2, 0, 1], ['sonho', 0, -40, 0, 1],
    ],
    ents: [
      { ...S(0, [['B', 'O Jardim Real. O portão do castelo é lá no fundo.']]), z: 20, r: 4 },
      { ...NPC(-5.5, 5.5, 'cavaleiro', [['K', 'Chegaram! Sir Leandro, ao seu dispor de novo.'], ['K', 'O portão tem três selos: a tocha no fim da ponte de sonho, a oeste. O raio de luz na sala dos espelhos, a leste.'], ['K', 'E as duas placas aqui na praça precisam de peso ao mesmo tempo.', 1], ['K', 'E as duas placas aqui na praça precisam de peso ao mesmo tempo. Empurra aquele caixote numa delas.', 2], ['B', 'Três selos, três caminhos. Qualquer ordem.']]) },
      { k: 'check', x: 0, z: 6, r: 1 },
      { k: 'enemy', t: 'lobo', x: 5, z: 3 }, { k: 'enemy', t: 'lobo', x: -5, z: -3 }, { k: 'enemy', t: 'gatuno', x: 6, z: -6 },
      { k: 'plate', id: 'pA', x: -5, y: 0, z: -6 }, { k: 'plate', id: 'pB', x: 5, y: 0, z: -6 }, { k: 'crate', x: 0, y: 0, z: 3, solo: true },
      { k: 'gem', x: 0, y: 1, z: 14 }, { k: 'gem', x: -7, y: 1, z: 0 }, { k: 'gem', x: 7, y: 1, z: 0 },
      // oeste: Vela → ponte de sonho → tocha
      { k: 'enemy', t: 'pavio', x: -15, y: 2.2, z: 0 },
      { ...S(-20, [['A', 'Acaba o chão...'], ['B', 'Não acaba não. Acende a Vela e olha de novo. Segura o botão do poder.']]), z: 0, r: 3 },
      { k: 'ghost', box: B(-38, -24, -1.6, 1.6, 0, -.4, 'sonho') },
      { k: 'check', x: -42, z: 0, r: 1 }, { k: 'enemy', t: 'pavio', x: -45, y: 2.4, z: 3 }, { k: 'enemy', t: 'sombra', x: -44, z: -2 },
      { k: 'torch', id: 'tW', x: -46, y: 0, z: -3.5, keep: true },
      { k: 'fita', n: 4, x: -46, y: .6, z: 3.5 }, { k: 'gem', x: -31, y: 1.2, z: 0 },
      // leste: Espelho → raio de luz → receptor
      { k: 'enemy', t: 'reflexo', x: 16, z: 0 },
      S(25, [['A', 'Uma torre que atira luz!'], ['B', 'Com o Espelho, para na frente do raio e vira para o cristal. A luz volta pra onde você olhar.']]),
      { k: 'turret', x: 43, y: 0, z: 6, yaw: Math.PI, every: 2.2 },
      { k: 'receptor', id: 'rE', x: 33, y: 0, z: -7.5, keep: true },
      { k: 'enemy', t: 'arqueiro', x: 40, z: -5 }, { k: 'check', x: 28, z: 0, r: 1 }, { k: 'food', x: 30, y: .6, z: 2 },
      { k: 'gem', x: 38, y: 1, z: 0 },
      // norte: portão com os três selos
      { k: 'gate', id: 'gN', box: B(-3, 3, -10, -9, 5, 0, 'portao'), when: ['tW', 'rE', 'pA', 'pB'], latch: true },
      { ...S(0, [['K', 'Abriu! Vão, vão! Eu seguro os pesadelos aqui atrás.'], ['A', 'Obrigado, Sir Leandro!']]), z: -12, r: 3 },
      { k: 'enemy', t: 'cavaleiro', x: 0, z: -18 },
      { k: 'goal', x: 0, z: -29 },
    ],
  },
  // ---------- Capítulo 6: o castelo e Sir Eclipse ----------
  {
    name: 'Castelo da Lua', sub: 'Capítulo 6', sky: 2, set: 'castelo',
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
      S(2, [['A', 'O castelo... cheio de armaduras.'], ['B', 'E elas se mexem sozinhas. Olho aberto.']]),
      { k: 'enemy', t: 'faisca', x: 8, y: 1.4, z: 1 }, { k: 'enemy', t: 'brasa', x: 15, z: 2.5 }, { k: 'enemy', t: 'reflexo', x: 11, z: -1 },
      S(12, [['A', 'Esses quadros... é a princesa cantando na janela.'], ['B', 'E a Lua descendo pra ouvir. Mais perto. E mais perto.'], ['A', 'Até levar ela embora.']]),
      { k: 'wall', t: 'gelo', box: B(22, 23.5, -4.5, 4.5, 7, 0) },
      { k: 'crystal', id: 'c1', x: 28, y: 1, z: -3.4 },
      { k: 'lift', id: 'L3', box: B(34, 38, -2, 2, 0, -.4, 'madeira'), to: [0, 7.5, 0], when: ['c1'], dur: 2, ride: true },
      { k: 'check', x: 29, z: -4.2 }, { k: 'gem', x: 26, y: 1, z: 2 }, { k: 'food', x: 32, y: .6, z: 3 },
      { k: 'enemy', t: 'cavaleiro', x: 43, z: 0, y: 7.5 },
      { k: 'wall', t: 'espinhos', box: B(46.5, 47.5, -4.5, 4.5, 14.5, 7.5) },
      { k: 'enemy', t: 'faisca', x: 50, y: 9, z: 2 }, { k: 'enemy', t: 'arqueiro', x: 53, y: 7.5, z: -2 },
      { k: 'crystal', id: 'c2', x: 49, y: 8.5, z: -3.6 }, { k: 'crystal', id: 'c3', x: 54, y: 8.5, z: 3.6 },
      { k: 'gate', id: 'g3', box: B(55, 56, -4.5, 4.5, 12, 7.5, 'portao'), when: ['c2', 'c3'], latch: true },
      { k: 'gem', x: 41, y: 9, z: -3 }, { k: 'fita', n: 5, x: 51, y: 11, z: -4 },
      { k: 'check', x: 57, z: -4.2, y: 7.5 },
      S(58, [['E', 'Pequenos demais. Barulhentos demais. ACORDADOS demais.'], ['E', 'A princesa canta para a Lua agora. Voltem a dormir.'], ['A', 'Sai da frente, lata velha!']]),
      { k: 'boss', kind: 'eclipse', x: 80, y: 0, z: 0, wake: 61, arena: [63, 88, -8, 8] },
    ],
  },
  // ---------- Capítulo 7: o céu da Lua ----------
  {
    name: 'O Céu da Lua', sub: 'Capítulo 7', sky: 2, set: 'ceu', fallRel: 6,
    spawn: [[0, 0, -1.2], [0, 0, 1.2]],
    cine: { from: [2, 3, 8], to: [40, 12, 14], look: [76, 6, 0] },
    boxes: [
      B(-4, 8, -3, 3, 0, -2, 'pedra'), B(11, 15, -2, 2, .8, -1, 'pedra'), B(18, 22, -2, 2, 1.6, -.2, 'pedra'),
      B(36, 42, -3, 3, 2.4, .6, 'pedra'), B(45, 49, -2, 2, 1.6, -.2, 'pedra'), B(52, 56, -2, 2, .8, -1, 'pedra'), B(58, 63, -2.5, 2.5, 0, -2, 'pedra'),
      B(63, 88, -10, 10, 0, -3, 'piso'),
      { x0: 63, x1: 88, z0: -12, z1: -10, y0: -5, y1: 40, m: 'inv' }, { x0: 63, x1: 88, z0: 10, z1: 12, y0: -5, y1: 40, m: 'inv' }, { x0: 88, x1: 90, z0: -12, z1: 12, y0: -5, y1: 40, m: 'inv' },
    ],
    decor: [['gaiola', 88, -12, 6, 1.2]],
    ents: [
      S(1, [['A', 'Uma escada de nuvens até a Lua...'], ['B', 'Não olha pra baixo.'], ['A', '...olhei.']]),
      { k: 'check', x: 4, z: 0 },
      { k: 'lift', box: B(24, 28, -1.5, 1.5, 1.6, 1.2, 'madeira'), to: [7, .8, 0], period: 6 },
      { k: 'enemy', t: 'morcego', x: 20, y: 3.2, z: 0 }, { k: 'enemy', t: 'faisca', x: 39, y: 3.8, z: 0 }, { k: 'enemy', t: 'pavio', x: 47, y: 3.6, z: 0 },
      { k: 'enemy', t: 'brasa', x: 38, y: 2.4, z: 1.5 }, { k: 'enemy', t: 'morcego', x: 53, y: 2.6, z: 0 },
      { k: 'gem', x: 13, y: 1.8, z: 0 }, { k: 'gem', x: 30, y: 3.4, z: 0 }, { k: 'gem', x: 47, y: 2.6, z: 0 }, { k: 'food', x: 39, y: 3, z: -2 },
      { k: 'check', x: 39, z: 0, y: 2.4 }, { k: 'check', x: 60, z: 0 },
      S(60, [['P', 'Lumi?! Nox?! Vocês vieram!'], ['L', 'A canção é MINHA. A princesinha é MINHA.'], ['A', 'Ela não é de ninguém! Ela é nossa amiga!'], ['B', 'Engole os pesadelos que ela soltar e cospe estrela na cara dela!']]),
      { k: 'boss', x: 80, y: 5, z: 0, wake: 61, arena: [63, 88, -6, 6] },
    ],
  },
];
export const FITAS = [
  'FITA 1 — "Oi, aqui é a Alba! Hoje inventei dois amiguinhos de sonho: uma bolinha de luz e uma de sombra. Lumi e Nox!"',
  'FITA 2 — "A Lua desceu bem pertinho da minha janela hoje. Disse que a minha canção é a coisa mais gostosa do mundo."',
  'FITA 3 — "Ela quer que eu cante só pra ela. Pra sempre. Eu tô com um pouquinho de medo."',
  'FITA 4 — "Se alguém achar esta fita: o sino grande da torre assusta a Lua. Toquem o sino!"',
  'FITA 5 — "Lumi, Nox... se vocês estiverem ouvindo: eu sei que vocês vêm. Tô cantando baixinho pra vocês acharem o caminho."',
  'FITA 6 — "Sabe de uma coisa? Acho que a Lua só tá sozinha. Ninguém nunca cantou pra ela."',
];
// cenas entre capítulos: [quem, texto, filtro] (1 = só em dupla, 2 = só sozinho)
export const SCENES = {
  intro: [
    ['N', 'No Reino de Velária, a princesa Alba cantava toda noite da janela do castelo.'],
    ['N', 'A canção fazia o reino dormir em paz... e deixava a Lua, lá no céu, toda contente.'],
    ['N', 'Mas a Lua começou a querer a canção só para ela. Ficou com fome. Muita fome.'],
    ['N', 'Numa noite, ela desceu do céu, abriu a boca enorme... e levou a princesa embora.'],
    ['N', 'Sem a canção, o reino caiu num sono pesado. E os pesadelos saíram andando pelas ruas.'],
    ['N', 'Só dois bichinhos continuaram acordados: Lumi e Nox, os amiguinhos que a princesa inventou num sonho.', 1],
    ['N', 'Só um bichinho continuou acordado: Lumi, o amiguinho de sonho da princesa. E Nox, a sombra que fala.', 2],
    ['A', 'A Lua levou a Alba!'],
    ['B', 'Então a gente vai buscar. Nem que seja engolindo cada pesadelo do caminho.'],
  ],
  1: [['N', 'A trilha da Lua atravessava o bosque onde o Gigante dorme há cem anos.'], ['B', 'Se até o Gigante tá dormindo, ninguém vai ajudar a gente.'], ['A', 'Então a gente se vira sozinho!']],
  2: [['N', 'Depois do bosque, o Lago das Lágrimas — feito do choro da princesa enquanto a Lua a levava.'], ['A', 'Aguenta firme, Alba. A gente tá chegando.']],
  3: [['N', 'Na beira do lago, a Torre do Sino. Lá em cima mora o sino maior do reino — o único som que a Lua teme.'], ['B', 'Se a gente tocar o sino grande, a Lua vai ter que abrir caminho.'], ['A', 'Então é subir até o topo!']],
  4: [['N', 'O sino tocou, e a Lua tremeu. Mas mandou seus guardas trancarem o Jardim Real.'], ['N', 'Três selos fecham o portão do castelo: fogo, luz e peso.'], ['B', 'Três caminhos. Escolhe por onde começar.']],
  5: [['N', 'No castelo, a Lua deixou seu guarda mais forte: Sir Eclipse, uma armadura gigante que nunca dorme.'], ['A', 'Ele guarda a escada para o céu.'], ['B', 'Então ele vai sair da frente. Por bem ou com estrela na cara.']],
  6: [['N', 'Sir Eclipse caiu com um estrondo, e uma escada de nuvens apareceu na janela.'], ['N', 'Lá no alto, presa numa gaiola de luar, a princesa Alba cantava baixinho.'], ['A', 'É a voz dela! Vamos!']],
  end: [
    ['L', '...minha barriga... tá cheia de estrelas...'],
    ['N', 'A Lua, de barriga cheia, abriu a gaiola de luar e soltou a princesa.'],
    ['P', 'Lumi! Nox! Eu sabia que vocês vinham!'],
    ['A', 'Claro que a gente veio. Você inventou a gente, lembra?'],
    ['B', 'E a gente acordou o reino inteiro no caminho.'],
    ['P', 'Lua... por que você me levou?'],
    ['L', 'Ninguém nunca cantou para mim. Só para os outros.'],
    ['N', 'Então Alba voltou para casa — e, daquela noite em diante, guardou a última canção de cada noite só para a Lua.'],
    ['N', 'E de manhã, pela primeira vez em muito tempo, Velária acordou.'],
  ],
};
