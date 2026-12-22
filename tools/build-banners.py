"""Gera os banners animados da loja (SVG próprio, sem imagem de terceiros)."""
import random, pathlib, math
OUT = pathlib.Path(__file__).resolve().parent.parent / 'assets/img/banners'
W, H = 1200, 360

def svg(name, defs, css, body):
    css += '@media(prefers-reduced-motion:reduce){*{animation:none!important}}'
    (OUT / f'{name}.svg').write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMid slice">'
        f'<defs>{defs}</defs><style>{css}</style>{body}</svg>', encoding='utf-8')

def lin(i, *stops, v=True):
    s = ''.join(f'<stop offset="{o}" stop-color="{c}"' + (f' stop-opacity="{a[0]}"' if a else '') + '/>' for o, c, *a in stops)
    return f'<linearGradient id="{i}" x1="0" y1="0" x2="{0 if v else 1}" y2="{1 if v else 0}">{s}</linearGradient>'
def rad(i, *stops):
    s = ''.join(f'<stop offset="{o}" stop-color="{c}" stop-opacity="{a}"/>' for o, c, a in stops)
    return f'<radialGradient id="{i}">{s}</radialGradient>'
def bg(f): return f'<rect width="{W}" height="{H}" fill="{f}"/>'
def stars(R, n, h, c='#fff'):
    return ''.join(f'<circle class="s" style="animation-delay:{-R.random()*4:.1f}s" cx="{R.randrange(W)}" cy="{R.randrange(h)}" r="{R.choice([.8,1.1,1.6,2.2])}" fill="{c}"/>' for _ in range(n))
TW = '.s{animation:t 4s ease-in-out infinite}@keyframes t{50%{opacity:.2}}'
def ridge(R, base, amp, step, fill):
    p = f'M0 {H}'
    for x in range(0, W + step, step): p += f'L{x} {base - R.randrange(amp)}'
    return f'<path d="{p}L{W} {H}Z" fill="{fill}"/>'
def wave(y, a, l, fill, o, cls):
    p = f'M{-l*2} {H}V{y}'
    for i in range(int((W + l*4) / l) + 1): p += f'q{l/4} {-a} {l/2} 0t{l/2} 0'
    return f'<path class="{cls}" d="{p}V{H}Z" fill="{fill}" opacity="{o}"/>'

def cidade():
    R = random.Random(4); b = bg('url(#c)') + stars(R, 50, 170)
    b += '<circle cx="830" cy="150" r="78" fill="#ff5d8f"/><circle cx="830" cy="150" r="150" fill="url(#g)"/>'
    for lay, (col, lo, hi, w0) in enumerate([('#2a1547', 130, 220, 60), ('#170c2c', 80, 190, 78)]):
        x = -10
        while x < W:
            w = w0 + R.randrange(40); h = R.randrange(lo, hi); y = H - 30 - h
            b += f'<rect x="{x}" y="{y}" width="{w}" height="{h+40}" fill="{col}"/>'
            if lay: b += f'<rect x="{x}" y="{y}" width="{w}" height="3" fill="{R.choice(["#ff3d81","#35e0ff","#a96bff"])}"/>'
            if lay:
                for wy in range(y + 14, H - 40, 18):
                    for wx in range(x + 9, x + w - 9, 15):
                        if R.random() < .42: b += f'<rect class="{"s" if R.random()<.12 else ""}" style="animation-delay:{-R.random()*4:.1f}s" x="{wx}" y="{wy}" width="6" height="8" fill="{R.choice(["#ffd28a","#8be9ff","#ff8fb8"])}"/>'
            x += w + R.randrange(3, 16)
    b += f'<rect y="{H-30}" width="{W}" height="30" fill="#0b0616"/>'
    for i in range(7): b += f'<rect class="k" style="animation-delay:{-i*1.1:.1f}s;animation-duration:{5+i%3}s" y="{H-22+(i%2)*10}" width="90" height="3" rx="2" fill="{"#ff3d5e" if i%2 else "#ffe9b0"}"/>'
    svg('cidade', lin('c', (0, '#0b0720'), (.6, '#3a1452'), (1, '#8a2457')) + rad('g', (0, '#ff5d8f', .5), (1, '#ff5d8f', 0)), TW + f'.k{{animation:k 6s linear infinite}}@keyframes k{{from{{transform:translateX(-120px)}}to{{transform:translateX({W+60}px)}}}}', b)

