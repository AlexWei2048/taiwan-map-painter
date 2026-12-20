import gzip,json,xlrd,re,unicodedata as U,hashlib
from pathlib import Path
from collections import Counter
import sys
root=Path(sys.argv[1])
n=lambda x:int(str(x).replace(',','').strip())
G=lambda p:json.loads(gzip.decompress(Path(p+'.json.gz').read_bytes()))
J=lambda p:json.loads((root/p).read_bytes())
N=lambda x:U.normalize('NFC',x).strip()
A=lambda town,ns:(town,tuple(sorted(N(x) for x in ns)))
cid='council:67000:13'
sh=xlrd.open_workbook('tn-xls.xls').sheet_by_name('第13選舉區')
assert '臺南市議會議員選舉第13選舉區' in sh.cell_value(0,0)
first=next(i for i,x in enumerate(sh.row_values(1)) if '有效票數' in str(x))
src={x['ballot_number']:x for x in J('assets/history-2026.json')['candidacies'] if x['contest_id']==cid}
cols=[]
for h in sh.row_values(2)[3:first]:
 o,name,party=h.split('\n');assert re.sub(r'[（）() ]','',N(name))==re.sub(r'[（）() ]','',N(src[o]['candidate_name_official'])),(name,src[o]['candidate_name_official'])
 cols.append(src[o]['candidacy_id'])
cols=tuple(cols); assert len(cols)==2
K=('registered_voters','ballots_cast','valid_votes','invalid_votes')
def st(a):
 w=list(map(n,a[:7])); assert w[0]+w[1]==w[2] and w[2]<=w[6]; return dict(zip(K,[w[6],w[2],w[0],w[1]]))
station_raw={r['station']:r for r in G('station-ballot-statistics') if r['contestId']==cid}
official={};town=None;last=None
for i in range(5,sh.nrows):
 t,v,sid,*data=sh.row_values(i)
 if not any([t,v,sid,*data]):continue
 if t:town=t;last=None;continue
 if not sid and not any(data) and v and last is not None:official[last]['labels'].append(v);official[last]['excelRows'].append(i+1);continue
 sid=sid.zfill(4);assert town and sid.isdecimal() and sid not in official
 z=dict(town=town,labels=[v],excelRows=[i+1],votes=dict(zip(cols,map(n,data[:len(cols)]),strict=True)),statistics=st(data[len(cols):]))
 assert z['statistics']==station_raw[sid]['statistics'] and z['town']==station_raw[sid]['town'],(sid,z,station_raw[sid])
 assert sum(z['votes'].values())==z['statistics']['valid_votes']
 official[sid]=z;last=sid
assert len(official)==len(station_raw)==1563
for k in cols:assert sum(z['votes'][k] for z in official.values())==next(x['votes'] for x in src.values() if x['candidacy_id']==k)
units=[x for x in G('original-village-units') if x['contestId']==cid]
base=J('assets/village-precincts/2026-council-reporting-67000-mountain-positive-originals.json')['units']; old={A(r['townOfficial'],r['originalMembers']):r for r in base}
assert len(base)==len(old)==125
oldStations={x['station'] for u in base for x in u['stationEvidence']}
verified=[];held=[];reused=[]
for u in units:
 if u['fullyMappedStatistics'] is None: continue
 idx=A(u['town'],u['memberVillages']);ids=u['mappedStationNumbers']
 origins=[official[sid] for sid in ids]
 assert all(o['town']==u['town'] for o in origins)
 votes={k:sum(r['votes'][k] for r in origins) for k in cols}
 stats={k:sum(r['statistics'][k] for r in origins) for k in K}
 names={N(x) for r in origins for label in r['labels'] for x in re.split(r'[、，,\n]+',label) if x.strip()}
 exact=names==set(idx[1])
 if idx in old and set(ids)&oldStations:
  v=old[idx]
  reused.append(dict(town=u['town'],members=u['memberVillages'],stations=ids,priorStations=[s['station'] for s in v['stationEvidence']],votesEqual=v['candidateVotesControlOnly']==votes==u['candidateVotes'],statsEqual=v['statisticsAfter']==stats==u['fullyMappedStatistics']))
  continue
 evidence=dict(town=u['town'],members=u['memberVillages'],stationRows={s:official[s]['excelRows'] for s in ids},officialWorkbookLabels=sorted(names),candidateVotes=votes,statistics=stats)
 if not exact or votes!=u['candidateVotes'] or stats!=u['fullyMappedStatistics'] or (idx in old or bool(set(ids)&oldStations)):
  held.append({**evidence,'nameExact':exact,'voteExact':votes==u['candidateVotes'],'statsExact':stats==u['fullyMappedStatistics'],'oldOverlap':idx in old or bool(set(ids)&oldStations)})
 else:verified.append(evidence)
scope0423=official['0423']
missing=[{k:u[k] for k in ['town','rawVillageLabel','memberVillages','sourceValidVotes','mappingStatus']} for u in units if u['fullyMappedStatistics'] is None and u['sourceValidVotes']]
out={'schemaVersion':1,'sourceWorkbookSha256':'e08697edf977cb6fadb77389332c78cff54d39b0d5a4b3dda2fa3cd29d559047','sourceArchiveSha256':'29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d','contestId':cid,'mountainStationRows':len(official),'rawOriginalUnits':len(units),'fullFourStatResearchUnits':sum(x['fullyMappedStatistics'] is not None for x in units),'groupsAlreadyOfficial':len(base),'verifiedDisjoint':verified,'held':held,'sameReportingScopeNeedsOverlapReview':reused,'positiveResearchRowsWithoutCompleteStatistics':missing,'station0423Worksheet':scope0423}
Path('tainan-798-mountain-workbook-screen.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
print({k:(len(v) if isinstance(v,list) else v) for k,v in out.items() if k not in ['station0423Worksheet']})
print('new disjoint valid',sum(q['statistics']['valid_votes'] for q in verified),'held examples',held[:6],'shared',reused,'0423',scope0423,'missing positives',missing[:20])
