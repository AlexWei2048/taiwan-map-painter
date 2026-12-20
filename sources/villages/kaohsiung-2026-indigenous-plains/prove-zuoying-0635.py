import csv,gzip,hashlib,json,re,sys,xlrd
from pathlib import Path
from bulletin import rows as notice_rows
H=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
j=lambda p:json.loads(Path(p).read_bytes())
checks={
'kh-official-stations.xls':'8470e1739da64e77b00e308355d1f55ac88cfa09e67e8e2da9275e17bc70c350',
'notice.ods':'cfad23cd734b34a4b90d694f26ac288548521a546c447ce37e47c28a99fbc469',
'scope03.json':'3cbec86ba6ed0bab22ecc0edc2ddc2e75ab743c569a40efe0d13ebe095cd862e',
'scope02.json':'9491dd0ee9422109aaf7856ba6c7725675357cf0f1aef665999b3c0b39bcc000',
'plains-twv.csv':'630a84a36449c2c803d190344f09f605ab495e7d81e1f6a780ff3b3fbfd9cd91',
'original-village-units.json.gz':'ac0298a3f01e76843d806616de15bf109da8730e320aa1f0493c52cf04d2eb7c'}
assert all(H(f)==h for f,h in checks.items())
t='左營區';official='廍後里';cid='council:64000:12';sid='0635'
def scope(n):
 result=[(d,v,s) for d in j('scope'+n+'.json')['depts'] for v in d['lis'] for s in v['tboxs'] if s['tboxNo']==sid]
 (d,v,s),=result
 assert d['deptCode']=='030' and v['liName']==s['ScopeLiName']==official
 return {k:s[k] for k in ['tboxNo','ScopeLiName']}
def textnum(x):return int(str(x).replace(',',''))
ods,=[r for r in notice_rows('notice.ods') if r['station']==sid]
assert ods['district']==t and ods['expandedRow']==701 and ods['columns'][5:8]==['平地/山地原住民',official,'全里']
book=xlrd.open_workbook('kh-official-stations.xls'); evidence=[]
for n,k in [(12,'03'),(13,'02')]:
 sh=book.sheet_by_name(f'第{n}選舉區')
 assert f'第{n}選舉區' in sh.cell_value(0,0)
 ix,=[i for i in range(5,sh.nrows) if str(sh.cell_value(i,2)).zfill(4)==sid]
 row=sh.row_values(ix);assert row[1]=='\ue02d後里';
 nearest=next(sh.cell_value(i,0) for i in range(ix,-1,-1) if sh.cell_value(i,0))
 assert nearest==t
 first=next(i for i,v in enumerate(sh.row_values(1)) if '有效票數' in str(v))
 votes={x.split('\n')[0]:textnum(v) for x,v in zip(sh.row_values(2)[3:first],row[3:first],strict=True)}
 stat={key:textnum(row[first+i]) for key,i in [('registered_voters',6),('ballots_cast',2),('valid_votes',0),('invalid_votes',1)]}
 assert (n==12 and ix+1==701 and votes=={'1':3,'2':0,'3':0} and list(stat.values())==[4,3,3,0]) or (n==13 and ix+1==444 and sum(votes.values())==sum(stat.values())==0)
 evidence.append(dict(contestId=f'council:64000:{n}',sheet=sh.name,excelRow=ix+1,rawLabel=row[1],candidateVotesByBallotNumber=votes,statistics=stat,cecScope=scope(k)))
u,=[r for r in json.loads(gzip.decompress(Path('original-village-units.json.gz').read_bytes())) if r['contestId']==cid and r['town']==t and r['rawVillageLabel']==official]
assert u['memberVillages']==[official] and u['mappedStationNumbers']==[sid] and u['mappedPrecinctStatistics']==evidence[0]['statistics'] and u['fullyMappedStatistics'] is None
lines=Path('plains-twv.csv').read_text(encoding='utf-8-sig').splitlines()
for c,n in u['candidateSource']['rows'].items():
 row=next(csv.reader([lines[n-1]]))
 assert row[2:6]==['高雄市',t,official,'高雄市第12選舉區'] and textnum(row[9])==u['candidateVotes'][c]
parent=json.load(open(sys.argv[1])); ids={r['ballot_number']:r['candidacy_id'] for r in parent['candidacies'] if r['contest_id']==cid}
votes={ids[k]:x for k,x in evidence[0]['candidateVotesByBallotNumber'].items()}
assert votes==u['candidateVotes']
result={ 'schemaVersion':1, 'status':'station_scope_rechecked_not_production', 'researchPR':803,'researchHead':'facf1fb060fdb848ecea84e56e612ff4a3b379ca','scope':{'electionDate':'2026-11-28','office':'council','ballot':'plains','contestId':cid,'countyCode':'64000','townOfficial':t,'townCecId':'030','station':sid,'scopeLabelOfficial':official,'wholeVillage':True}, 'sources':checks, 'officialAnnouncement':{'url':'https://web.cec.gov.tw/api/file/f32a6a13-5c30-4943-84b6-e88a99ea9047.ods','expandedRow':701,'explicitBallotTag':'平地/山地原住民','village':official,'neighborhoods':'全里'},'evidence':evidence,'linkedVoteAndStats':{'candidateVotes':votes,'statistics':u['mappedPrecinctStatistics'],'sourceRows':u['candidateSource']['rows']},'rule':'Only this exact contest, ballot, station, worksheet row and official same-ballot scope. No general glyph substitution, no cross-ballot borrowing, no exact boundary.'}
Path('zuoying0635-proof.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(result['linkedVoteAndStats'],ensure_ascii=False));print(json.dumps(evidence,ensure_ascii=False))