def lua():
    R = random.Random(9); b = bg('url(#c)') + stars(R, 60, 220, '#ffc9c0')
    b += '<circle class="p" cx="600" cy="150" r="230" fill="url(#g)"/><circle cx="600" cy="150" r="98" fill="url(#m)"/>'
    for x, y, r in [(570, 120, 16), (630, 175, 22), (612, 105, 9), (560, 185, 11), (655, 130, 8)]: b += f'<circle cx="{x}" cy="{y}" r="{r}" fill="#a3182c" opacity=".45"/>'
    b += ridge(R, 270, 50, 60, '#2a0a13') + ridge(R, 320, 50, 36, '#120509')
    for i in range(3): b += f'<g class="n" style="animation-delay:{-i*6}s;animation-duration:{17+i*4}s"><ellipse cx="0" cy="{200+i*40}" rx="300" ry="16" fill="#ff8f8f" opacity=".09"/></g>'
    for i in range(6): b += f'<g class="v" style="animation-delay:{-i*2.3:.1f}s"><path transform="translate(0 {70+i*22}) scale({.6+i%3*.25})" d="M0 0q-14-14-32-6q10 4 10 14q8-6 16-2l6 8l6-8q8-4 16 2q0-10 10-14q-18-8-32 6Z" fill="#0c0306"/></g>'
    svg('lua', lin('c', (0, '#12040a'), (.7, '#4a0d1c'), (1, '#7d1c26')) + rad('g', (0, '#ff4b57', .55), (1, '#ff4b57', 0)) + lin('m', (0, '#ff9c86'), (1, '#c4243a')),
        TW + f'.p{{animation:t 6s ease-in-out infinite}}.p{{--a:1}}.n{{animation:k 18s linear infinite}}.v{{animation:k 14s linear infinite}}@keyframes k{{from{{transform:translateX(-300px)}}to{{transform:translateX({W+300}px)}}}}', b)

def aurora():
    R = random.Random(2); b = bg('url(#c)') + stars(R, 90, 260)
    for i, (c, y, a) in enumerate([('d', 60, 34), ('b', 104, 44), ('a', 150, 38)]):
        g = ''
        for x in range(-120, W + 120, 9):
            yy = y + a * math.sin(x / 130 + i * 1.7) + 14 * math.sin(x / 41 + i)
            h = 74 + 40 * math.sin(x / 57 + i * 2) + R.randrange(26)
            g += f'<rect x="{x}" y="{yy-h:.0f}" width="10" height="{h+20:.0f}" fill="url(#{c})" opacity="{.45+.5*abs(math.sin(x/90+i)):.2f}"/>'
        b += f'<g class="w" style="animation-delay:{-i*3}s;animation-duration:{11+i*3}s">{g}</g>'
    b += ridge(R, 300, 90, 90, '#0d2433') + ridge(R, 335, 50, 50, '#06121b')
    for x in range(0, W, 26):
        h = R.randrange(24, 60); b += f'<path d="M{x} {H}l13 {-h}l13 {h}Z" fill="#030a10"/>'
    f = lambda i, c: lin(i, (0, c, 0), (.8, c, .8), (1, c, 0))
    svg('aurora', lin('c', (0, '#040b1c'), (1, '#0c3140')) + f('a', '#38f5a8') + f('b', '#4bd0ff') + f('d', '#b174ff'), TW + '.w{animation:w 12s ease-in-out infinite alternate}@keyframes w{from{transform:translateX(-60px) scaleY(.85)}to{transform:translateX(120px) scaleY(1.15)}}', b)

