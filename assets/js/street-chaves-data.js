// Street Chaves — dados dos lutadores. Nomes e comandos dos golpes especiais vêm
// do próprio jogo original (Chaves.exe v1.5A); os quadros apontam para as folhas
// de sprites originais (pasta Lutadores), convertidas em assets/games/street-chaves.
//
// Comandos (notação do jogo original): B = baixo, D = frente, E = trás, C = cima,
// Y = segurar trás e depois frente, P = soco, K = chute, ? = qualquer botão,
// PR / KR = apertar soco / chute várias vezes seguidas. "*" = especial máximo (barra cheia).

export const BASE = '/assets/games/street-chaves/';

// Quadros comuns a todos os lutadores (mesma ordem nas 15 folhas originais).
export const F = {
  idle: [0, 1], walk: [2, 3], lp: [3, 4], lk: [5, 6], hp: [7, 8], hk: [9, 10],
  crouch: [11], clp: [12, 13], clk: [14, 15], chp: [16, 17], chk: [18, 19],
  jumpUp: [20], jumpFwd: [21], jp: [22], jtuck: [23], jk: [24],
  hit: [25], hit2: [26], fly: [27], down: [28], getup: [29], block: [30], cblock: [31],
};

// t: proj (projétil), rush (avanço), rise (sobe golpeando), flip (salto golpeando),
// multi (vários golpes no lugar), reflect (barreira que devolve projéteis), warp (teletransporte).
// e: efeitos da pasta Efeitos (animação do projétil / da magia). air: só no ar. low: pega agachado.
export const FIGHTERS = [
  { id: 1, name: 'Chaves', music: 1, stage: 1, win: [32, 39], moves: [
    { n: 'Power Wave', c: 'BDP', t: 'proj', f: [37, 38], e: [33, 34], ground: true },
    { n: 'Burn Knuckle', c: 'BEP', t: 'rush', f: [40, 41] },
    { n: 'Rising Tackle', c: 'BCP', t: 'rise', f: [42, 43] },
    { n: 'Crack Shoot', c: 'BEK', t: 'flip', f: [44, 45, 46, 47, 48] },
    { n: 'Power Geyser', c: 'BEBDP', t: 'proj', super: true, f: [37, 38], e: [58, 59, 60, 61], pillar: true },
  ] },
  { id: 2, name: 'Seu Madruga', music: 2, stage: 2, win: [32, 33], moves: [
    { n: 'Ryuu Geki Ken', c: 'BDP', t: 'proj', f: [34, 35], e: [35, 36] },
    { n: 'RyuuGa', c: 'DBDP', t: 'rise', f: [38, 39] },
    { n: 'Genei Kyaku', c: 'DEDK', t: 'multi', f: [40, 41, 42] },
    { n: 'Hien Ryuu Jin Kyaku', c: 'CBEK', t: 'flip', f: [37, 44] },
    { n: 'Ryuko Ranbu', c: 'BDBEP', t: 'rush', super: true, f: [36, 37, 35, 40, 41, 42], e: [2, 3, 4] },
  ] },
  { id: 3, name: 'Chiquinha', music: 3, stage: 3, win: [32, 33, 34], moves: [
    { n: 'Ko Ou Ken', c: 'BDP', t: 'proj', f: [35, 36], e: [28, 29] },
    { n: 'Kuu Ga', c: 'DBDP', t: 'rush', f: [42, 43, 44] },
    { n: 'Hien Senpuuken', c: 'BEP', t: 'rush', f: [37, 39] },
    { n: 'Hien Senpuukyaku', c: 'BEK', t: 'flip', f: [45, 46, 48, 49] },
    { n: 'Hien Honou Kyaku', c: 'BDBEK', t: 'multi', super: true, f: [47, 45, 46, 48, 49], e: [14, 15, 16] },
  ] },
  { id: 4, name: 'Quico', music: 4, stage: 5, win: [32, 33], moves: [
    { n: 'Hi Sho Ken', c: 'BEP', t: 'proj', f: [36, 37], e: [19, 20] },
    { n: 'Zan Ei Ken', c: 'YDP', t: 'rush', f: [36, 37] },
    { n: 'Ku Ha Dan', c: 'EBDK', t: 'flip', f: [38, 39, 40] },
    { n: 'Sho Ryu Dan', c: 'BDP', t: 'rise', f: [42, 43, 44] },
    { n: 'Cho Reppa Da', c: 'BEBDK', t: 'multi', super: true, f: [36, 37, 34, 37], e: [2, 3, 4] },
  ] },
  { id: 5, name: 'Dona Florinda', music: 5, stage: 3, win: [32, 33, 34], moves: [
    { n: 'Souhakkei', c: 'BDP', t: 'proj', f: [35, 36, 37], e: [41, 42, 43, 44] },
    { n: 'Sen en Shuu', c: 'BEK', t: 'flip', f: [38, 39, 40, 41] },
    { n: 'Spinning Bird Kick', c: 'BCK', t: 'rush', f: [42, 43], air: false, spin: true },
    { n: 'Hyakuretsu Kyaku', c: 'KR', t: 'multi', f: [44, 45, 46] },
    { n: 'Senretsu Kyaku', c: 'BDBDK', t: 'multi', super: true, f: [44, 45, 46], e: [5, 6, 7, 8] },
  ] },
  { id: 6, name: 'Professor Girafales', music: 1, stage: 4, win: [32, 33], moves: [
    { n: 'Tiger Shot', c: 'BDP', t: 'proj', f: [34, 35], e: [48, 49] },
    { n: 'Low Tiger Shot', c: 'BDK', t: 'proj', f: [37, 38], e: [48, 49], ground: true, low: true },
    { n: 'Tiger Blow', c: 'DBDP', t: 'rise', f: [41, 42] },
    { n: 'Tiger Crush', c: 'DBDK', t: 'rise', f: [43] },
    { n: 'Tiger Cannon', c: 'BDBDK', t: 'proj', super: true, f: [36, 35], e: [50, 51], big: true },
  ] },
  { id: 7, name: 'Senhor Barriga', music: 2, stage: 11, win: [37, 32], moves: [
    { n: 'Tekkyu Dai Kaiten', c: 'PR', t: 'multi', f: [34, 35, 36] },
    { n: 'Tekkyu FunsaiGeki', c: 'EDP', t: 'rush', f: [38, 39, 40], slow: true },
    { n: 'Tekkyu Hi En Zan', c: 'BCK', t: 'flip', f: [42, 43] },
    { n: 'Ricchi Futoi', c: 'BCP', t: 'rise', f: [37, 44] },
    { n: 'Tekkyu Dai Bouson', c: 'BDBEP', t: 'rush', super: true, f: [39, 40, 41], e: [85, 86, 87, 88, 89] },
  ] },
  { id: 8, name: 'Bruxa do 71', music: 3, stage: 9, win: [32], moves: [
    { n: 'Chaos Flare', c: 'BDP', t: 'proj', f: [34, 35], e: [67, 69, 70] },
    { n: 'Chaos Flare (AR)', c: 'CBDP', t: 'proj', air: true, f: [35], e: [67, 69, 70] },
    { n: 'Demon Cradle', c: 'DBDP', t: 'rise', f: [41, 42] },
    { n: 'Bat Spin', c: 'BEK', t: 'flip', f: [39, 40] },
    { n: 'Demon Horde', c: 'BDBDK', t: 'proj', super: true, f: [32, 33], e: [68, 71, 72], big: true },
  ] },
  { id: 9, name: 'Paty', music: 4, stage: 10, win: [32, 33], moves: [
    { n: 'Cannon Drill', c: 'BDK', t: 'rush', f: [34, 35], low: true },
    { n: 'Cannon Spike', c: 'DBDK', t: 'rise', f: [44] },
    { n: 'Accel S. Knuckle', c: 'BDP', t: 'rush', f: [43] },
    { n: 'Cannon Strike (AR)', c: 'CBEK', t: 'flip', air: true, f: [36] },
    { n: 'Spin D. Smasher', c: 'BDBDK', t: 'multi', super: true, f: [37, 39, 36, 44], e: [41, 42, 43] },
  ] },
  { id: 10, name: 'Nhonho', music: 5, stage: 11, win: [32, 33], moves: [
    { n: 'Hyakuretsu Harite', c: 'PR', t: 'multi', f: [34, 35, 36] },
    { n: 'Super Zutsuki', c: 'EDP', t: 'rush', f: [39] },
    { n: 'Super Hyakkan Otoshi', c: 'BCK', t: 'flip', f: [41, 40] },
    { n: 'Biggu Hara', c: 'BDK', t: 'rush', f: [37, 38], slow: true },
    { n: 'Onimussou', c: 'EDEDP', t: 'rush', super: true, f: [34, 35, 36, 39], e: [2, 3, 4] },
  ] },
  { id: 11, name: 'Godines', music: 1, stage: 4, win: [32, 33], moves: [
    { n: 'Bad Stone', c: 'BDP', t: 'proj', f: [34, 35], e: [57] },
    { n: 'Criminal Upper', c: 'BEP', t: 'rise', f: [36, 37] },
    { n: 'Raffian Kick', c: 'BDK', t: 'rush', f: [39, 40] },
    { n: 'Bushin Hurricane', c: 'BEK', t: 'multi', f: [40, 41] },
    { n: 'Dead End Irony', c: 'BDBDK', t: 'multi', super: true, f: [35, 36, 39, 40, 41], e: [2, 3, 4] },
  ] },
  { id: 12, name: 'Senhor Furtado', music: 2, stage: 6, win: [34, 35], moves: [
    { n: 'Gadouken', c: 'BDP', t: 'proj', f: [36, 37], e: [30, 31, 32] },
    { n: 'Kouryuken', c: 'DBDP', t: 'rise', f: [38, 39] },
    { n: 'Dankuu Kyaku', c: 'BEK', t: 'flip', f: [42, 43] },
    { n: 'Dankuu Kyaku (AR)', c: 'CBEK', t: 'flip', air: true, f: [42, 43] },
    { n: 'Kouryuu Rekka', c: 'BDBDK', t: 'proj', super: true, f: [32, 33], e: [14, 17, 18], pillar: true },
  ] },
  { id: 13, name: 'Jaiminho', music: 3, stage: 12, win: [32, 33], moves: [
    { n: 'Psycho Shot', c: 'BDP', t: 'proj', f: [35, 36], e: [73, 74, 75] },
    { n: 'Double Knee Press', c: 'BDK', t: 'flip', f: [37, 38, 39] },
    { n: 'Psycho Field', c: 'BEP', t: 'reflect', f: [41, 42], e: [37, 38, 39] },
    { n: 'Jaiminho Warp', c: 'DBD?', t: 'warp', f: [40] },
    { n: 'Psycho Crusher', c: 'EDEDP', t: 'rush', super: true, f: [43, 44], fast: true },
  ] },
  { id: 14, name: 'Dona Neves', music: 4, stage: 7, win: [32, 33, 34], moves: [
    { n: 'Psycho Ball Attack', c: 'BEP', t: 'proj', f: [43, 44], e: [67, 69, 70] },
    { n: 'Psycho Reflector', c: 'BEK', t: 'reflect', f: [46, 47], e: [37, 38, 39] },
    { n: 'Phoenix Arrow (AR)', c: 'BEK', t: 'flip', air: true, f: [39, 40, 41, 42] },
    { n: 'Psycho Sword', c: 'DBDP', t: 'rise', f: [45] },
    { n: 'Shining Crystal Bit', c: 'BEBEP', t: 'proj', super: true, f: [46, 47], e: [71, 72], big: true },
  ] },
  { id: 15, name: 'Glória', music: 5, stage: 8, win: [37, 38], moves: [
    { n: 'KaChoSen', c: 'BDP', t: 'proj', f: [32, 33, 34], e: [81, 82, 83, 84] },
    { n: 'RyuEnBu', c: 'BEP', t: 'rush', f: [35, 36] },
    { n: 'Hisho RyuEnJin', c: 'DBDK', t: 'rise', f: [43, 44, 45, 46] },
    { n: 'Hissatsu Shinobibachi', c: 'BDK', t: 'rush', f: [47, 48], low: true },
    { n: 'Cho Hissatsu Shinobibachi', c: 'BEBDK', t: 'rush', super: true, f: [49], e: [92, 93, 94, 95, 96], fast: true },
  ] },
];

