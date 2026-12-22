import json,os,sys,urllib.request
from concurrent.futures import ThreadPoolExecutor as P
H={'User-Agent':'asset-fetch/1.0'}
def g(u):return urllib.request.urlopen(urllib.request.Request(u,headers=H),timeout=90).read()
def dl(u,p):
    if os.path.exists(p):return
    os.makedirs(os.path.dirname(p),exist_ok=True);d=g(u);open(p,'wb').write(d)
def model(i,r='1k'):
    f=json.loads(g('https://api.polyhaven.com/files/'+i))['gltf'][r]['gltf'];jobs=[(f['url'],f'm/{i}/{i}.gltf')]+[(v['url'],f'm/{i}/{k}') for k,v in f['include'].items()]
    with P(6) as p:list(p.map(lambda a:dl(*a),jobs))
    s=json.load(open(f'm/{i}/{i}.gltf'));t=sum(s['accessors'][q['indices']]['count']//3 for m in s['meshes'] for q in m['primitives']);print('M',i,t,'tris',len(s['meshes']),'meshes',sum(os.path.getsize(f'm/{i}/{k}') for k in f['include'])//1024,'KB',[m['name'][:28] for m in s['meshes']][:14])
def tex(i,maps=('Diffuse','nor_gl','Rough'),r='1k'):
    f=json.loads(g('https://api.polyhaven.com/files/'+i))
    for m in maps:
        if m in f:dl(f[m][r]['jpg']['url'],f't/{i}_{m}.jpg')
    print('T',i,[m for m in maps if m in f])
def hdri(i):
    f=json.loads(g('https://api.polyhaven.com/files/'+i));dl(f['tonemapped']['url'],f'h/{i}.jpg');print('H',i,os.path.getsize(f'h/{i}.jpg')//1024)
if __name__=='__main__':
    def run(a):
        k,i=a.split(':')
        try:{'m':model,'t':tex,'h':hdri}[k](i)
        except Exception as e:print('X',a,repr(e)[:150])
    with P(5) as p:list(p.map(run,sys.argv[1:]))