def oceano():
    R = random.Random(6); b = bg('url(#c)')
    for i in range(6): b += f'<path class="s" style="animation-delay:{-i*.9:.1f}s;animation-duration:6s" d="M{120+i*180} 0l70 0l{-90+i*20} 360l-130 0Z" fill="#aef4ff" opacity=".08"/>'
    for i in range(9):
        s = .5 + R.random() * .9; c = R.choice(['#ffb35c', '#ff6f91', '#7de8ff', '#ffe07a'])
        b += f'<g class="k" style="animation-delay:{-R.random()*22:.1f}s;animation-duration:{16+R.randrange(12)}s"><g transform="translate(0 {60+R.randrange(200)}) scale({s:.2f})"><path d="M0 0q22-20 50 0q-28 20-50 0Z" fill="{c}"/><path class="f" d="M4 0l-18-13v26Z" fill="{c}"/><circle cx="38" cy="-3" r="2.6" fill="#08202c"/></g></g>'
    b += '<path d="M0 360V322q150-34 330-8t360-4t510 6V360Z" fill="#04202f"/>'
    for i in range(26):
        x = R.randrange(W); h = R.randrange(40, 110); b += f'<path class="a" style="animation-delay:{-R.random()*4:.1f}s" d="M{x} 350q-14 {-h/3:.0f} 0 {-h/1.6:.0f}t0 {-h/2:.0f}" stroke="{R.choice(["#1fa883","#0f7f7a","#d2518b"])}" stroke-width="7" stroke-linecap="round" fill="none"/>'
    for i in range(24): b += f'<circle class="b" style="animation-delay:{-R.random()*9:.1f}s;animation-duration:{6+R.randrange(6)}s" cx="{R.randrange(W)}" cy="370" r="{R.randrange(2,8)}" fill="none" stroke="#c9fbff" stroke-width="1.5" opacity=".6"/>'
    svg('oceano', lin('c', (0, '#1190b0'), (.5, '#0a4a74'), (1, '#04182c')), '.s{animation:t 6s ease-in-out infinite}@keyframes t{50%{opacity:.02}}.k{animation:k 20s linear infinite}@keyframes k{from{transform:translateX(-90px)}to{transform:translateX(1290px)}}.a{transform-box:fill-box;transform-origin:50% 100%;animation:a 4s ease-in-out infinite alternate}@keyframes a{from{transform:rotate(-7deg)}to{transform:rotate(7deg)}}.b{animation:b 8s linear infinite}@keyframes b{to{transform:translateY(-400px)}}', b)

def sakura():
    R = random.Random(11); b = bg('url(#c)') + '<circle cx="880" cy="120" r="62" fill="#fff1e6"/><circle cx="880" cy="120" r="140" fill="url(#g)"/>'
    b += '<path d="M330 300L600 70L870 300Z" fill="#8d6fa8"/><path d="M523 136L600 70L677 136l-26 14l-22-16l-27 20l-30-18l-24 14Z" fill="#fff6fb"/>'
    b += '<path d="M0 300q300-50 600-16t600-10V360H0Z" fill="#5b3f73"/>'
    b += '<g fill="#c22f4b"><rect x="190" y="206" width="14" height="112"/><rect x="296" y="206" width="14" height="112"/><path d="M160 186q90 16 180 0v16q-90 14-180 0Z"/><rect x="178" y="220" width="144" height="10"/></g>'
    b += '<path d="M1210 20Q1080 60 1000 40Q930 30 860 66" stroke="#4a2a3d" stroke-width="13" fill="none" stroke-linecap="round"/><path d="M-10 40Q90 80 180 50Q250 34 310 74" stroke="#4a2a3d" stroke-width="12" fill="none" stroke-linecap="round"/>'
    for i in range(130):
        l = i % 2; x = R.randrange(-10, 330) if l else R.randrange(850, 1210); y = R.randrange(10, 98)
        b += f'<circle cx="{x}" cy="{y}" r="{R.randrange(7,17)}" fill="{R.choice(["#ffb7cf","#ff93b8","#ffd3e2"])}" opacity=".9"/>'
    for i in range(34): b += f'<g class="q" style="animation-delay:{-R.random()*11:.1f}s;animation-duration:{8+R.randrange(6)}s"><ellipse transform="translate({R.randrange(0,W+200)} -10) rotate({R.randrange(180)})" rx="7" ry="4" fill="#ffc2d8"/></g>'
    svg('sakura', lin('c', (0, '#5d4b9c'), (.55, '#e88fb0'), (1, '#ffd2b8')) + rad('g', (0, '#fff1e6', .5), (1, '#fff1e6', 0)), '.q{animation:q 10s linear infinite}@keyframes q{to{transform:translate(-220px,400px)}}', b)