// Animações de fundo (pasta Animacoes) por cenário: [quadros, x, chão].
export const STAGE_ANIMS = {
  1: [[['Anim-10', 'Anim-11'], 470, 262], [['Anim-13', 'Anim-14', 'Anim-15'], 70, 268]],
  2: [[['Anim-35', 'Anim-36'], 520, 262]],
  3: [[['Anim-53', 'Anim-54', 'Anim-55'], 540, 262]],
  4: [[['Anim-33', 'Anim-34'], 520, 236]],
  5: [[['Anim-05', 'Anim-06'], 60, 262], [['Anim-71', 'Anim-72', 'Anim-73'], 500, 268]],
  6: [[['Anim-51', 'Anim-52'], 470, 262]],
  7: [[['Anim-28', 'Anim-29'], 530, 262]],
  8: [[['Anim-62', 'Anim-63'], 520, 266]],
  9: [[['Anim-49', 'Anim-50'], 60, 262], [['Anim-74', 'Anim-75'], 540, 262]],
  10: [[['Anim-01', 'Anim-02', 'Anim-03', 'Anim-04'], 520, 262]],
  11: [[['Anim-64'], 520, 262]],
  12: [[['Anim-41', 'Anim-42', 'Anim-43', 'Anim-44'], 470, 262], [['Anim-39', 'Anim-40'], 80, 262]],
};

// Sons originais (pasta Sons). A ordem exata do jogo original não está documentada;
// esta é a escolha por duração/timbre dos arquivos.
export const SFX = {
  swing: ['som-06', 'som-07', 'som-48'],
  hitLight: ['som-31', 'som-08', 'som-33'],
  hitStrong: ['som-11', 'som-13', 'som-56', 'som-30'],
  block: ['som-50', 'som-46'],
  fall: ['som-19'],
  special: ['som-15', 'som-21', 'som-24'],
  super: ['som-29', 'som-47'],
  projectile: ['som-09', 'som-10'],
  select: ['som-52'],
  confirm: ['som-53'],
  ko: ['som-61'],
};
