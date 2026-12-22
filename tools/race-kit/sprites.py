# Texturas do cenário: ramos, folha de palmeira, capim, fachadas, letreiros, torcida.
from PIL import Image,ImageDraw,ImageFilter,ImageFont,ImageChops,ImageEnhance
import random,math,glob
PH='G:/gremory-trabalho/ph/';R=random.Random(7)
def F(s,b=True):
    return ImageFont.truetype('C:/Windows/Fonts/'+('arialbd.ttf' if b else 'arial.ttf'),s)
def save(im,n):im.save(f'tex/{n}.png');print(n,im.size)
def bleed(im):  # estica a cor para fora do recorte (sem borda preta nos mipmaps)
    a=im.split()[3];o=im.convert('RGBa');acc=Image.new('RGBA',im.size,(0,0,0,0));k=im
    for r in (2,5,12,30,80):
        b=im.convert('RGBa').filter(ImageFilter.GaussianBlur(r)).convert('RGBA');m=b.split()[3].point(lambda v:255 if v>2 else 0);b.putalpha(m);acc=Image.alpha_composite(b,acc)
    base=Image.alpha_composite(Image.new('RGBA',im.size,tuple(im.convert('RGBa').resize((1,1),Image.BOX).convert('RGBA').getpixel((0,0))[:3])+(255,)),acc);base=Image.alpha_composite(base,im);base.putalpha(a);return base
