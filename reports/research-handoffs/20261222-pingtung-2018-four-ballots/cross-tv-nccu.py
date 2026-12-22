import csv,re,json,collections as C,hashlib
from pathlib import Path
main=Path('../../main');d=json.load(open(main/'assets/village-elections/2018-mayor-regional/10013.json'));T={x['town']:x['townOfficial'] for x in d['units']}
out={};agg=C.defaultdict(C.Counter);urls=json.load(open('tv-urls.json'))
for key in ['council-regional','council-plains','council-mountain','township-regional']:
 a=json.load(open('../out-10013/'+key+'.json'))
 r={(T[u['town']],u['nameOfficial'],u['district'],n):v for u in a['rows'] for n,v in u['votes'].items()}
 tv={}
 for x in csv.DictReader(open('tv-'+key+'.csv',encoding='utf-8-sig')):
  dt='00' if key.startswith('township') else re.search(r'第(\d+)選區',x['選區'])[1].zfill(2)
  k=(x['鄉鎮市區'],x['村里'],dt,x['號次']);assert k not in tv;tv[k]=int(x['得票數']);agg[(key,dt,k[0])][x['政黨']]+=tv[k]
 missing=list(r.keys()-tv.keys());extra=list(tv.keys()-r.keys());delta=[(k,r[k],tv[k]) for k in r.keys()&tv.keys() if r[k]!=tv[k]]
 print(key,len(r),len(tv),len(missing),len(extra),len(delta),missing[:3],extra[:3],delta[:3],flush=True)
 out[key]={'url':urls[key],'sameSourceFamilyAsCEC':True,'sha256':hashlib.sha256(Path('tv-'+key+'.csv').read_bytes()).hexdigest(),'exactVotes':sum(k in tv and tv[k]==v for k,v in r.items()),'missing':missing,'extra':extra,'differences':delta}
report={}
for o in ['council','township']:
 names=['中國國民黨','民主進步黨','台灣團結聯盟','中華統一促進黨','無黨籍及未經政黨推薦'] if o=='council' else ['中國國民黨','民主進步黨','自由台灣黨','臺灣前進黨','青年陽光黨','無黨籍及未經政黨推薦']
 s=Path('../yunlin/nccu-'+o+'.txt').read_text();pages=s.split('\f')
 if o=='council':sel=[(i+1,p) for i,p in enumerate(pages) if '2018 年屏東縣議員' in p]
 else:
  i=next(i for i,p in enumerate(pages) if '屏東縣總計' in p)
  sel=[(i+1,pages[i]),(i+2,pages[i+1])]
 rows=[];diffs=[];dt='00'
 for i,page in sel:
  for line in page.splitlines():
   a=line.split()
   m=re.match(r'\s*第\s*(\d+)\s*選區',line)
   if m:dt=m[1].zfill(2);continue
   if not a or a[0] not in T.values():continue
   if not a[1].isdigit():continue
   key=(o+('-regional' if o=='township' or int(dt)<=7 else '-plains' if int(dt)==8 else '-mountain'),dt,a[0])
   v=[int(a[1])]+[int(a[j]) for j in ([2,4,6,8,12] if o=='council' else [2,4,6,8,10,12])]
   x=agg[key];actual=[sum(x.values())]+[x[k] for k in names]
   rows.append([key,i,v,actual])
   if actual!=v:diffs.append(rows[-1])
 report[o]={'source':'https://vote.nccu.edu.tw/cec/'+('G' if o=='council' else 'H')+'2018005.PDF','sha256':hashlib.sha256(Path('../yunlin/nccu-'+o+'.pdf').read_bytes()).hexdigest(),'rowCount':len(rows),'equal':len(rows)-len(diffs),'columns':names,'differences':diffs,'rows':rows}
 print(o,'NCCU',len(rows),len(diffs),diffs[:4],flush=True)
Path('taiwanvotes-crosscheck.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
Path('nccu-crosscheck.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
