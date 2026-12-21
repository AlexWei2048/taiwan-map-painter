import collections as C,csv,hashlib,json,re,sys
from pathlib import Path
root,src,out=map(Path,sys.argv[1:4])
read=lambda p:json.loads(p.read_text(encoding='utf-8'))
load=lambda s:read(root/s)
src_index={(b,f):(url,git,sha,size) for b,f,url,git,sha,size in read(src/'source.json')}
base=load('assets/map-base.json')
counties={x['id']:x['name'] for x in base['counties']}
towns={x['id']:x['name'] for x in base['towns']}
formal=load('assets/history-legislative-2016.json')
formal_stat=load('assets/history-legislative-turnout-2016.json')['ballots']
manifest=load('assets/village-elections/manifest.json')
review={}
def accum(keys, votes, ss):
 vote=C.Counter(); st=[0,0,0,0]
 for k in keys:
  vote.update(votes[k]);st=[a+b for a,b in zip(st,ss[k])]
 return dict(vote),st
for ballot in ['regional','plains','mountain']:
 def csvrows(f):
  p=src/ballot/(f+'.csv')
  raw=p.read_bytes();u,g,h,s=src_index[ballot,f];assert len(raw)==s and hashlib.sha256(raw).hexdigest()==h
  return csv.reader(raw.decode('utf-8-sig').splitlines())
 names={tuple(x[:5]):x[5] for x in csvrows('elbase')}
 rs={}; ratings=C.defaultdict(dict)
 for x in csvrows('elprof'):
  if x[5]!='0':continue
  key=tuple(x[:5]);r=[int(x[i]) for i in [9,8,6,7]];assert key not in rs and r[2]+r[3]==r[1]<=r[0]
  rs[key]=r
 for x in csvrows('elctks'):
  if x[5]!='0':continue
  key=tuple(x[:5]);assert x[6] not in ratings[key]
  ratings[key][x[6]]=int(x[7])
 # Coverage may include registered-but-no-return cases. Preserve unmatched, never fill.
 expected={x['code'] for x in next(d for d in manifest['datasets'] if d['id']=='2016-legislative-'+ballot)['counties']}
 cand=C.defaultdict(dict)
 for x in csvrows('elcand'):
  c=x[0]+x[1] if ballot=='regional' else '00000';cand[c,x[2]][x[5]]=x[6]
 fr=[r for r in formal['rows'] if r.get('electorate')==ballot]
 for code,county in counties.items():
  a=(code[:2],code[2:])
  vkeys=[k for k in rs if k[:2]==a and k[3]!='000' and k[4]!='0000']
  hold=[];checked=0;regional_scope=C.defaultdict(set)
  for k in vkeys:
   ids=cand[(code if ballot=='regional' else '00000',k[2])]
   if set(ratings[k])!=set(ids) or sum(ratings[k].values())!=rs[k][2]: hold.append(('raw-village-roster-or-totals',k,sum(ratings[k].values()),rs[k][2]))
   checked+=len(ids)+4
  # Raw village subtotals against published town-by-district parents.
  groups=C.defaultdict(list)
  for k in vkeys:groups[k[:4]].append(k)
  for k,vs in sorted(groups.items()):
   parent=k+('0000',); a_votes,a_stats=accum(vs,ratings,rs)
   if parent not in rs or a_stats!=rs[parent] or a_votes!=ratings[parent]:
    hold.append(('file-town-parent',k,a_stats,rs.get(parent),a_votes==ratings[parent]))
   checked+=len(a_votes)+4
   t=towns.get(code+k[3])
   if t is None:hold.append(('unknown-official-town',k,names.get(parent)));continue
   if ballot=='regional':
    target=f'{county}第{k[2]}选区'
    fd={r['number']:r['votes'] for r in fr if r['level']=='town' and r['county']==county and r['town']==t and r['district']==target}
    regional_scope[t].add(k[2])
   else:fd={r['number']:r['votes'] for r in fr if r['level']=='town' and r['county']==county and r['town']==t}
   if fd!=a_votes:hold.append(('formal-town-vote',k,t,sorted(set(fd)^set(a_votes)),[[n,a_votes[n],fd[n]] for n in a_votes.keys()&fd.keys() if a_votes[n]!=fd[n]]))
   checked+=len(a_votes)
  town_reduced=C.defaultdict(list)
  for k in vkeys:town_reduced[towns.get(code+k[3])].append(k)
  for t,ks in town_reduced.items():
   sta=[sum(rs[k][i] for k in ks) for i in range(4)]
   if sta!=formal_stat[ballot]['town'].get(county,{}).get(t):hold.append(('formal-town-stat',t,sta,formal_stat[ballot]['town'].get(county,{}).get(t)))
   checked+=4
  if ballot=='regional':
   for district in sorted({k[2] for k in vkeys}):
    name=f'{county}第{district}选区'
    ds=[k for k in vkeys if k[2]==district]; v,st=accum(ds,ratings,rs)
    dc={r['number']:r['votes'] for r in fr if r['level']=='district' and r['county']==county and r['district']==name}
    basis=formal_stat[ballot]['district'].get(county,{}).get(str(int(district)))
    if dc!=v or basis!=st:hold.append(('formal-district-parent',name,v,dc,st,basis))
    checked+=len(v)+4
  else:
   v,st=accum(vkeys,ratings,rs); dc={r['number']:r['votes'] for r in fr if r['level']=='county' and r['county']==county}
   if v!=dc:hold.append(('formal-county-vote',county,v,dc))
   checked+=len(v)
  st=[sum(rs[k][i] for k in vkeys) for i in range(4)]
  if st!=formal_stat[ballot]['county'].get(county):hold.append(('formal-county-stat',county,st,formal_stat[ballot]['county'].get(county)))
  checked+=4
  pp=load(f'assets/village-elections/2016-legislative-party/{code}.json')
  known={(u['townCode'],u.get('originalReportingCode',u['id'].split(':')[-1]),u['nameOfficial']):u for u in pp['units']}
  inspected=[]
  for k in vkeys:
   o=known.get((code+k[3],k[4],names.get(k)))
   if not o:inspected.append([k,names.get(k),'missing-exact-same-day-parent-identity'])
   elif o['unitType']!='village':inspected.append([k,names.get(k),o['unitType']])
  review[ballot,code]={'county':county,'alreadyPresent':code in expected,'publishedVillageRows':len(vkeys),'publishedVoteCells':sum(len(ratings[k]) for k in vkeys),'publishedStatistics':4*len(vkeys),'checks':checked,'realZeroValid':sum(rs[k][2]==0 for k in vkeys),'blocking':hold,'nameOrScopeMapHold':inspected}
out.write_text(json.dumps({b:{c:v for (p,c),v in review.items() if p==b} for b in ['regional','plains','mountain']},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
for b in ['regional','plains','mountain']:
 q=[(c,v) for (p,c),v in review.items() if p==b and not v['alreadyPresent']]
 print(b,[(c,v['publishedVillageRows'],len(v['blocking']),len(v['nameOrScopeMapHold'])) for c,v in q])
 print('eligible evidence only',sum(v['publishedVillageRows'] for c,v in q if not v['blocking']),sum(v['publishedVoteCells'] for c,v in q if not v['blocking']))
