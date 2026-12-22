from pathlib import Path
import json,hashlib,sys,shutil
root=Path(sys.argv[1]);base=Path(__file__).parent
report=root/'reports/research-handoffs/20261222-2001-lienchiang-regional';report.mkdir(parents=True,exist_ok=True)
def read(f):return json.loads(Path(f).read_text())
def dump(f,x,indent=None):Path(f).write_text(json.dumps(x,ensure_ascii=False,indent=indent,separators=(',',':') if not indent else None)+'\n')
def sha(f):return hashlib.sha256(Path(f).read_bytes()).hexdigest()
g=read(base/'corrected-groups.json');p=read(base/'geometry-proof.json')
formal=read(root/'assets/history-legislative-2001.json');cid='legislative:2001:regional:连江县:连江县选举区'
cand=[]
for c in formal['candidacies']:
 if c['contest_id']!=cid:continue
 no=c['ballot_number'];nameO={'1':'曹原彰','2':'曹爾忠'}[no]
 cand.append(dict(id=c['candidacy_id'],number=no,name=c['candidate_name'],nameOfficial=nameO,party=c['party_name'],candidacyRef=c['candidacy_id'],officialElected=c['elected_official'],listBallot=False,districtCode='01',contestId=cid,gender=c['gender'],incumbent=c['incumbent_at_election']))
