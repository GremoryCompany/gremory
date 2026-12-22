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

// Carros detalhados (modelos do Sketchfab, licença CC BY 4.0). Autores em assets/models/cars/LICENCAS.md
export const DETAILED_CARS = {
  fusca: {paint:'#5fb7c9',name:'Volkswagen Fusca',tag:'Clássico a ar',price:1800,top:0.8,accel:0.84,grip:1.0,nitro:1,shape:'jdm',by:'soujagah',url:'https://sketchfab.com/3d-models/cb6e82e73386448fb3b4e2dd25255a5e'},
  miata: {paint:'#c8202c',name:'Mazda Miata NA',tag:'Roadster leve',price:4200,top:0.86,accel:0.88,grip:1.12,nitro:1.02,shape:'jdm',by:'Lexyc16',url:'https://sketchfab.com/3d-models/d51fcd44b74f4daf8012c41e0400c041'},
  onevia: {paint:'#aeb4bd',name:'Nissan 180SX',tag:'JDM · rei do drift',price:5600,top:0.89,accel:0.9,grip:1.0,nitro:1.08,shape:'jdm',by:'Lexyc16',url:'https://sketchfab.com/3d-models/562b13e0e8ff40ecb39202b57811b5ef'},
  silvia: {paint:'#f1f3f5',name:'Nissan Silvia S14',tag:'JDM · turbo',price:6800,top:0.91,accel:0.92,grip:1.02,nitro:1.1,shape:'jdm',by:'Lexyc16',url:'https://sketchfab.com/3d-models/f2a917a924734a89a020e7f970e55e7c'},
  e30: {paint:'#b3121d',name:'BMW M3 E30',tag:'Alemão de pista',price:8200,top:0.92,accel:0.91,grip:1.1,nitro:1.06,shape:'jdm',by:'Lexyc16',url:'https://sketchfab.com/3d-models/8fa21fe97a6042a2a09e0b09fd546b91'},
  impala: {paint:'#111318',name:'Chevrolet Impala 67',tag:'Muscle · V8',price:9000,top:0.95,accel:0.94,grip:0.86,nitro:1.15,shape:'jdm',by:'Eques_inferno',url:'https://sketchfab.com/3d-models/bce35ef0c10d41fdb3f7d8c4225144d2'},
  rx7: {paint:'#f2b90c',name:'Mazda RX-7 FD',tag:'JDM · rotativo',price:11800,top:0.97,accel:0.95,grip:1.05,nitro:1.16,shape:'jdm',by:'Lexyc16',url:'https://sketchfab.com/3d-models/d35ff630df614771b82e7b2f59035b1e'},
  p930: {paint:'#15171b',name:'Porsche 911 Turbo 930',tag:'Turbo clássico',price:14500,top:0.98,accel:0.98,grip:0.98,nitro:1.14,shape:'jdm',by:'Lexyc16',url:'https://sketchfab.com/3d-models/de1ffd344c41481892511f7fd332c136'},
  r34: {paint:'#0b4fc4',name:'Nissan Skyline GT-R R34',tag:'JDM · tração integral',price:17500,top:1.0,accel:1.0,grip:1.08,nitro:1.2,shape:'jdm',by:'Lexyc16',url:'https://sketchfab.com/3d-models/ff8fb2251dfa4bb9979e7022c5a6666c'},
  testa: {paint:'#d3131b',name:'Ferrari Testarossa',tag:'Supercarro · V12',price:22000,top:1.03,accel:1.0,grip:1.0,nitro:1.18,shape:'jdm',by:'Lexyc16',url:'https://sketchfab.com/3d-models/82b38bec977044be82822ce598abafc6'},
  countach: {paint:'#e9ebee',name:'Lamborghini Countach LPI',tag:'Hipercarro · V12',price:32000,top:1.06,accel:1.05,grip:1.06,nitro:1.25,shape:'jdm',by:'Lexyc16',url:'https://sketchfab.com/3d-models/d76b94884432422b966d1a7f8815afb5'}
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
  supra:  {label:'Turbo · seis cilindros',idle:38,rev:132,gears:6,cutoff:2250,harmonics:[0,1,.16,.42,.09,.20,.10],sub:.32,turbo:true},
  fusca:   {label:'1300 · boxer a ar',idle:33,rev:84,gears:4,cutoff:1300,harmonics:[0,1,.66,.12,.34,.10],sub:.40},
  miata:   {label:'1.6 · quatro cilindros',idle:42,rev:118,gears:5,cutoff:1850,harmonics:[0,1,.32,.20,.10],sub:.20},
  onevia:  {label:'SR20 turbo',idle:40,rev:122,gears:5,cutoff:2000,harmonics:[0,1,.30,.34,.12,.10],sub:.26,turbo:true},
  silvia:  {label:'SR20 turbo',idle:41,rev:126,gears:5,cutoff:2100,harmonics:[0,1,.26,.36,.12,.12],sub:.25,turbo:true},
  e30:     {label:'S14 · quatro cilindros',idle:40,rev:130,gears:5,cutoff:2200,harmonics:[0,1,.42,.22,.20,.08],sub:.24},
  impala:  {label:'V8 big block',idle:23,rev:78,gears:4,cutoff:1050,harmonics:[0,1,.78,.52,.28,.18],sub:.62},
  rx7:     {label:'Rotativo biturbo',idle:48,rev:150,gears:5,cutoff:2600,harmonics:[0,1,.12,.50,.10,.34],sub:.18,turbo:true},
  p930:    {label:'Boxer seis turbo',idle:36,rev:128,gears:4,cutoff:2100,harmonics:[0,1,.20,.46,.12,.24],sub:.34,turbo:true},
  r34:     {label:'RB26 biturbo',idle:38,rev:136,gears:6,cutoff:2350,harmonics:[0,1,.14,.46,.10,.22,.12],sub:.32,turbo:true},
  testa:   {label:'Flat-12',idle:46,rev:148,gears:5,cutoff:2500,harmonics:[0,1,.14,.30,.20,.30,.16],sub:.22},
  countach:{label:'V12 aspirado',idle:50,rev:156,gears:7,cutoff:2700,harmonics:[0,1,.12,.36,.16,.30,.18],sub:.20}
};

export function engineTone(modelId, speedRatio, throttle, boost) {
  const profile=ENGINE_PROFILES[modelId]||ENGINE_PROFILES.kei;
  const speed=Math.max(0,Math.min(1,speedRatio));
  const gear=Math.min(profile.gears-1,Math.floor(speed*profile.gears));
  const rpm=.22+(speed*profile.gears-gear)*.78;
  return {profile,gear,rpm,frequency:profile.idle+rpm*profile.rev+gear*3+(boost?12:0),
    cutoff:450+rpm*profile.cutoff+(throttle?400:0)};
}
