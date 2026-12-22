import csv,re,json,collections as C,unicodedata
from pathlib import Path
normal=lambda s:''.join(unicodedata.normalize('NFKC',s).split())
official=json.load(open('out-10015/township-regional.json'))
src=json.load(open('/tmp/isl1130/stage-four/assets/village-elections/2018-mayor-regional/10015.json'))
towns={normal(u['townOfficial']):u['townCode'] for u in src['units']}
villages={(r['townCode'],normal(r['nameOfficial'])):r for r in official['rows']}
nums=lambda s:int(s.replace(',',''))
records={};current=None;bad=[]
for p,page in enumerate(Path('township-form3.txt').read_text().split('\f'),1):
 for l,line in enumerate(page.splitlines(),1):
  a=line.split()
  if not a:continue
  if a[0] in towns:
   current=towns[a[0]];continue
  if not current or not re.fullmatch(r'\d+',a[1] if len(a)>1 else ''):continue
  if not a[0].endswith(('村','里')) or len(a)<11 or not re.fullmatch(r'[\d]*\.\d+',a[-1]):continue
  k=(current,normal(a[0]));station=a[1].zfill(4)
  if k not in villages:bad.append([p,l,k]);continue
  v=list(map(nums,a[2:-1]));c=v[:-7];A,B,Cc,D,E,F,G=v[-7:]
  assert sum(c)==A and A+B==Cc and Cc+D==E and E+F==G
  assert station not in records
  records[station]=(k,c+[G,Cc,A,B],p,l)
# compare official station attribution and row values, then independent form3 village aggregate.
raw=C.defaultdict(dict)
for r in csv.reader(open('縣市鄉鎮市長/elctks.csv',encoding='utf-8-sig')):
 r=[v.lstrip("'") for v in r]
 if r[:2]==['10','015'] and int(r[5]):raw[r[5].zfill(4)][r[6]]=int(r[7])
pstats={}
for r in csv.reader(open('縣市鄉鎮市長/elprof.csv',encoding='utf-8-sig')):
 r=[v.lstrip("'") for v in r]
 if r[:2]==['10','015'] and int(r[5]):pstats[r[5].zfill(4)]=(r[0]+r[1]+r[3].zfill(3),r[4].zfill(4),[int(r[j]) for j in (9,8,6,7)])
print(len(records),len(raw),len(pstats),'missing',sorted(set(raw)-set(records)), 'bad',bad)
diff=[]; agg=C.defaultdict(list)
for s,(k,v,p,l) in records.items():
 r=raw[s];t,code,stat=pstats[s];want=[r[n] for n in sorted(r,key=int)]+stat
 if k[0]!=t or villages[k]['sourceVillage']!=code or want!=v:diff.append((s,k,v,want,t,code,p,l))
 agg[k].append(v)
miss=[];vm=[]
for k,u in villages.items():
 if k not in agg:miss.append(k);continue
 total=[sum(q) for q in zip(*agg[k])];want=[u['votes'][n] for n in sorted(u['votes'],key=int)]+u['stats']
 if total!=want:vm.append((k,want,total))
print('station diff',len(diff),diff[:8],'village missing',miss,'village diff',vm[:8])
Path('form3-township-crosscheck.json').write_text(json.dumps(dict(stations=len(records),expectedStations=len(raw),stationDifferences=diff,printedUnknown=bad,missingVillages=miss,villageDifferences=vm,exactVotes=sum(len(u['votes']) for k,u in villages.items() if k in agg and k not in {tuple(e[0]) for e in vm}),exactStats=4*(len(villages)-len(miss)-len(vm))),ensure_ascii=False)+'\n')