def estrada():
    R = random.Random(3); b = bg('url(#c)') + stars(R, 70, 150)
    b += '<circle cx="600" cy="172" r="105" fill="url(#m)"/>' + ''.join(f'<rect x="480" y="{150+i*16}" width="240" height="{3+i*1.6:.1f}" fill="#3b0f4d"/>' for i in range(5))
    b += ridge(R, 190, 60, 60, '#23093a') + f'<rect y="190" width="{W}" height="170" fill="#12051f"/>'
    for i in range(-16, 17): b += f'<path d="M{600+i*16} 190L{600+i*150} 360" stroke="#ff3da5" stroke-width="1.5" opacity=".55"/>'
    for i in range(8): b += f'<rect class="h" style="animation-delay:{-i*.5:.2f}s" y="190" width="{W}" height="2.5" fill="#ff3da5"/>'
    b += '<path d="M585 190L330 360H870L615 190Z" fill="#0a0412"/>'
    b += ''.join(f'<path class="d" style="animation-delay:{-i*.35:.2f}s" d="M599 190h2l3 22h-8Z" fill="#ffe08a"/>' for i in range(4))
    b += '<g class="c"><path d="M520 330q4-44 30-48q8-22 22-24h56q14 2 22 24q26 4 30 48v10H520Z" fill="#c1163c"/><path d="M561 282q6-16 15-17h48q9 1 15 17Z" fill="#1b1030"/><rect x="526" y="300" width="34" height="9" rx="4" fill="#ff5c6e"/><rect x="640" y="300" width="34" height="9" rx="4" fill="#ff5c6e"/><rect x="572" y="312" width="56" height="13" rx="3" fill="#f3e9ff"/><rect x="528" y="336" width="28" height="15" rx="4" fill="#08040c"/><rect x="644" y="336" width="28" height="15" rx="4" fill="#08040c"/></g>'
    svg('estrada', lin('c', (0, '#12052b'), (.55, '#6b1a63'), (.6, '#ff6a5c')) + lin('m', (0, '#ffe27a'), (1, '#ff3d8b')), TW + '.h{animation:h 4s cubic-bezier(.7,0,1,1) infinite}@keyframes h{from{transform:none;opacity:0}to{transform:translateY(170px);opacity:.8}}.d{transform-origin:600px 190px;animation:d 1.4s cubic-bezier(.7,0,1,1) infinite}@keyframes d{from{transform:translateY(0) scale(.4)}to{transform:translateY(160px) scale(4)}}.c{animation:c .5s ease-in-out infinite alternate}@keyframes c{to{transform:translateY(1.6px)}}', b)

