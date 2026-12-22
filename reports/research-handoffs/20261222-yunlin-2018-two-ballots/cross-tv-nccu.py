import csv,re,json,collections as C,hashlib
from pathlib import Path
main=Path('../../main');d=json.load(open(main/'assets/village-elections/2018-mayor-regional/10009.json'));T={x['town']:x['townOfficial'] for x in d['units']}
out={};report={}
for o in ['council','township']:
 a=json.load(open('../out-10009/'+o+'-regional.json'))
 r={(T[u['town']],u['nameOfficial'],u['district'],n):v for u in a['rows'] for n,v in u['votes'].items()}
 tv={};agg=C.defaultdict(C.Counter)
 for x in csv.DictReader(open('tv-'+o+'.csv',encoding='utf-8-sig')):
  dt='00' if o=='township' else re.search(r'第(\d+)選區',x['選區'])[1].zfill(2)
  k=(x['鄉鎮市區'],x['村里'],dt,x['號次']);assert k not in tv;tv[k]=int(x['得票數']);agg[k[0]][x['政黨']]+=tv[k]
 missing=list(r.keys()-tv.keys());extra=list(tv.keys()-r.keys());delta=[(k,r[k],tv[k]) for k in r.keys()&tv.keys() if r[k]!=tv[k]]
 print(o,len(r),len(tv),len(missing),len(extra),len(delta),missing[:3],extra[:3],delta[:3],flush=True)
 # explicit name variants only if original exact key absent; do not silently normalize
 out[o]={'sameSourceFamilyAsCEC':True,'sha256':hashlib.sha256(Path('tv-'+o+'.csv').read_bytes()).hexdigest(),'exactVotes':sum(k in tv and tv[k]==v for k,v in r.items()),'missing':missing,'extra':extra,'differences':delta}
 names=['中國國民黨','民主進步黨','台灣團結聯盟','時代力量','皇君人民政黨','無黨籍及未經政黨推薦'] if o=='council' else ['中國國民黨','民主進步黨','無黨籍及未經政黨推薦']
 s=Path('nccu-'+o+'.txt').read_text();page=next(p for p in s.split('\f') if ('2018 年雲林縣議員' if o=='council' else '雲林縣總計') in p)
 diffs=[];rows=[]
 for line in page.splitlines():
  a=line.split()
  if not a or a[0] not in agg:continue
  v=[int(a[1])]+[int(a[i]) for i in ([2,4,6,8,10,14] if o=='council' else [2,4,12])]
  actual=[sum(agg[a[0]].values())]+[agg[a[0]][k] for k in names]
  rows.append([a[0],v,actual]); 
  if v!=actual:diffs.append(rows[-1])
 report[o]={'towns':len(rows),'columns':names,'equal':sum(v==a for _,v,a in rows),'differences':diffs,'rows':rows,'sha256':hashlib.sha256(Path('nccu-'+o+'.pdf').read_bytes()).hexdigest()}
 print(o,'NCCU',len(rows),len(diffs),diffs[:3])
Path('taiwanvotes-crosscheck.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
Path('nccu-crosscheck.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
