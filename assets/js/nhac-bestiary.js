// Lumi & Nox — poderes e criaturas (só dados).
// Os pesadelos que fugiram dos sonhos do reino quando a princesa parou de cantar.
export const POWERS = {
  fogo: { n: 'Fogo', c: '#ff7a2a', tip: 'Segure: sopro de fogo. Queima teias, derrete gelo, acende tochas.' },
  gelo: { n: 'Gelo', c: '#8fe3ff', tip: 'Segure: sopro gelado. Congela a água e apaga muralhas de fogo.' },
  pedra: { n: 'Pedra', c: '#a7a3b8', tip: 'Vira pedra: ninguém te machuca. Caia de cima para quebrar chão rachado.' },
  espada: { n: 'Espada', c: '#7ad1ff', tip: 'Golpe de espada: corta espinhos e cordas.' },
  vento: { n: 'Vento', c: '#bfe8ff', tip: 'Aperte: rajada de vento que espanta névoa e gira cata-ventos de longe. Segure no ar para planar.' },
  terra: { n: 'Terra', c: '#c08a4a', tip: 'Aperte: entra no chão e passa por baixo de raízes. Aperte de novo para sair.' },
  faisca: { n: 'Faísca', c: '#ffe14a', tip: 'Descarga elétrica em volta. Carrega os cristais.' },
  martelo: { n: 'Martelo de Sino', c: '#d8a84a', tip: 'Martelada pesada: toca sinos, quebra tábuas e amassa inimigos. No ar, desce batendo.' },
  vela: { n: 'Vela', c: '#ffd88a', tip: 'Segure: acende uma luz em volta. Revela pontes de sonho escondidas e espanta pesadelos.' },
  espelho: { n: 'Espelho', c: '#d8f0ff', tip: 'Aperte: levanta um espelho. Devolve tiros e raios de luz para quem atirou.' },
};

// hp: vida · pw: poder que dá ao ser engolida · sp: velocidade · r/h: tamanho
// tough: só dá para sugar depois de atordoar (bata antes) · split: se divide ao morrer
// see: alcance da visão · desc: descrição curta
export const ENEMY = {
  sombra: {
    n: 'Pesadelinho', hp: 1, pw: null, sp: 1.6, r: .45, h: .8,
    desc: 'O medo que sobra quando alguém dorme e não acorda. Anda em bando e foge da luz.',
  },
  brasa: {
    n: 'Velinha', hp: 1, pw: 'fogo', sp: 1.1, r: .42, h: .9, see: 8,
    desc: 'Dona Cândida acendia os postes da vila toda noite. Ainda acende — mas agora acende tudo.',
  },
  geada: {
    n: 'Floquinho', hp: 1, pw: 'gelo', sp: 1, r: .42, h: .8, see: 8,
    desc: 'Crianças que brincavam no lago congelado. Ainda brincam. Só esqueceram que o frio machuca.',
  },
  rocha: {
    n: 'Pedregulho', hp: 2, pw: 'pedra', sp: .8, r: .55, h: 1,
    desc: 'O pedreiro que construiu a muralha do bosque. Rola sem parar, como se ainda carregasse pedras.',
  },
  cavaleiro: {
    n: 'Armadura Oca', hp: 2, pw: 'espada', sp: 1.9, r: .45, h: 1.3, see: 9,
    desc: 'A guarda do rei. Ficaram de vigia tanto tempo que só sobrou a armadura, ainda de pé.',
  },
  broto: {
    n: 'Ventinho', hp: 1, pw: 'vento', sp: 1, r: .42, h: .7, fly: true,
    desc: 'Assobios que as pessoas faziam para chamar o sono. Agora sopram sozinhos pelo bosque.',
  },
  toupeira: {
    n: 'Cavuco', hp: 1, pw: 'terra', sp: 1.4, r: .45, h: .8, see: 7,
    desc: 'O coveiro do reino. Cavou tantos túmulos depois que o sono parou que nunca mais saiu do chão.',
  },
  faisca: {
    n: 'Fagulha', hp: 1, pw: 'faisca', sp: 1.2, r: .4, h: .8, fly: true,
    desc: 'Os pensamentos de quem tenta não dormir: rápidos, elétricos, sem descanso.',
  },
  morcego: {
    n: 'Morcego-Sono', hp: 1, pw: null, sp: 2.2, r: .4, h: .6, fly: true, see: 8,
    desc: 'Bocejos que ninguém deixou terminar. Voam em círculos e mergulham em quem passa.',
  },
  lobo: {
    n: 'Lobo de Cera', hp: 2, pw: null, sp: 2.4, r: .5, h: .8, see: 9,
    desc: 'Os cães de caça do rei, derretidos pela luz das velas que nunca se apagam. Cercam a presa antes de pular.',
  },
  sineiro: {
    n: 'Sineiro Oco', hp: 3, pw: 'martelo', sp: .8, r: .6, h: 1.4, tough: true, see: 7,
    desc: 'Os aprendizes do Mestre Badalo. Batem nos sinos para ninguém dormir. Atordoe antes de sugar.',
  },
  pavio: {
    n: 'Pavio', hp: 1, pw: 'vela', sp: 1.2, r: .4, h: .7, fly: true, see: 8,
    desc: 'As velas do quarto da princesa. Ainda velam por ela, pingando cera em quem chega perto.',
  },
  reflexo: {
    n: 'Reflexo', hp: 2, pw: 'espelho', sp: 1.2, r: .45, h: 1.1, see: 9,
    desc: 'Damas da corte que passaram a vida se olhando no espelho. Devolvem tudo o que você joga de frente.',
  },
  gosma: {
    n: 'Gosma Oca', hp: 2, pw: null, sp: 1.4, r: .55, h: .7, split: 'gosminha', see: 7,
    desc: 'Sonhos que a Lua mastigou e cuspiu. Quando apanham, se dividem.',
  },
  gosminha: { n: 'Gosminha', hp: 1, pw: null, sp: 2, r: .32, h: .45, see: 7, desc: 'Pedaço de gosma. Pequeno, rápido e insistente.' },
  gatuno: {
    n: 'Gatuno', hp: 1, pw: null, sp: 2.6, r: .4, h: .8, see: 10,
    desc: 'Ladrão de sonhos alheios. Rouba o seu poder e foge. Engula ele para pegar de volta.',
  },
  arqueiro: {
    n: 'Arqueiro Oco', hp: 1, pw: null, sp: 1.3, r: .42, h: 1.2, see: 11,
    desc: 'Vigias das muralhas. Miram com calma — a linha vermelha mostra onde a flecha vai.',
  },
};
