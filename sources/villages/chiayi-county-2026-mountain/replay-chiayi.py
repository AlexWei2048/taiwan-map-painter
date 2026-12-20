import gzip,json,xlrd,re,unicodedata as U,hashlib
from collections import defaultdict
from pathlib import Path
import sys
root=Path(sys.argv[1]);R=lambda f:json.load(gzip.open(f));J=lambda f:json.loads((root/f).read_bytes())
W='chiayi.xls';H=hashlib.sha256(Path(W).read_bytes()).hexdigest()
S=xlrd.open_workbook(W).sheet_by_name('第7選舉區')
CID='council:10010:07';CN=CID+':001'
i=lambda a:int(str(a).strip().replace(',',''))
K=('registered_voters','ballots_cast','valid_votes','invalid_votes')
N=lambda x: U.normalize('NFC',x.strip())
def members(aa):return tuple(sorted({N(y) for a in aa for y in re.split(r'[、，,\n]+',a) if y.strip()}))
def values(x):
 v,valid,bad,ballot,_,_,_,registered=map(i,x[3:11]);assert v==valid and valid+bad==ballot<=registered;return v,dict(zip(K,[registered,ballot,valid,bad]))
assert '武清山' in S.cell_value(2,3)
archived={r['station']:r for r in R('station-returns.json.gz')}
current={r['station']:r for r in J('assets/village-precincts/2026-council-mountain-10010.json')['stations'] if r['contestId']==CID}
official={};town=None;last=None;parents={}
for row in range(5,S.nrows):
 x=S.row_values(row);t,label,station=x[:3]
 if not any(x):continue
 if t:town=t;parents[t]=values(x);last=None;continue
 if not station and label and not any(x[3:]): official[last]['labels'].append(label);official[last]['rows'].append(row+1);continue
 station=station.zfill(4);assert station.isdecimal() and station not in official and town
 v,stats=values(x)
 a=archived[station];m=current[station]
 assert a['town']==town==m['townOfficial'] and a['statistics']==stats==m['statistics']
 assert m['votes'][0][0]==CN and m['votes'][0][2]==v
 if a['candidateVotes'] is not None: assert a['candidateVotes']=={CN:v}
 official[station]={'town':town,'labels':[label],'rows':[row+1],'v':v,'statistics':stats,'scope':a['scopeState']};last=station
assert len(official)==len(current)==len(archived)==540
for t,(v,s) in parents.items():
 batch=[x for x in official.values() if x['town']==t]
 assert v==sum(x['v'] for x in batch) and s=={k:sum(x['statistics'][k] for x in batch) for k in K}
parent=J('assets/history-2026.json');d=next(x for x in parent['contests'] if x['contest_id']==CID);c=next(x for x in parent['candidacies'] if x['contest_id']==CID)
assert c['candidate_name_official']=='武清山' and c['votes']==sum(x['v'] for x in official.values())
assert all(d[k]==sum(x['statistics'][k] for x in official.values()) for k in K)
files=['assets/village-precincts/2026-council-reporting-10010-mountain'+s+'.json' for s in ('','-762-772-original')]
old=[q for f in files for q in J(f)['units']]
def covered(t,ms,ids):return any((r['townOfficial']==t and set(r['originalMembers'])&set(ms)) or any(e['station'] in ids for e in r['stationEvidence']) for r in old)
verified=[];overlaps=[];held=[];whole=[]
for u in R('partial-village-units.json.gz'):
 ids=u['stationNumbers'];ms=members([v['village'] for v in u['villageMembers']]); t=u['town']; oo=[official[z] for z in ids];vs={CN:sum(z['v'] for z in oo)}; stats={k:sum(z['statistics'][k] for z in oo) for k in K}
 exact=all(z['town']==t for z in oo) and members([a for z in oo for a in z['labels']])==ms and vs==u['candidateVotes'] and stats==u['statistics']
 z=dict(town=t,members=ms,stationRows={n:official[n]['rows'] for n in ids},candidateVotes=vs,statistics=stats,exact=exact,coverage=u['coverage'],comparison=u['taiwanvotesSameLabelComparison'],scopeEvidence={n:official[n]['scope'] for n in ids})
 if covered(t,ms,ids):overlaps.append(z)
 elif not exact or u['taiwanvotesSameLabelComparison']=='same_label_different_value_or_coverage':held.append(z)
 else:
  verified.append(z)
  if u['coverage']=='reviewed_original_unit':whole.append(z)
print('verified',len(verified),'reviewed',len(whole),'overlaps',len(overlaps),'held',len(held),'strict valid',sum(z['statistics']['valid_votes'] for z in whole))
print('whole',[(z['town'],z['members'],z['statistics']['valid_votes']) for z in whole])
print('all eligible combined',sum(len(z['members'])>1 for z in verified),'town controls',len(parents),'total',c['votes'])
out={'schemaVersion':1,'researchPR':772,'fixedHead':'837dec817c4afcef8958ad6adcda6f5097ac3f2b','sourceUrl':'https://vote.cec.gov.tw/home/assets/all.zip','workbookSha256':H,'archiveSha256':hashlib.sha256(Path('all.zip').read_bytes()).hexdigest(),'contestId':CID,'stationRows':len(official),'townControls':len(parents),'countyCandidateVotes':c['votes'],'archiveFiles':files,'archiveScopes':len(old),'verifiedDisjoint':verified,'strictWholeScope':whole,'retainedArchiveOverlap':len(overlaps),'held':held,'scopeConflictStations':[{'station':n,'reason':z['scope'],'validVotes':z['v']} for n,z in official.items() if z['scope'] in ('two_official_scopes_conflict','online_scope_bulletin_lacks_mountain_entry')]}
Path('chiayi-772-replay.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
