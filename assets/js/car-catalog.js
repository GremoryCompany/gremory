// Catálogo adicional. IDs antigos continuam válidos nas garagens e salas salvas.
// Proporções visuais aproximadas; desempenho e preços são balanceamento do jogo.
export const STREET_CARS = {
  celta: {paint:'#ca253a',name:'Chevrolet Celta',tag:'Compacto brasileiro',price:1200,top:.79,accel:.85,grip:1.01,nitro:1,shape:'hatch'},
  gol: {paint:'#b8bac1',name:'Volkswagen Gol G2',tag:'Hatch · AP',price:2100,top:.83,accel:.88,grip:1,nitro:1,shape:'hatch'},
  uno: {paint:'#e8e5db',name:'Fiat Uno Mille',tag:'Hatch clássico',price:1600,top:.78,accel:.86,grip:1.04,nitro:1,shape:'hatch'},
  monza: {paint:'#30546c',name:'Chevrolet Monza',tag:'Sedã clássico',price:3800,top:.86,accel:.85,grip:.95,nitro:1.05,shape:'sedan'},
  marea: {paint:'#77828c',name:'Fiat Marea Turbo',tag:'Sedã · cinco cilindros',price:7200,top:.93,accel:.94,grip:.98,nitro:1.12,shape:'sedan'},
  supra: {paint:'#e5a52d',name:'Toyota Supra A80',tag:'JDM · seis cilindros',price:12500,top:.98,accel:.97,grip:1.02,nitro:1.18,shape:'jdm'}
};

export const STREET_SPECS = {
  celta:{L:3.79,W:1.63,R:.28,wb:2.44,ride:.16,hood:.86,cowl:.76,rf:.30,rr:-1.30,roof:1.40,deck:-1.70,trunk:1.02,nose:.74,cab:.86,light:'vertical',exh:[[-.45,1]],hatch:true,doors:2,face:'celta',badge:'CELTA'},
  gol:{L:3.82,W:1.65,R:.29,wb:2.47,ride:.16,hood:.84,cowl:.75,rf:.24,rr:-1.22,roof:1.39,deck:-1.72,trunk:.95,nose:.72,cab:.87,light:'bar',exh:[[-.48,1]],hatch:true,doors:2,face:'gol',badge:'GOL'},
  uno:{L:3.64,W:1.55,R:.27,wb:2.36,ride:.18,hood:.85,cowl:.70,rf:.42,rr:-1.22,roof:1.47,deck:-1.65,trunk:1.02,nose:.78,cab:.91,light:'vertical',exh:[[-.40,.9]],hatch:true,doors:2,face:'uno',badge:'MILLE',bevel:.035},
  monza:{L:4.49,W:1.67,R:.30,wb:2.57,ride:.17,hood:.86,cowl:.72,rf:.16,rr:-.93,roof:1.36,deck:-1.50,trunk:.94,nose:.77,cab:.87,light:'bar',exh:[[-.48,1.1]],doors:4,face:'monza',badge:'MONZA',bevel:.035},
  marea:{L:4.39,W:1.74,R:.31,wb:2.54,ride:.14,hood:.85,cowl:.80,rf:.18,rr:-.95,roof:1.41,deck:-1.54,trunk:1.02,nose:.72,cab:.84,light:'bar',exh:[[-.51,1.25]],doors:4,face:'marea',badge:'MAREA TURBO'},
  supra:{L:4.52,W:1.81,R:.32,wb:2.55,ride:.12,hood:.78,cowl:.55,rf:-.04,rr:-.95,roof:1.27,deck:-1.72,trunk:.94,nose:.60,cab:.81,light:'quad',exh:[[-.57,1.7]],doors:2,face:'supra',badge:'SUPRA',factoryWing:true}
};

// Perfis sintetizados: timbre, pulsação e faixa de rotação próprios, sem gravações externas.
export const ENGINE_PROFILES = {
  kei:    {label:'Compacto',idle:39,rev:100,gears:5,cutoff:1600,harmonics:[0,1,.28,.12,.08],sub:.22},
  sedan:  {label:'Sedã',idle:34,rev:88,gears:5,cutoff:1250,harmonics:[0,1,.46,.18,.11],sub:.36},
  kitsune:{label:'JDM turbo',idle:43,rev:125,gears:6,cutoff:2050,harmonics:[0,1,.24,.36,.12,.10],sub:.23,turbo:true},
  bravo:  {label:'V8',idle:26,rev:82,gears:5,cutoff:1150,harmonics:[0,1,.72,.48,.24,.16],sub:.55},
  dragao: {label:'Superesportivo',idle:51,rev:145,gears:7,cutoff:2400,harmonics:[0,1,.16,.38,.14,.22],sub:.18},
  celta:  {label:'1.0 · quatro cilindros',idle:42,rev:108,gears:5,cutoff:1750,harmonics:[0,1,.30,.16,.09,.05],sub:.17},
  gol:    {label:'AP · quatro cilindros',idle:35,rev:102,gears:5,cutoff:1550,harmonics:[0,1,.58,.25,.22,.09],sub:.36},
  uno:    {label:'Mille · quatro cilindros',idle:46,rev:94,gears:5,cutoff:1450,harmonics:[0,1,.22,.48,.15,.20],sub:.19},
  monza:  {label:'2.0 · quatro cilindros',idle:30,rev:88,gears:5,cutoff:1200,harmonics:[0,1,.62,.22,.16,.08],sub:.45},
  marea:  {label:'Turbo · cinco cilindros',idle:39,rev:120,gears:5,cutoff:1950,harmonics:[0,1,.35,.18,.52,.23,.14],sub:.29,turbo:true},
  supra:  {label:'Turbo · seis cilindros',idle:38,rev:132,gears:6,cutoff:2250,harmonics:[0,1,.16,.42,.09,.20,.10],sub:.32,turbo:true}
};

export function engineTone(modelId, speedRatio, throttle, boost) {
  const profile=ENGINE_PROFILES[modelId]||ENGINE_PROFILES.kei;
  const speed=Math.max(0,Math.min(1,speedRatio));
  const gear=Math.min(profile.gears-1,Math.floor(speed*profile.gears));
  const rpm=.22+(speed*profile.gears-gear)*.78;
  return {profile,gear,rpm,frequency:profile.idle+rpm*profile.rev+gear*3+(boost?12:0),
    cutoff:450+rpm*profile.cutoff+(throttle?400:0)};
}
