"""Build nonoverlapping Changhua original reporting downloads; no legal geography."""
import json,gzip,hashlib,sys,collections,re,unicodedata
from pathlib import Path
before=Path(sys.argv[1]); proof=Path(sys.argv[2]); root=Path(sys.argv[3]); raw=Path(sys.argv[4])
FIELDS=('registered_voters','ballots_cast','valid_votes','invalid_votes')
HEAD='edef440e629fae524a5ecfd80d02a526f4b1b07e'
BASE='50659e4fd968a9dbe378d0c3a5a08fecbd68f9ec'
ARCHIVE='sources/villages/2026-changhua-783-intake-station-evidence.json.gz'
GRAIN='original_printed_reporting_unit_not_legal_village_mapping'
PREFIX='assets/village-precincts/2026-council-reporting-'
out=json.load(gzip.open(proof/'changhua-admission-preflight.json.gz','rt'))['ballots']
approved={(u['electorate'],u['station']):u for u in json.load(gzip.open(proof/'chstations.gz','rt'))}
assert len(approved)==2174
def blob(x):return json.dumps(x,ensure_ascii=False,separators=(',',':'))
def norm(v):return unicodedata.normalize('NFC',v).strip().replace('台','臺')
def k(t,ns):return norm(t),tuple(sorted(map(norm,ns)))
def names(x):return [w.strip() for w in re.split('[、，,\n]+',x) if w.strip()]
def write(p,x):
 p=root/p;p.parent.mkdir(parents=True,exist_ok=True);p.write_text(blob(x)+'\n');return hashlib.sha256(p.read_bytes()).hexdigest()
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
manifest=dict(schemaVersion=1,baselineMain=BASE,researchPR=783,researchHead=HEAD,date='2026-11-28',office='council',grain=GRAIN,archive=dict(file=ARCHIVE,sha256=sha(proof/'chstations.gz')),independentPreflight='3b22e3f0e44cfab45d0478646b3c46e335ef114c',heldNoticeScope=[],newVotes=0,newVillageMappings=0,newBoundaries=0,files=[])
for ballot,oldname,nc,dist,n in [('plains','ch-p.json',243,'09',''),('mountain','ch-m.json',330,'10','-expanded')]:
 oldfile=before/oldname
 prev=json.load(open(oldfile)); original=prev['units']
 taken={s['station'] for u in original for s in u['stationEvidence']}
 prior_keys={k(u['townOfficial'],u['originalMembers']) for u in original}
 ctl=raw/('ctrl-'+ballot+'.json')
 official={x['station']:x for x in json.load(open(ctl))['stations'] if x['countyCode']=='10007'}
 assert len(official)==1087
 urows=[];c=collections.Counter()
 for u in out[ballot]['strictCandidates']:
  town=u['town'];members=u['members']; key=k(town,members)
  assert key not in prior_keys
  prior_keys.add(key);ids=u['stations']
  assert len(set(ids))==len(ids) and not (set(ids)&taken)
  taken.update(ids)
  v=collections.Counter();s=collections.Counter();w=[];ports=set();notices=set()
  for n0 in ids:
   z=official[n0];p=approved[ballot,n0];assert z['unitId'] is None
   assert norm(z['townOfficial'])==norm(p['town'])==key[0]
   assert p['scopeStatus']=='explicit_scope_matches_original_unit'
   assert z['statistics']==p['statistics']
   for f in FIELDS:s[f]+=z['statistics'][f]
   for q,_,val,*_ in z['votes']: v[q]+=val
   labels=names(z['originalVillageLabel']);ports.update(map(norm,labels))
   notices.update(map(norm,p['evidenceOnlyScopeVillages']))
   w.append(dict(station=n0,sheet=z['sourceSheet'],rows=[z['sourceRow'],*z['continuationRows']],originalLabelLines=labels,noticePage=p['source']['noticePdfPage'],noticeSheet=p['source']['noticeSheet'],noticeRow=p['source']['noticeAnchorWorksheetRow']))
  if ports!=notices:
   assert ballot=='mountain' and ids==['0247'] and town=='芬園鄉' and ports=={'同安村','中崙村','大竹村'} and notices=={'中崙村','大竹村'}
   manifest['heldNoticeScope'].append(dict(ballot=ballot,stations=ids,town=town,workbookMembers=sorted(ports),noticeMembers=sorted(notices),reason='cross_source_original_unit_member_difference_no_allocation'))
   continue
  assert ports==notices==set(key[1]);assert dict(v)==u['candidateVotes'] and dict(s)==u['statistics']
  cid='council:10007:'+dist
  r=dict(reportingKey=hashlib.sha256(blob(['2026-11-28',cid,town,sorted(members)]).encode()).hexdigest()[:24],nature='regular',office='council',electionDate='2026-11-28',countyCode='10007',ballot=ballot,contestId=cid,townOfficial=town,originalMembers=members,scopeStatus=GRAIN,originalScope=('village' if len(members)==1 else 'combined'),mappingNotProposed=True,boundaryNotProposed=True,unitId=None,priorPartialStatistics=None,fullyMappedStatisticsBefore=None,researchPR=783,researchHead=HEAD,taskId='village:2026-council-'+ballot+':10007',stationEvidence=w,statisticsAfter=dict(s),candidateVotesControlOnly=dict(v))
  urows.append(r);c.update(dict(rows=1,statisticsFields=4,stationRows=len(ids),controls=len(v),zero=int(s['registered_voters']==0),combined=int(len(members)>1),noPriorPartial=1))
 assert len(urows)==nc
 oldpath=PREFIX+'10007-'+ballot+n+'.json';newpath=PREFIX+'10007-'+ballot+'-783-positive-expanded.json'
 manifest['files'].append(dict(countyCode='10007',ballot=ballot,baseFile=oldpath,baseSha256=sha(oldfile),file=newpath,sha256=write(newpath,{**prev,'units':original+urows}),oldRows=len(original),counts=dict(c),controlFile='assets/village-precincts/2026-council-'+ballot+'.json',controlSha256=sha(ctl)))
assert len(manifest['heldNoticeScope'])==1
write(PREFIX+'extension-783-positive.json',manifest)
print(manifest)
