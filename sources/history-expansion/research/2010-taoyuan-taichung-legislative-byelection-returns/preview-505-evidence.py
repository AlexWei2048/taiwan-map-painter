#!/usr/bin/env python3
"""Build a metadata-only preview. Never modifies input files. See ARCHIVE-INTAKE.md."""
import csv, hashlib,json,sys
from pathlib import Path
from collections import Counter
assert len(sys.argv)==8, 'usage: script station.csv formal.json live.json gazette.json archived.json archived-live.json output.json'
csv_path,formal,live,mirror,archive,live_archive,out=[Path(p) for p in sys.argv[1:]]
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def read(p):return json.loads(p.read_bytes())
def uniq(items):
 d={}
 for k,v in items:
  assert k not in d,k
  d[k]=v
 return d
def vote(r,k):return r[k] if isinstance(r[k],int) or r[k] is None else (None if r[k]=='' else int(r[k]))
assert sha(formal)==sha(live) and sha(archive)==sha(live_archive)
base=uniq((r['id'],r) for r in read(formal)['contests'])
mir=read(mirror)
rep=read(archive)
assert rep['researchPR']==314 and rep['researchHead']=='b36a3e6d47f6bb49211faf6bb27e397c24fd85aa'
nums=('valid','invalid','cast','issued_not_cast','issued','unused','registered')
fields=('vote_1','vote_2','vote_3','vote_4',*nums)
with csv_path.open(newline='',encoding='utf-8') as f:
 org=uniq(((r['contest_id'],int(r['station'])),r) for r in csv.DictReader(f))
published=uniq(((r['contest_id'],r['station']),r) for r in rep['stations'])
assert set(org)==set(published) and len(org)==505
for k,r in org.items():
 q=published[k]
 assert [vote(r,c) for c in fields]==[q[c] for c in fields],k
 assert (r['town'],r['village'],int(r['pdf_page']),float(r['turnout_pct']))==(q['town'],q['village'],q['pdf_page'],q['turnout_pct']),k
 assert sum(vote(r,c) for c in fields[:4] if vote(r,c) is not None)==q['valid']
 assert q['valid']+q['invalid']==q['cast'] and q['cast']+q['issued_not_cast']==q['issued'] and q['issued']+q['unused']==q['registered']
pdfs={
 'by:legislative:2010-01-09:桃園县:2':('bf2ad3fb-c7b3-4f00-bba5-6d6019a6910b','c5e1550eb18d6682a5ebfc2bbab2aece42719d075f31744b33069e6e16d0661e',77,82),
 'by:legislative:2010-01-09:台中县:3':('88cfa0a3-5e66-4f94-be57-c053a3a33b77','c230aad44e40869ab6197dd7b298bd9bc345a68711d266f9dbe60e7d987dc625',1,8),
 'by:legislative:2010-02-27:桃園县:3':('bf2ad3fb-c7b3-4f00-bba5-6d6019a6910b','c5e1550eb18d6682a5ebfc2bbab2aece42719d075f31744b33069e6e16d0661e',193,197),
}
source_path='reports/research-handoffs/20261207-2010-byelection-505-returns-acceptance.json'
items=[]
for cid,(uid,digest,lo,hi) in pdfs.items():
 r=base[cid]; m=mir[cid]
 assert r['nature']=='by-election' and r['office']=='legislative' and r['electorate']=='regional'
 assert 'precinctReturnEvidence' not in r and 'precinctReturnEvidence' not in m, cid
 assert all(r[x]==m[x] for x in ['candidates','turnout','town_results','legal_scope_evidence'])
 q=[t for (i,s),t in published.items() if i==cid]
 assert sorted(t['station'] for t in q)==list(range(1,len(q)+1))
 assert {t['pdf_page'] for t in q}==set(range(lo,hi+1))
 tx={t['name']:t for t in r['town_results']}
 assert {t['town'] for t in q}==set(tx)
 def reconcile(rr,p):
  cts=sorted(rr['candidates'],key=lambda x:x['number'])
  assert [x['number'] for x in cts]==list(range(1,len(cts)+1))
  for c in cts: assert sum(pv['vote_'+str(c['number'])] for pv in p)==c['votes']
  for k,x in [('electorate','registered'),('ballots','cast'),('valid','valid'),('invalid','invalid')]:
   assert sum(pv[x] for pv in p)==rr['turnout'][k]
  return len(cts)
 n=reconcile(r,q)
 for t,a in tx.items():reconcile(a,[pv for pv in q if pv['town']==t])
 v={(t['town'],t['village']) for t in q}
 scope=r['legal_scope_evidence']
 if scope.get('partialCity'):
  assert {name for town,name in v if town==scope['partialCity']}==set(scope['partialVillages'])
 summary=dict(precincts=len(q),candidateVoteCells=len(q)*n,turnoutCells=len(q)*4,townParents=len(tx),printedScopeGroups=len(v))
 values={"source":f"https://web.cec.gov.tw/api/file/{uid}.pdf#page={lo}","sourceSha256":digest,"precinctCount":len(q),
    "totals":{**{k:r['turnout'][k] for k in ('electorate','ballots','valid','invalid')}, "candidateVotes":[c['votes'] for c in sorted(r['candidates'],key=lambda x:x['number'])]},
    "evidenceReport":source_path,"researchPR":314,"evidenceLevel":"official-text-total-checked-research-transcription-reconciled",
    "review":f"用全场ID在已公开档案提取；官方PDF {lo}–{hi}页。保持原列里名，未生成村里键、边界或新票表。"}
 items.append({"contestId":cid,"taskReference":"village:"+cid,"status":"reference-wiring-review-only","counts":summary,
   "noticeTextAlreadyPresent":True,"matchingExistingPublicStationRows":len(q),"proposal":{"key":"precinctReturnEvidence","expected":"missing-key-not-null",
   "targets":["assets/history-by-elections.json","sources/history-by-election-gazette-returns.json"],"value":values}})
out.write_text(json.dumps({"status":"research-preview-not-production","publicArchiveAlreadyContainsAllRows":True,
 "newPublishedVotes":0,"newPublishedStatistics":0,"newVillageKeysOrBoundaries":0,"formalAndActualPagesSha256":sha(formal),"archiveMainAndPagesSha256":sha(archive),"items":items},ensure_ascii=False,indent=2)+"\n")
