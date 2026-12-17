import collections as C,gzip,hashlib,json,re
from pathlib import Path
import xlrd
B='edabac5bdec4aaf58ddab13709bce79eaa36bc01'
R='25b7ae503cfc557424194bf046707fe936aa8cfe'
P='assets/village-precincts/2026-council-reporting-67000-'
G='original_printed_reporting_unit_not_legal_village_mapping'
F='registered_voters ballots_cast valid_votes invalid_votes'.split()
sha=lambda b:hashlib.sha256(b).hexdigest()
shaf=lambda p:sha(Path(p).read_bytes())
J=lambda n:json.loads(Path(n).read_bytes())
def emit(name,obj,compact=False):
 Path(name).write_text(json.dumps(obj,ensure_ascii=False,**({'separators':(',',':')} if compact else {'indent':2}))+'\n')
def num(a):
 x=int(str(a).replace(',',''));assert x>=0
 return x
def group(u):
 return u['contestId'],u['townOfficial'],tuple(sorted(u['originalMembers']))
def keys(u):
 return {(u['contestId'],s['station']) for s in u['stationEvidence']}
X=J('candidate.json')
assert shaf('candidate.json')=='cf9e5956111bb4622938959810ea4e826df8317c0bb7843076b44943ccb552d7'
assert X['groups']==10 and X['fields']==40 and X['stationEvidenceRows']==20 and X['netNewVotes']==0
W=gzip.decompress(Path('official.xls.gz').read_bytes())
assert sha(W)==X['sources']['cec']['workbookSha256']=='e08697edf977cb6fadb77389332c78cff54d39b0d5a4b3dda2fa3cd29d559047'
book=xlrd.open_workbook(file_contents=W)
vh=J('history.json');m=J('current-villages.json')
assert all(not any(x['code']=='67000' for x in d['counties']) for d in m['datasets'] if d['id'] in ('2026-council-plains','2026-council-mountain'))
M=dict(schemaVersion=1,baselineMain=B,researchHead=R,researchPR=828,date='2026-11-28',office='council',grain=G,files=[],newVotes=0,newVillageMappings=0,newBoundaries=0)
Q=dict(schemaVersion=1,baselineMain=B,researchHead=R,researchPR=828,independentCandidateSha256=shaf('candidate.json'),sourceWorkbookSha256=sha(W),districts=[],newVotes=0,newVillageMappings=0,newBoundaries=0)
TOTAL=C.Counter()
for ballot,d,oldSuffix,nprev,nnew in [('plains',12,'plains-expanded',110,6),('mountain',13,'mountain-xigang-extension',121,4)]:
 cid=f'council:67000:{d}'; r=d
 contest=next(c for c in vh['contests'] if c['contest_id']==cid);roster={int(c['ballot_number']):c for c in vh['candidacies'] if c['contest_id']==cid}
 S=book.sheet_by_name(f'第{d}選舉區'); header={int(a[1]):i for i,e in enumerate(S.row_values(2)) if isinstance(e,str) and (a:=re.match(r'^(\d+)\n',e))}
 assert set(roster)=={1,2}==set(header)
 formula={k:i for k,i in zip(F,(11,7,5,6))}
 old=J('current-'+ballot+'.json');oldsha=shaf('current-'+ballot+'.json')
 assert oldsha==X['fingerprints']['current-'+ballot+'.json']==shaf('live-'+ballot+'.json')
 assert len(old['units'])==nprev
 formal={i['station']:i for i in J(ballot+'.json')['stations'] if i['contestId']==cid}
 assert shaf(ballot+'.json')==X['fingerprints'][ballot+'.json']==shaf('live-station-'+ballot+'.json')
 town=None; previous=None; raw={}
 for i in range(4,S.nrows):
  a=S.row_values(i)
  if a[0]: town=a[0];previous=None
  if town and re.fullmatch(r'\d{1,4}',str(a[2])):
   no=str(a[2]).zfill(4);assert no not in raw
   st={k:num(a[j]) for k,j in formula.items()}
   vs={roster[n]['candidacy_id']:num(a[j]) for n,j in header.items()}
   assert sum(vs.values())==st['valid_votes']
   assert st['valid_votes']+st['invalid_votes']==st['ballots_cast']<=st['registered_voters']
   previous=dict(town=town,rows=[i+1],labels=[a[1]],votes=vs,statistics=st)
   raw[no]=previous
  elif a[2]:previous=None
  elif a[1] and previous is not None:previous['rows'].append(i+1);previous['labels'].append(a[1])
 assert set(raw)==set(formal) and len(raw)==1563
 total=C.Counter();tv=C.Counter()
 for no,a in raw.items():
  f=formal[no];assert f['unitId'] is None
  assert (a['town'],a['rows'],''.join(a['labels']),a['votes'],a['statistics'])==(f['townOfficial'],[f['sourceRow']]+f['continuationRows'],f['originalVillageLabel'],{v[0]:v[2] for v in f['votes']},f['statistics']),no
  total.update(a['statistics']);tv.update(a['votes'])
 assert dict(total)=={k:contest[k] for k in F}
 assert dict(tv)=={c['candidacy_id']:c['votes'] for c in roster.values()}
 known={group(u) for u in old['units']};used=set().union(*(keys(u) for u in old['units']))
 out=[];delta=C.Counter()
 for c in X['units']:
  if c['ballot']!=ballot:continue
  assert c['scopeStatus']==G and c['unitId'] is None and c['mappingNotProposed'] and c['boundaryNotProposed']
  assert len(c['rawOriginalMembers'])==len(c['originalMembers'])==1
  assert group(c) not in known and keys(c).isdisjoint(used)
  known.add(group(c)); used.update(keys(c))
  exact={no for no,o in raw.items() if o['town']==c['townOfficial'] and o['labels']==c['rawOriginalMembers']}
  assert exact=={e['station'] for e in c['stationEvidence']}
  rs=C.Counter();rv=C.Counter()
  for e in c['stationEvidence']:
   a=raw[e['station']];assert (a['labels'],a['rows'],S.name)==(e['originalLabelLines'],e['rows'],e['sheet'])
   rs.update(a['statistics']);rv.update(a['votes'])
  assert c['statisticsAfter']==dict(rs)==c['priorReferenceScopeStatistics'] and c['candidateVotesControlOnly']==dict(rv)
  assert rs['registered_voters']>0 and rs['valid_votes']>0
  u={k:c[k] for k in ('taskId','ballot','contestId','townOfficial','electionDate','countyCode','office','originalMembers','rawOriginalMembers','statisticsAfter','candidateVotesControlOnly','stationEvidence','taiwanVotesCsvRows','unitId','mappingNotProposed','boundaryNotProposed','scopeStatus')}
  u.update(nature='regular',sourceArchiveSha256=X['sources']['cec']['zipSha256'],workbookSha256=sha(W),scopeType='original_single_village_reporting_unit',priorReferenceScopeStatistics=dict(rs),priorPartialStatistics=None,fullyMappedStatisticsBefore=None,targetFields=F,researchPR=828,researchHead=R)
  u['reportingKey']=sha(json.dumps([cid,c['townOfficial'],c['originalMembers'],sorted(exact)],ensure_ascii=False).encode())[:24]
  out.append(u)
  delta.update(rows=1,statisticsFields=4,stationRows=len(exact),controls=len(rv),zero=0,combined=0,noPriorPartial=1)
 assert len(out)==nnew
 local=ballot+'-positive.json'
 emit(local,{**old,'units':old['units']+out},True)
 M['files'].append(dict(countyCode='67000',ballot=ballot,baseFile=P+oldSuffix+'.json',baseSha256=oldsha,file=P+ballot+'-positive-originals.json',sha256=shaf(local),oldRows=nprev,addedRows=nnew,newRows=nprev+nnew,controlFile='assets/village-precincts/2026-council-'+ballot+'.json',controlSha256=shaf(ballot+'.json'),counts=dict(delta)))
 Q['districts'].append(dict(ballot=ballot,contestId=cid,officialStationRows=len(raw),districtStatistics=dict(total),districtVotes=dict(tv),added=out));TOTAL.update(delta)
assert dict(TOTAL)==dict(rows=10,statisticsFields=40,stationRows=20,controls=20,zero=0,combined=0,noPriorPartial=10)
Q['counts']=dict(TOTAL)
emit('receipt.json',Q)
M.update(totals=dict(TOTAL),receipt=dict(file='sources/villages/2026-tainan-828-positive-originals-replay.json',sha256=shaf('receipt.json')))
emit('manifest.json',M)
print(json.dumps({'districts':[{k:v for k,v in d.items() if k!='added'} for d in Q['districts']],'counts':M['totals'],'outputs':[f['sha256'] for f in M['files']]}))
