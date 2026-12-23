from pathlib import Path
import json,gzip,re,subprocess
from collections import defaultdict,Counter
from hashlib import sha256
J=lambda f:json.loads(gzip.decompress(Path(f).read_bytes()) if f.endswith('.gz') else Path(f).read_bytes())
for f,r in J('sources.json').items():assert r['sha256']==sha256(Path(f).read_bytes()).hexdigest(),f
K='registered_voters ballots_cast valid_votes invalid_votes'.split()
m=J('history-2026.json');check={c['contest_id']:c for c in m['contests']}
def norm(s):return re.sub(r'\s','',s or '')
allout=[];remaining=[];metrics=[];audit=[]
pdf=subprocess.check_output(['pdftotext','-layout','hc-initial.pdf','-']).decode().split('\f')
for d in (12,13,14):
 cid=f'council:10004:{d}'
 st=J(f'd{d}-station-evidence.json.gz');orig=J(f'd{d}-taiwanvotes-original-village-units.json.gz')
 assert st['pollingDate']=='2026-11-28' and st['contestId']==cid and st['county']==[check[cid][k] for k in K]
 bind={c['number']:c['candidateId'] for c in st['candidates']}
 fields=lambda r:dict(zip(K,r))
 bytown=defaultdict(list);groups=defaultdict(list);holds=set();where={}
 for r in orig:
  key=(r['town'],tuple(sorted(r['villages'])))
  assert key not in where and r['statistics'] is None
  where[key]=r
 for r in st['stations']:
  a,b,c,i=r['statistics'];assert a>=b==c+i
  t=r['town'];s=r['station'];bytown[t].append(r)
  if not a:
   assert b==c==i==0
   continue
  cv={bind[x[1]]:int(x[4].replace(',','')) for x in r['candidateVotes']}
  assert len(cv)==len(bind) and sum(cv.values())==c
  origN=r['originalNotice'];noticePage=origN['page']
  online=r['official0310004' if d==12 else 'official0210004']
  if (not r['status'].startswith('candidate_')) or not online:
   holds.add(t);continue
  village=tuple(sorted({x['liName'] for x in online if '不含' not in x['scope']}))
  # Preserve whole original combined scopes; never guess a join from candidate arithmetic.
  if (t,village) not in where:
   holds.add(t);continue
  for v in village:
   assert norm(v) in norm(origN['nativeVillage']),(d,s,v,origN)
  # The official source page must contain the station, not only the venue name.
  assert 1<=noticePage<=len(pdf) and s in pdf[noticePage-1],(d,s,noticePage)
  groups[t,village].append(dict(station=s,statistics=fields(r['statistics']),candidateVotes=cv,initialNoticePage=noticePage,officialPublishedVillageScopes=online))
 candidatesByTown={t['town']:{bind[str(i+1)]:v for i,v in enumerate(t['candidateVotes'])} for t in st['towns']}
 def agg(rr,k):
  z=Counter()
  for r in rr:z.update(r[k])
  return dict(z)
 closed=[];out=[]
 for t in sorted(bytown):
  official=[sum(r['statistics'][i] for r in bytown[t]) for i in range(len(K))]
  a,=[x for x in st['towns'] if x['town']==t]
  assert official==a['statistics'],(cid,t,a)
  keys=[k for k in where if k[0]==t]
  matched=[]; mismatches=[]
  for key in keys:
   r=where[key];rr=groups[key];v={q['candidateId']:q['votes'] for q in r['votes']}
   v2=agg(rr,'candidateVotes')
   if not rr and any(v.values()) or rr and v!=v2:mismatches.append(r['originalLabel'])
   if rr and v==v2:matched.append(dict(contestId=cid,electionDate='2026-11-28',countyCode='10004',office='council',electorate=st['electorate'],town=t,townCode=r['townCode'],unit='village' if len(key[1])==1 else 'combined_villages',originalLabel=r['originalLabel'],members=list(key[1]),referenceMapIds=r['referenceMapIds'],statistics=agg(rr,'statistics'),candidateVotes=v,stations=rr,scopeStatus='proposed_dual_scope_and_complete_town_reconciliation_amendment_attachment_not_verified'))
  if t not in holds and not mismatches and matched:
   assert {k:agg(matched,'statistics')[k] for k in K}==fields(official)
   assert agg(matched,'candidateVotes')==candidatesByTown[t]
   closed.append(t);out+=matched
  else:
   remaining.append(dict(contestId=cid,town=t,missingOrDifferentCandidateUnits=mismatches,stillHasUnassignedRegisteredStations=t in holds,matchedButHeldUnitCount=len(matched)))
  audit.append(dict(contestId=cid,town=t,statistics=fields(official),candidateVotes=candidatesByTown[t],status='reconciled' if t in closed else 'held'))
 allout+=out
 metrics.append(dict(contestId=cid,completeTowns=closed,villageUnits=len(out),stations=sum(len(r['stations']) for r in out),statistics=agg(out,'statistics'),candidateCells=sum(len(r['candidateVotes']) for r in out),initialAndPublishedAgreement=True,November19CorrectionAttachmentIdentified=False))
p=Path('out');p.mkdir(exist_ok=True)
for k,v in [('metrics.json',metrics),('reviewable-village-statistics.json.gz',allout),('held-town-groups.json',remaining),('upper-reconciliation.json',audit)]:
 b=(json.dumps(v,ensure_ascii=False,separators=(',',':'))+'\n').encode()
 (p/k).write_bytes(gzip.compress(b,mtime=0) if k.endswith('.gz') else b)
print(json.dumps(metrics,ensure_ascii=False))
