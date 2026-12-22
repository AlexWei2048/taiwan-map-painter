import csv,collections as C,json,re
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda s:cc.convert(s).replace('臺','台')
root=Path('../../main/assets')
base=json.load(open(root/'map-base.json'))
old=json.load(open('../2009-county-mayor/preflight.json'))
# Official municipality recoding evidence – only unique old town -> recoded geometry town.
x=Path('../2009-county-mayor/10003-merger-crosswalk.txt').read_text()
a=re.findall(r'^\s*(\d{8})\s+(\d{3})\s+(\S+)\s+(\S+)\s+(\d{8})\s+(\d{3})\s+(\S+)\s+(\S+)\s*$',x,re.M)
tc=C.defaultdict(set)
for nt,nv,na,nn,ot,ov,oa,on in a:
 if nt.startswith('68000') and ot.startswith('10003') and oa.startswith('桃園縣'):tc[oa.removeprefix('桃園縣')].add(nt)
county={c['name']:c['id'] for c in base['counties']};county['桃园县']='68000'
towns=C.defaultdict(set)
for v in base['towns']:towns[v['county'],v['name']].add(v['id'])
geo=C.defaultdict(list)
for f in list(Path('../2009-county-mayor').glob('*-geo-10012.json'))+list(Path('../2010-metro-mayor').glob('*-geo-10012.json')):
 z=json.load(open(f))
 for g in next(iter(z['objects'].values()))['geometries']:
  u=g['properties'];geo[u['town'],u['name']].append(u['id'])
def rows(t,f):return ([x.strip().lstrip("'") for x in r] for r in csv.reader(open(t+'-'+f+'.csv',encoding='utf-8-sig')))
names={tuple(r[:5]):r[5] for r in rows('president','elbase')}
match={};held={};use=C.defaultdict(list);counts=C.defaultdict(C.Counter)
for k,n in names.items():
 if k[3]=='000' or k[4]=='0000':continue
 c=names[k[:2]+('00','000','0000')];town=names[k[:4]+('0000',)];co=norm(c)
 if co=='桃园县':ids=tc[town]
 else:ids=towns[co,norm(town)]
 key=':'.join(k);m=geo[next(iter(ids)),n] if len(ids)==1 else []
 if len(m)==1:match[key]=[m[0],c,town,n];use[m[0]].append(key)
 else:held[key]=[c,town,n,'town_not_unique' if len(ids)!=1 else 'reference_name_not_unique']
for g,ks in use.items():
 if len(ks)>1:
  for k in ks:
   held[k]=[*match.pop(k)[1:],'geometry_duplicate']
for v in match.values():counts[v[1]]['exact_unique']+=1
for v in held.values():counts[v[0]][v[3]]+=1
Path('map-preflight.json').write_text(json.dumps({'candidateOnly':True,'source':'SEGIS 10012 (2011-01) historical reference, exact name and unique verified town code only; legal election-day geometry not certified','matched':match,'held':held,'counts':counts},ensure_ascii=False,indent=2))
print(len(match),len(held));print(counts)