def castelo():
    R = random.Random(8); b = bg('url(#c)') + stars(R, 60, 200, '#ffd9ef') + '<circle cx="330" cy="105" r="52" fill="#ffe6f0"/><circle cx="330" cy="105" r="150" fill="url(#g)"/>'
    b += ridge(R, 290, 60, 70, '#2c1238')
    def torre(x, w, h):
        y = 330 - h; r = f'<rect x="{x}" y="{y}" width="{w}" height="{h+30}" fill="#150818"/><path d="M{x-7} {y}L{x+w/2} {y-w*1.15:.0f}L{x+w+7} {y}Z" fill="#7d1534"/>'
        for k in range(y + 18, 310, 34): r += f'<path class="s" style="animation-delay:{-R.random()*4:.1f}s" d="M{x+w/2-5} {k+16}v-10q5-8 10 0v10Z" fill="#ffc46b"/>'
        return r
    b += '<rect x="470" y="226" width="270" height="134" fill="#150818"/>' + ''.join(f'<rect x="{470+i*30}" y="214" width="18" height="16" fill="#150818"/>' for i in range(9))
    for t in [(440, 46, 150), (524, 40, 178), (574, 62, 226), (656, 42, 168), (722, 50, 140)]: b += torre(*t)
    b += '<path d="M583 360v-46q22-34 44 0v46Z" fill="#ff9a4d"/><path d="M0 360V332q300-30 600-4t600-12V360Z" fill="#0a040d"/>'
    b += '<g class="fl"><path d="M605 34v-26l34 8l-34 9" fill="#e23a5f"/></g>'
    for i in range(26): b += f'<circle class="e" style="animation-delay:{-R.random()*8:.1f}s;animation-duration:{5+R.randrange(5)}s" cx="{R.randrange(W)}" cy="366" r="{R.choice([1.5,2.2,3])}" fill="#ff7d5c"/>'
    for i in range(5): b += f'<g class="v" style="animation-delay:{-i*3.1:.1f}s"><path transform="translate(0 {50+i*26}) scale({.5+i%3*.2})" d="M0 0q-14-14-32-6q10 4 10 14q8-6 16-2l6 8l6-8q8-4 16 2q0-10 10-14q-18-8-32 6Z" fill="#0a040d"/></g>'
    svg('castelo', lin('c', (0, '#160a2e'), (.6, '#5a1846'), (1, '#b23a4e')) + rad('g', (0, '#ffe6f0', .4), (1, '#ffe6f0', 0)), TW + '.e{animation:e 7s linear infinite}@keyframes e{to{transform:translate(40px,-380px);opacity:0}}.v{animation:k 15s linear infinite}@keyframes k{from{transform:translateX(-80px)}to{transform:translateX(1280px)}}', b)

def espaco():
    R = random.Random(13); b = bg('#05040f')
    for x, y, r, g in [(260, 90, 330, 'n1'), (900, 260, 380, 'n2'), (620, 60, 260, 'n3')]: b += f'<circle class="z" cx="{x}" cy="{y}" r="{r}" fill="url(#{g})"/>'
    b += stars(R, 170, H) + '<g><circle cx="840" cy="165" r="80" fill="url(#p)"/><path d="M762 146q80 26 156-6M764 186q70 22 148 0" stroke="#ffd9a0" stroke-width="7" opacity=".35" fill="none"/><ellipse cx="840" cy="165" rx="142" ry="24" transform="rotate(-14 840 165)" fill="none" stroke="#ffe3bd" stroke-width="7" opacity=".75"/></g><g class="o"><circle cx="330" cy="215" r="28" fill="#5fd0ff"/><circle cx="322" cy="206" r="7" fill="#c8f1ff" opacity=".6"/></g>'
    for i in range(4): b += f'<g class="m" style="animation-delay:{-i*2.2:.1f}s"><path d="M{260+i*270} -20l-90 45" stroke="url(#t)" stroke-width="3" stroke-linecap="round"/></g>'
    svg('espaco', rad('n1', (0, '#7b2ff7', .55), (1, '#7b2ff7', 0)) + rad('n2', (0, '#f0276f', .45), (1, '#f0276f', 0)) + rad('n3', (0, '#1fb6ff', .4), (1, '#1fb6ff', 0)) + lin('p', (0, '#ffb25c'), (1, '#8a2d5f')) + lin('t', (0, '#fff', 0), (1, '#fff', 1), v=False), TW + '.z{animation:z 9s ease-in-out infinite alternate}@keyframes z{to{transform:translate(30px,-14px)}}.o{animation:z 7s ease-in-out infinite alternate}.m{animation:m 9s linear infinite}@keyframes m{0%{transform:none;opacity:0}3%{opacity:1}12%,100%{transform:translate(-560px,280px);opacity:0}}', b)