# ── ramo de pinheiro: base embaixo, ponta em cima
d=Image.open(PH+'m/fir_tree_01/textures/fir_tree_01_twig_diff_1k.jpg').convert('RGB');al=Image.open(PH+'t/fir_tree_01_twig_alpha.png').convert('L').resize(d.size);d.putalpha(al)
tw=[d.crop(b) for b in [(200,40,440,330),(650,30,1010,400),(310,390,670,810),(640,450,1000,860)]]
def twig(k,s,ang):
    t=tw[k];w=int(s*t.width/t.height);t=t.resize((max(2,w),int(s)),Image.LANCZOS);c=Image.new('RGBA',(int(s*2.2),)*2,(0,0,0,0));c.paste(t,(c.width//2-t.width//2,c.height//2-t.height));t=c.rotate(ang,Image.BICUBIC)
    e=ImageEnhance.Brightness(t.convert('RGB')).enhance(R.uniform(.75,1.12));e.putalpha(t.split()[3]);return e
B=Image.new('RGBA',(1024,1024),(0,0,0,0));dr=ImageDraw.Draw(B)
for i in range(60):
    y=1010-i*15;w=9*(1-i/62)+1;x=512+math.sin(i*.12)*10;dr.ellipse((x-w,y-10,x+w,y+10),fill=(70,54,36,255))
for i in range(34):
    f=i/33;y=985-f*820;x=512+math.sin((1010-y)/15*.12)*10;s=360*(1-f*.5)*(.55+.45*min(1,f*4+.25))
    for sd in (-1,1):
        t=twig(R.choice([0,2,3,1]),s*R.uniform(.85,1.1),-sd*(74-f*34+R.uniform(-8,8)));B.alpha_composite(t,(int(max(0,min(1024-t.width,x-t.width/2))),int(max(0,min(1024-t.height,y-t.height/2)))))
t=twig(2,300,0);B.alpha_composite(t,(512-t.width//2,max(0,210-t.height//2)))
save(bleed(B.resize((512,512),Image.LANCZOS)),'ramo')
# ── folha de palmeira 256x1024
S=2;P=Image.new('RGBA',(256*S,1024*S),(0,0,0,0));dr=ImageDraw.Draw(P);W,H=P.size
for i in range(150):
    f=i/149;y=H*.97-f*H*.9;L=W*.49*(math.sin(math.pi*min(1,.12+f*.86))**.6)*R.uniform(.86,1)
    for sd in (-1,1):
        a=math.radians(28+f*38+R.uniform(-5,5));ex=W/2+sd*L*math.cos(a*.75);ey=y-L*math.sin(a)*1.15;g=R.uniform(.75,1.15);c=(int(74*g+f*20),int(108*g+f*8),int(38*g),255);mx=(W/2+ex)/2;my=(y+ey)/2-8
        dr.polygon([(W/2,y-7),(mx,my-7),(ex,ey),(mx,my+8),(W/2,y+7)],fill=c);dr.line([(W/2,y),(mx,my),(ex,ey)],fill=(150,160,80,255) if R.random()<.3 else (52,80,30,255),width=2)
dr.line([(W/2,H),(W/2,H*.05)],fill=(150,140,70,255),width=9)
save(bleed(P.resize((256,1024),Image.LANCZOS)),'palma')
# ── arbusto (folhas reais) e capim, no mesmo atlas 1024x512
A=Image.new('RGBA',(1024,512),(0,0,0,0));sd=Image.open(glob.glob(PH+'m/shrub_04/textures/*diff*')[0]).convert('RGB');sa=Image.open(PH+'t/shrub_04_Alpha.png').convert('L').resize(sd.size);sd.putalpha(sa)
lv=[sd.crop(b).crop(sd.crop(b).getbbox()) for b in [(180,90,260,340),(540,60,620,360),(620,360,730,640),(250,640,370,960),(390,680,520,960),(560,660,680,920)]]
for i in range(520):
    a=R.uniform(0,math.pi);r=R.random()**.55;x=256+math.cos(a)*r*225;y=500-math.sin(a)*r*430;l=R.choice(lv);s=R.uniform(44,82);l=l.resize((max(3,int(s*l.width/l.height)),int(s)),Image.LANCZOS).rotate(math.degrees(a)-90+R.uniform(-50,50),Image.BICUBIC,expand=True)
    e=ImageEnhance.Brightness(l.convert('RGB')).enhance(.45+.75*i/520);e=Image.merge('RGB',[e.split()[0].point(lambda v:int(v*.72)),e.split()[1],e.split()[2].point(lambda v:int(v*.62))]);e.putalpha(l.split()[3])
    if y+e.height/2<=512:A.alpha_composite(e,(int(max(0,min(511-e.width,x-e.width/2))),int(max(0,y-e.height/2))))
G=Image.new('RGBA',(1024,1024),(0,0,0,0));dr=ImageDraw.Draw(G)
for i in range(300):
    x=R.gauss(512,210);h=R.uniform(300,960)*(1-abs(x-512)/700);b=R.uniform(-1,1)*220+(x-512)*.35;g=R.uniform(.55,1.2);c=(int(92*g),int(112*g),int(44*g),255) if R.random()<.8 else (int(150*g),int(135*g),int(74*g),255);w=R.uniform(6,12);pts=[(x+b*t*t,1023-h*t) for t in [k/9 for k in range(10)]]
    dr.polygon([(p[0]-w*(1-k/9),p[1]) for k,p in enumerate(pts)]+[(p[0]+w*(1-k/9),p[1]) for k,p in reversed(list(enumerate(pts)))],fill=c)
A.alpha_composite(G.resize((512,512),Image.LANCZOS),(512,0));save(bleed(A),'mato')
# ── fachadas 2048 (8x8 ladrilhos de 256): cor + luz
T=256;C=Image.new('RGB',(2048,2048),(60,60,66));E=Image.new('RGB',(2048,2048));
def ph(n,s=T,tint=(1,1,1),b=1):
    i=Image.open(PH+f't/{n}_Diffuse.jpg').convert('RGB').resize((512,512),Image.LANCZOS);x,y=R.randrange(512-T),R.randrange(512-T);i=i.crop((x,y,x+T,y+T));return Image.merge('RGB',[c.point(lambda v,k=k:min(255,int(v*tint[k]*b))) for k,c in enumerate(i.split())])
def brick(col):
    i=Image.new('RGB',(T,T),(92,84,78));q=ImageDraw.Draw(i)
    for r in range(32):
        for c in range(-1,9):
            g=R.uniform(.72,1.12);x=c*32+(r%2)*16;q.rectangle((x+1,r*8+1,x+30,r*8+6),fill=tuple(int(v*g) for v in col))
    return ImageChops.multiply(i,ph('concrete_wall_007',b=1.9).point(lambda v:min(255,v+60)))
WARM=[(255,205,130),(255,224,170),(255,180,95),(214,232,255),(180,210,255)]
def win(tile,box,lit,cols=2,frame=(40,40,46),bal=False):
    q=ImageDraw.Draw(tile);e=Image.new('RGB',(T,T));qe=ImageDraw.Draw(e);x0,y0,x1,y1=box
    q.rectangle((x0-9,y0-9,x1+9,y1+9),fill=tuple(min(255,c+60) for c in frame));q.rectangle((x0-9,y1+5,x1+9,y1+14),fill=(150,146,140));q.rectangle((x0-9,y1+14,x1+9,y1+19),fill=(40,38,40))
    w=Image.new('RGB',(x1-x0,y1-y0));qw=ImageDraw.Draw(w);h=y1-y0
    if lit:
        c=R.choice(WARM)
        for y in range(h):
            k=.95-.5*y/h;qw.line((0,y,x1-x0,y),fill=tuple(int(v*k) for v in c))
        for _ in range(3):  # móveis, gente, luminária
            a=R.randrange(0,x1-x0);b=R.randrange(14,46);qw.rectangle((a,h-R.randrange(20,h//2+4),a+b,h),fill=tuple(int(v*.22) for v in c))
        a=R.randrange(10,max(11,x1-x0-20));qw.ellipse((a,8,a+20,22),fill=(255,250,235))
    else:
        for y in range(h):k=y/h;qw.line((0,y,x1-x0,y),fill=(int(52-24*k),int(62-28*k),int(84-36*k)))
        for _ in range(2):a=R.randrange(-40,x1-x0);qw.polygon([(a,h),(a+40,0),(a+62,0),(a+22,h)],fill=(74,86,110))
    if R.random()<.6:  # cortina
        s=R.uniform(.15,.4);cc=R.choice([(196,186,170),(150,92,84),(110,124,140)]);k=.95 if lit else .4
        for sd in (0,1):
            a=0 if sd==0 else int((x1-x0)*(1-s));b=int((x1-x0)*s) if sd==0 else x1-x0
            for x in range(a,b):g=k*(.72+.28*math.sin(x*.7));qw.line((x,0,x,h),fill=tuple(int(v*g) for v in cc))
    tile.paste(w,(x0,y0))
    if lit:e.paste(w,(x0,y0))
    for c in range(1,cols):
        x=x0+(x1-x0)*c//cols
        for z,f in ((q,frame),(qe,(0,0,0))):z.rectangle((x-3,y0,x+3,y1),fill=f)
    for z,f in ((q,frame),(qe,(0,0,0))):z.rectangle((x0,y0+h*28//100-2,x1,y0+h*28//100+2),fill=f)
    return tile,e
def put(c,r,t,e=None):
    C.paste(t,(c*T,r*T))
    if e:E.paste(e,(c*T,r*T))
LIT=[1,1,0,1,0,1,0,0]
for k in range(8):
    put(k,0,*win(brick((150,74,56)),(72,58,184,206),LIT[k],2,(52,46,44)))
    put(k,1,*win(ph('concrete_wall_007',b=1.05),(22,66,234,200),LIT[k],3,(30,32,38)))
    t=Image.new('RGB',(T,T),(24,30,42));put(k,2,*win(t,(6,8,250,246),LIT[(k*3)%8],2,(66,74,88)))
    put(k,3,*win(ph('beige_wall_001',b=1.25),(40,40,216,250),LIT[(k*5+1)%8],3,(190,190,186)))
put(0,4,brick((150,74,56)));put(1,4,ph('concrete_wall_007'));put(2,4,Image.new('RGB',(T,T),(34,40,52)));put(3,4,ph('beige_wall_001',b=1.25))
put(4,4,ph('clean_asphalt',b=.7));
def corr(c,step=16):
    t=Image.new('RGB',(T,T));q=ImageDraw.Draw(t)
    for x in range(T):g=.72+.28*math.sin(x/step*2*math.pi);q.line((x,0,x,T),fill=tuple(int(v*g) for v in c))
    return ImageChops.multiply(t,ph('concrete_wall_007',b=2).point(lambda v:min(255,v+70)))
put(5,4,corr((150,152,158)));put(6,4,corr((158,92,60)))
t=Image.new('RGB',(T,T),(186,188,186));q=ImageDraw.Draw(t);q.rectangle((8,8,248,248),outline=(120,122,122),width=5);q.ellipse((30,40,190,216),fill=(48,50,54));[q.line((110,128,110+80*math.cos(a*.52),128+86*math.sin(a*.52)),fill=(120,122,126),width=4) for a in range(12)];[q.line((202,50+i*18,238,50+i*18),fill=(90,92,92),width=5) for i in range(9)];put(7,4,t)
# vitrines 512x512 (linhas 5-6)
def shop(k,name,col,tone,kind):
    t=ph('concrete_wall_007',b=.55).resize((512,512));e=Image.new('RGB',(512,512));q=ImageDraw.Draw(t);qe=ImageDraw.Draw(e)
    q.rectangle((14,20,498,118),fill=tuple(int(v*.28) for v in col));f=F(66)
    while f.getlength(name)>450:f=F(f.size-3)
    g=Image.new('RGB',(512,512));ImageDraw.Draw(g).text((256,69),name,font=f,fill=col,anchor='mm');gl=g.filter(ImageFilter.GaussianBlur(9));g=ImageChops.lighter(g,gl.point(lambda v:min(255,int(v*1.4))));ImageDraw.Draw(g).text((256,69),name,font=f,fill=tuple((v+510)//3 for v in col),anchor='mm');t.paste(ImageChops.lighter(t,g));e=ImageChops.lighter(e,g);q=ImageDraw.Draw(t);qe=ImageDraw.Draw(e)
    v=Image.new('RGB',(484,370));qv=ImageDraw.Draw(v)
    for y in range(370):k2=1-.55*y/370;qv.line((0,y,484,y),fill=tuple(int(c*k2) for c in tone))
    for i in range(6):qv.rectangle((20+i*78,10,70+i*78,17),fill=(255,255,245))
    if kind=='prat':
        for r in range(4):
            y=100+r*66;qv.rectangle((0,y,484,y+6),fill=(70,60,56));x=6
            while x<470:w=R.randrange(9,24);h=R.randrange(24,52);qv.rectangle((x,y-h,x+w,y),fill=tuple(R.randrange(60,240) for _ in range(3)));x+=w+3
    elif kind=='flip':
        for i in range(6):
            x=10+i*80;cc=R.choice([(255,60,130),(60,200,255),(170,90,255),(255,190,60)]);qv.rectangle((x,110,x+62,360),fill=(24,20,34));qv.rectangle((x+7,140,x+55,196),fill=cc);qv.rectangle((x,112,x+62,132),fill=tuple(min(255,c+40) for c in cc));qv.polygon([(x,214),(x+62,214),(x+62,240),(x,250)],fill=(70,64,90))
    else:
        qv.rectangle((0,250,484,268),fill=(60,40,30))
        for i in range(5):x=30+i*94;qv.ellipse((x,150,x+42,192),fill=(40,28,26));qv.rounded_rectangle((x-12,190,x+54,262),16,fill=R.choice([(120,40,50),(40,60,100),(60,70,60),(150,110,60)]))
        for i in range(4):x=60+i*120;qv.line((x,17,x,70),fill=(30,20,20),width=3);qv.pieslice((x-26,56,x+26,108),180,360,fill=(255,230,170))
    t.paste(v,(14,134));e.paste(v,(14,134));q=ImageDraw.Draw(t);qe=ImageDraw.Draw(e)
    for x in (14,170,330,490):
        for z,f2 in ((q,(28,28,32)),(qe,(0,0,0))):z.rectangle((x-6,130,x+6,506),fill=f2)
    C.paste(t,(k*512,5*T));E.paste(e.point(lambda v:int(v*.85)),(k*512,5*T))
shop(0,'MERCADO 24H',(90,255,170),(235,245,235),'prat');shop(1,'GREMORY BAR',(255,70,110),(255,190,120),'bar');shop(2,'FLIPERAMA',(70,210,255),(70,50,110),'flip');shop(3,'CAFÉ CHARLOTTE',(255,200,110),(255,214,160),'bar')
# linha 7: portas de aço, porta, janela alta, toldo, telhado de palha, madeira
def shutter(c):
    t=Image.new('RGB',(T,T));q=ImageDraw.Draw(t)
    for y in range(T):g=.62+.38*((y%14)/14);q.line((0,y,T,y),fill=tuple(int(v*g) for v in c))
    return ImageChops.multiply(t,ph('concrete_wall_007',b=2).point(lambda v:min(255,v+60)))
put(0,7,shutter((128,132,138)));t=shutter((88,100,120));q=ImageDraw.Draw(t);q.text((128,150),'GRMY',font=F(84),fill=(255,80,140),anchor='mm',stroke_width=6,stroke_fill=(20,20,30));put(1,7,t)
t=ph('concrete_wall_007',b=.8);q=ImageDraw.Draw(t);q.rectangle((70,40,186,256),fill=(52,40,36));q.rectangle((84,56,172,130),fill=(120,100,70));q.ellipse((166,160,178,172),fill=(210,190,120));e=Image.new('RGB',(T,T));ImageDraw.Draw(e).rectangle((84,56,172,130),fill=(230,170,90));put(2,7,t,e)
t=Image.new('RGB',(T,T));q=ImageDraw.Draw(t);[q.rectangle((x*32,0,x*32+31,T),fill=(196,44,60) if x%2 else (236,232,224)) for x in range(8)];put(3,7,t)
t=Image.new('RGB',(T,T),(120,92,52));q=ImageDraw.Draw(t)
for _ in range(2600):x=R.randrange(T);y=R.randrange(T);g=R.uniform(.55,1.35);q.line((x,y,x+R.randrange(-7,8),y+R.randrange(20,54)),fill=(min(255,int(150*g)),int(114*g),int(62*g)),width=2)
put(4,7,t)
t=Image.new('RGB',(T,T));q=ImageDraw.Draw(t)
for i in range(8):
    g=R.uniform(.8,1.15)
    for y in range(32):q.line((0,i*32+y,T,i*32+y),fill=tuple(int(v*g*(.55 if y<2 else R.uniform(.93,1.05))) for v in (138,96,62)))
put(5,7,t);put(6,7,ph('concrete_wall_007',b=1.3));put(7,7,Image.new('RGB',(T,T),(236,236,232)))
save(C,'cidade');save(E.resize((1024,1024),Image.LANCZOS),'cidade_luz')
# ── letreiros neon 1024x1024 (fundo preto = metal escuro)
N=Image.new('RGB',(1024,1024),(10,9,14));
def neon(box,txt,col,vert=False,border=True):
    x0,y0,x1,y1=box;g=Image.new('RGB',N.size);q=ImageDraw.Draw(g)
    if border:q.rounded_rectangle((x0+8,y0+8,x1-8,y1-8),14,outline=col,width=5)
    if vert:
        n=len(txt);st=(y1-y0-30)/n;f=F(int(min(st*.95,(x1-x0)*.66)))
        for i,c in enumerate(txt):q.text(((x0+x1)/2,y0+15+st*(i+.5)),c,font=f,fill=col,anchor='mm')
    else:
        f=F(200)
        while f.getlength(txt)>(x1-x0)*.86 or f.size>(y1-y0)*.7:f=F(f.size-3)
        q.text(((x0+x1)/2,(y0+y1)/2),txt,font=f,fill=col,anchor='mm')
    b=g.filter(ImageFilter.GaussianBlur(10)).point(lambda v:min(255,int(v*1.2)));core=g.filter(ImageFilter.MinFilter(3)).point(lambda v:v//1);z=ImageChops.lighter(b,ImageChops.add(g,g.filter(ImageFilter.MinFilter(5)).convert('L').point(lambda v:90 if v>60 else 0).convert('RGB')));N.paste(ImageChops.lighter(N.crop(box),z.crop(box)),box[:2])
neon((0,0,512,160),'GREMORY',(255,50,110));neon((0,160,512,320),'HOTEL LUA',(90,200,255));neon((0,320,512,480),'KARAOKÊ',(200,100,255));neon((0,480,512,640),'PASTEL & CALDO',(255,190,70))
for i,(s,c) in enumerate([('HOTEL',(255,60,90)),('BAR',(60,220,255)),('CINE',(255,200,70)),('RAMEN',(255,110,60))]):neon((512+i*128,0,640+i*128,512),s,c,True)
q=ImageDraw.Draw(N)
def led(box,a,b,t1,t2):
    x0,y0,x1,y1=box
    for y in range(y0,y1):k=(y-y0)/(y1-y0);q.line((x0,y,x1,y),fill=tuple(int(a[i]*(1-k)+b[i]*k) for i in range(3)))
    f=F(120)
    while f.getlength(t1)>(x1-x0)*.88 or f.size>(y1-y0)*.55:f=F(f.size-3)
    q.text(((x0+x1)/2,y0+(y1-y0)*.42),t1,font=f,fill=(255,255,255),anchor='mm');q.text(((x0+x1)/2,y0+(y1-y0)*.8),t2,font=F(max(18,int((y1-y0)*.15))),fill=(255,255,255),anchor='mm')
led((0,640,1024,768),(200,20,70),(70,10,60),'GREMORY RACING','LARGADA  •  CHEGADA')
led((512,512,1024,640),(30,60,170),(120,30,160),'CHARLOTTE','sua bot no WhatsApp')
led((0,768,512,1024),(255,120,40),(190,20,80),'NITRO','acelera sem dó');led((512,768,1024,1024),(20,150,120),(20,60,140),'RÚPIAS','ganhe jogando')
save(N,'letreiros')
# ── torcida 1024x128
U=Image.new('RGBA',(2048,256),(0,0,0,0));q=ImageDraw.Draw(U)
for i in range(30):
    x=34+i*68+R.randrange(-8,8);y=70+R.randrange(-14,20);sk=R.choice([(236,190,160),(196,140,104),(130,86,60),(92,60,44)]);sh=tuple(R.randrange(40,240) for _ in range(3));up=R.random()<.45
    q.rounded_rectangle((x-25,y+34,x+25,256),15,fill=sh+(255,))
    for sd in (-1,1):
        if up:q.line((x+sd*22,y+48,x+sd*34,y-22),fill=sk+(255,),width=11)
        else:q.line((x+sd*24,y+50,x+sd*30,y+120),fill=sh+(255,),width=13)
    q.ellipse((x-16,y-8,x+16,y+32),fill=sk+(255,));q.pieslice((x-18,y-13,x+18,y+26),180,360,fill=R.choice([(30,22,20),(70,44,26),(200,50,60),(230,200,120),(40,60,140)])+(255,))
save(bleed(U.resize((1024,128),Image.LANCZOS)),'torcida')
