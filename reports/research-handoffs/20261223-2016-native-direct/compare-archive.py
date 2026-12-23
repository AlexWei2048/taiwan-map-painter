import csv,json,hashlib,collections as C
from pathlib import Path
S=json.load(open('reports/research-handoffs/20261223-2016-native-direct/scope.json'))['scopes']; out={}
for line in open('../raw/src.tsv'):
 v,b,kind,url,sha,size=line.rstrip().split('\t');p=Path('../raw')/v/b/(kind+'.csv');assert hashlib.sha256(p.read_bytes()).hexdigest()==sha
for ver in ['Old','Modern']:
 for b in ['plains','mountain']:
  p=Path('../raw')/('stillUnresolvedNative'+ver)/b; 
  bases={tuple(a[:2]+a[3:5]):a[5] for a in csv.reader(open(p/'elbase.csv',encoding='utf-8-sig'))}; 
  def key(a):
   co=tuple(a[:2]);return (bases[co+('000','0000')],bases[co+(a[3],'0000')],bases[co+(a[3],a[4])])
  ar=C.defaultdict(dict); ap={};bad=[]
  for a in csv.reader(open(p/'elctks.csv',encoding='utf-8-sig')):
   if a[4]=='0000' or a[5] not in ('0','0000'):continue
   try:k=key(a)
   except KeyError:bad.append(a[:8]);continue
   n=int(a[6]);assert n not in ar[k];ar[k][n]=int(a[7])
  # Both profile archives use current CEC RIS geography; aggregate original station records
  # only if an explicit aggregate record is absent. Never apportion a combined unit.
  mbase={tuple(a[:2]+a[3:5]):a[5] for a in csv.reader(open(Path('../raw')/'stillUnresolvedNativeModern'/b/'elbase.csv',encoding='utf-8-sig'))}
  station=C.defaultdict(lambda:[0]*4)
  for a in csv.reader(open(p/'elprof.csv',encoding='utf-8-sig')):
   if a[4]=='0000':continue
   co=tuple(a[:2])
   try:k=(mbase[co+('000','0000')],mbase[co+(a[3],'0000')],mbase[co+(a[3],a[4])])
   except KeyError:continue
   vv=[int(a[i]) for i in (9,8,6,7)]
   if a[5] in ('0','0000'):ap[k]=vv
   else:
    for i,v in enumerate(vv):station[k][i]+=v
  for k,v in station.items():ap.setdefault(k,v)
  report={}
  for tag,info in S.items():
   if not tag.startswith(b+'-'):continue
   d=json.load(open(info['file'])); native={(u['countyOfficial'],u['townOfficial'],u['nameOfficial']):u for u in d['units']};county=next(iter(native))[0]
   old={k:v for k,v in ar.items() if k[0]==county};common=native.keys()&old.keys();diff=[]
   for k in common:
    u=native[k];vv=[v for id,v in u['votes']];ov=[old[k][n] for n in sorted(old[k])];st=[u['statistics'][x] for x in ['registered_voters','ballots_cast','valid_votes','invalid_votes']]
    if vv!=ov or st!=ap.get(k):diff.append([k,u['id'],vv,ov,st,ap.get(k)])
   absent=[(k,[old[k][n] for n in sorted(old[k])],ap.get(k)) for k in old.keys()-native.keys()]
   report[tag]={'common':len(common),'differences':diff,'directOnly':sorted(native.keys()-old.keys()),'archiveOnlyPositive':sorted(x for x in absent if any(x[1]) or any(x[2] or [])),'archiveOnlyExplicitZero':sorted(x for x in absent if not any(x[1]) and not any(x[2] or []))}
  out[ver+'-'+b]={'unmappedArchiveRawRows':bad,'scopes':report}
p='reports/research-handoffs/20261223-2016-native-direct/archive-comparison.json';Path(p).write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
for k,v in out.items():print(k,[(x,sum(len(r[x]) for r in v['scopes'].values())) for x in ('differences','directOnly','archiveOnlyPositive','archiveOnlyExplicitZero')])