assert len(cand)==2;byNo={x['number']:x['id'] for x in cand};units=[];m={};comb={}
simplify=str.maketrans('壽復愛馬維橋樂','寿复爱马维桥乐')
for u in g:
 no=u['station'];k=str(no);z=p['groupScopes'][k];name=z['nameOfficial'];codes=z['codes'];station=f'{no:04d}';dept={'09007010':'001','09007020':'002','09007030':'003','09007040':'004'}[u['townCode']];uid='04:002:01:'+dept+':'+station
 row=dict(id=uid,county='连江县',countyOfficial='連江縣',countyCode='09007',town=u['town'],townOfficial=u['townOfficial'],townCode=u['townCode'],name=name.translate(simplify),nameOfficial=name,originalReportingName=u['nameOfficial'],originalDatabaseDept=u['originalDatabaseDept'],sourceCode=None,originalReportingCode=station,originalReportingKey=uid,districtCode='01',contestId=cid,unitType=u['unitType'],memberSourceCodes=[],statistics=u['statistics'],votes=[[byNo[n],v] for n,v in sorted(u['votes'].items())],sourceGrain='explicit_station_village_mapping',stationIds=[station],sourceRows=[no],stationEvidence=[{'id':station,'mappingSheetRow':no,'sourceFile':'https://client.matsu.idv.tw/literature/matsunews/2001_12.pdf#page=1','sourceDate':'2001-12-01','sourcePage':1,'printedVillageScope':u['nameOfficial']}],verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified')
 if row['unitType']=='village':
  row['historicalHouseholdVillageCode']=codes[0];row['historicalHouseholdVillageCodeEvidence']='2001當屆投票村；2004-01和2008-12 RIS同碼；2011-01歷史參考非當屆法定界'
  if p['geometry']['safeGroups'][k]:m[uid]=codes[0]
 else:
  row['historicalHouseholdMemberCodes']=codes
  if p['geometry']['safeGroups'][k]:comb[uid]=codes
 units.append(row)
assert len(m)==3 and len(comb)==5
version='atlas-segis-201101-2001-lienchiang-regional-corroborated';mf='assets/village-history/2011-01-01/09007-2001-legislative-reference.json'
srcurl='https://db.cec.gov.tw/static/elections/data/'
theme='ELC/L0/L1/dbf33acb7a3fdbef8add05a981734a75/'
prov=[]
for kind in ['tickets','profiles']:
 for level in ['T','D','L']:
  fn=f'{kind}-T.json' if level=='T' else f'2001-04002-{kind}-{level}.json'
  prov.append(dict(url=srcurl+kind+'/'+theme+level+'/04_002_00_000_0000.json',sha256=sha(base/fn),access='record',delivery='official_station_and_district' if level!='L' else 'official_village_scope_conflict_preserved'))
for url,hash_,delivery in [
 ('https://client.matsu.idv.tw/literature/matsunews/2001_12.pdf#page=1','c3dd00036e1ef19adea90410041c80a604c7311c16a5c36817a617a3deeffd4d','election_day_station_village_roster_printed'),
 ('https://www.taiwanvotes.tw/data/csv/%E5%8D%80%E5%9F%9F%E7%AB%8B%E5%A7%94_2001_%E9%80%A3%E6%B1%9F%E7%B8%A3.csv?v=20261222132123',sha(base/'tv-lienchiang.csv'),'TaiwanVotes_votes_9_groups_same_source_family'),
 ('https://raw.githubusercontent.com/chienjchienj/twCecData/041643590b26858796d512e18bac86c06d45df9d/%E7%AB%8B%E5%A7%94/%E7%AC%AC05%E5%B1%86%E7%AB%8B%E6%B3%95%E5%A7%94%E5%93%A1%E9%81%B8%E8%88%89.csv',sha(base/'2001-nccu-votes.csv'),'NCCU_public_mirror_votes_full_station_groups'),
 ('https://raw.githubusercontent.com/chienjchienj/twCecData/041643590b26858796d512e18bac86c06d45df9d/%E9%81%B8%E8%88%89%E6%A6%82%E6%B3%81%E8%A1%A8/%E7%AB%8B%E5%A7%94/%E7%AC%AC05%E5%B1%86%E7%AB%8B%E6%B3%95%E5%A7%94%E5%93%A1%E9%81%B8%E8%88%89.csv',sha(base/'2001-nccu-stats.csv'),'NCCU_public_mirror_stats_full_station_groups'),
 ('https://www.ris.gov.tw/documents/data/5/1/a66305e9-2179-45fa-a4a8-2e0120ec3faf.zip',sha(base/'ris2004.zip'),'RIS_2004-01'),
 ('https://www.ris.gov.tw/documents/data/5/1/ec0f6883-c6a0-4777-a092-88c0af672537.zip',sha(base/'ris2008.zip'),'RIS_2008-12'),
 ('https://raw.githubusercontent.com/Kaz9487/tw-election-atlas/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/10012/villages/09007.json',sha(base/'geo-2011-09007.json'),'2011_reference_not_legal_boundaries')]:
 prov.append(dict(url=url,sha256=hash_,access='record',delivery=delivery))
s=dict(schemaVersion=1,year=2001,nature='regular',electionDate='2001-12-01',office='legislative',ballot='regional',countyCode='09007',county='连江县',mapRenderable=False,boundaryVersion=None,historicalReferenceScope=dict(version=version,date='2011-01-01',unitCodes=m,combinedCodes=comb),candidates=cand,units=units,coverageScope='matsu2001_official_station_scope_corrected',coverage=dict(status='complete',includedOriginalUnits=9,excludedOriginalUnits=0,remainingTowns=[],individualVillages=3,combinedGroups=6,coveredVillages=22),provenance=prov,verification={'cec':{'status':'record','directOriginalCrosschecked':True,'villageLabelsConflictResolvedByPrintedStationScope':True},'taiwanvotes':{'status':'record','sameSourceFamilyAsCEC':True,'verifiedVotes':18,'completeScopes':8,'remainingLabelOmission':'中柳村未列樂華村；當屆紙本明確合報'},'nccu':{'status':'record','verifiedVotes':18,'verifiedStatistics':36,'scopeLabelIsRepresentativeOnly':True},'decision':'當屆紙本明列9所配置村，以逐所號及村組為鍵。中選會L層鄉別／村名錯位，逐所T層與政大、TaiwanVotes數值相同，按紙本修正後四鄉各票數和四統計以及縣級對帳完全一致。合報不拆票；2011歷史參考圖非投票日法定界。第4所因兩成員圖形重疊保持票表，不畫不完整組。'})
fn='assets/village-elections/2001-legislative-regional/09007.json';assert not (root/fn).exists()
dump(root/fn,s)
M=read(root/'assets/village-elections/manifest.json');d=next(x for x in M['datasets'] if x['id']=='2001-legislative-regional');assert len(d['counties'])==24
d['counties'].append(dict(code='09007',name='连江县',file=fn,units=9,villages=3,combined=6,unresolved=0,towns=4))
d['counties'].sort(key=lambda a:a['code']);d['unitCount']+=9;d['candidateVoteCells']+=18;d['coverage']['includedCounties']=25;d['coverage']['status']='partial';d['coverage']['scope']='25县市已有原始统计单元；个别乡镇、合报、历史边界及字段仍待核实。'
dump(root/'assets/village-elections/manifest.json',M)
G=read(root/'assets/village-geography.json');assert not any(x['version']==version for x in G['versions'])
h=sha(base/'reference.json');G['versions'].append(dict(version=version,date='2011-01-01',datePrecision='month',displayDate='2011-01（2001连江区域民代历史参考）',available=True,status='historical_reference',electionScope={'2001-12-01':{'legislative':['regional']}},countyFiles={'09007':mf},sha256=hashlib.sha256(h.encode()).hexdigest(),sha256Basis='sha256(concatenated lowercase SHA-256 of render files sorted by county code)',renderSHA256ByCounty={'09007':h},source=prov[-1]['url'],attribution='内政部 SEGIS 2011-01；Kaz9487/tw-election-atlas 转制；RIS历史名册且独立当届纸本投票村；历史参考非当届法定界',exactElectionDayBoundary=False,notes='3单村及5合报组完整且无有效参考图重叠；第4所两村历史参考图重叠，整组仅表。'))
dump(root/'assets/village-geography.json',G,2)
shutil.copyfile(base/'reference.json',root/mf)
for f in ['corrected-groups.json','geometry-proof.json','replay.py','render-lienchiang.py','materialize-lienchiang.py','tickets-T.json','profiles-T.json','2001-04002-tickets-D.json','2001-04002-profiles-D.json','2001-04002-tickets-L.json','2001-04002-profiles-L.json','nccu-lienchiang-extract.json','tv-lienchiang-extract.json','tv-lienchiang.csv','geo-2011-09007.json','ris2004.zip','ris2008.zip']:
 shutil.copyfile(base/f,report/f)
print('materialized 9 groups, 18 votes, 36 stats; 3 single/5 intact combined reference groups, one group held')