def vulcao():
    R = random.Random(5); b = bg('url(#c)') + '<circle class="p" cx="600" cy="120" r="230" fill="url(#g)"/>'
    for i in range(7): b += f'<circle class="u" style="animation-delay:{-i*1.6:.1f}s" cx="600" cy="100" r="34" fill="#3b1a1c"/>'
    b += '<path d="M250 360L540 118q60 22 120 0L950 360Z" fill="#1d0b0d"/><path d="M540 118q60 22 120 0l-18 24l-24-6l-20 22l-22-20l-20 8Z" fill="#ffb02e"/>'
    for d in ['M590 140q-26 60 8 100t-24 120', 'M622 138q30 70 4 110t48 112', 'M566 138q-60 90-50 130t-60 92']: b += f'<path d="{d}" stroke="#ff4d1c" stroke-width="13" fill="none" stroke-linecap="round"/><path class="l" d="{d}" stroke="#ffd257" stroke-width="5" stroke-dasharray="26 22" fill="none" stroke-linecap="round"/>'
    b += ridge(R, 345, 34, 60, '#0d0506')
    for i in range(40): b += f'<circle class="e" style="--x:{R.randrange(-420,420)}px;--y:{-R.randrange(40,110)}px;animation-delay:{-R.random()*4:.1f}s" cx="600" cy="122" r="{R.choice([2,3,4.5])}" fill="{R.choice(["#ffcb45","#ff7a2e","#ff4326"])}"/>'
    svg('vulcao', lin('c', (0, '#1a0709'), (.6, '#5c1512'), (1, '#b83a16')) + rad('g', (0, '#ff7a2e', .7), (1, '#ff7a2e', 0)), '.p{animation:t 3s ease-in-out infinite}@keyframes t{50%{opacity:.55}}.l{animation:l 2.4s linear infinite}@keyframes l{to{stroke-dashoffset:-96}}.u{transform-box:fill-box;transform-origin:center;animation:u 11s linear infinite}@keyframes u{from{transform:none;opacity:.8}to{transform:translate(170px,-130px) scale(3);opacity:0}}.e{animation:e 4s cubic-bezier(.2,.6,.6,1) infinite}@keyframes e{0%{transform:none;opacity:1}45%{transform:translate(calc(var(--x)*.5),var(--y))}100%{transform:translate(var(--x),240px);opacity:0}}', b)

def trem():
    R = random.Random(21); b = bg('url(#c)') + stars(R, 80, 200) + '<circle cx="960" cy="86" r="40" fill="#f4f1ff"/><circle cx="944" cy="78" r="36" fill="#1a2452"/>'
    b += ridge(R, 215, 70, 80, '#1d2a5c') + ridge(R, 250, 50, 60, '#141d43')
    b += f'<rect y="286" width="{W}" height="74" fill="#0a0f26"/>' + ''.join(f'<path d="M{x} 360V300q50-40 100 0V360Z" fill="#141d43"/>' for x in range(20, W, 130)) + f'<rect y="278" width="{W}" height="10" fill="#2b3a78"/>'
    t = ''
    for i in range(5):
        x = -i * 196; t += f'<g transform="translate({x} 0)"><rect y="226" width="188" height="50" rx="9" fill="#d8dcf5"/><rect y="256" width="188" height="7" fill="#e23a5f"/>' + ''.join(f'<rect x="{12+k*34}" y="236" width="24" height="15" rx="3" fill="#ffd98a"/>' for k in range(5)) + '</g>'
    t += '<path d="M188 226h16q34 10 42 50h-58Z" fill="#d8dcf5"/><path d="M204 234q18 6 25 18h-25Z" fill="#8be9ff"/><path d="M246 268L520 236V300Z" fill="url(#f)"/>'
    b += f'<g class="k">{t}</g>'
    b += ''.join(f'<rect class="r" style="animation-delay:{-i*.28:.2f}s" x="{W+20}" y="{306+i%3*18}" width="{60+i%4*30}" height="2" fill="#6f83d6" opacity=".5"/>' for i in range(7))
    svg('trem', lin('c', (0, '#070b22'), (.65, '#28357a'), (1, '#7a4a94')) + lin('f', (0, '#fff3c4', .6), (1, '#fff3c4', 0), v=False), TW + '.k{animation:k 13s linear infinite}@keyframes k{from{transform:translateX(-520px)}to{transform:translateX(2100px)}}.r{animation:r 2s linear infinite}@keyframes r{to{transform:translateX(-1400px)}}', b)

OUT.mkdir(parents=True, exist_ok=True)
for f in (cidade, lua, aurora, oceano, sakura, estrada, castelo, espaco, vulcao, trem): f()
