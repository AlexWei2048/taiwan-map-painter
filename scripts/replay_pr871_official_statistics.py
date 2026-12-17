import json, hashlib, sys, re, zipfile
from pathlib import Path
import xlrd
BASE='598da9823883e0f59ec00f0fdaafa12e08406841'
HEAD='72b3a5db735842fda9ac050935609de9c435300e'
ZIP='29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d'
ND='9eee194b910350b9d65fb466937d35db4dd67fab7dc1797f9f1c7f0981c00552'
ROOT=Path(sys.argv[1]); source=Path(sys.argv[2]); nd=Path(sys.argv[3])
load=lambda p:json.loads(Path(p).read_bytes())
sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha(source.read_bytes())==ZIP and sha(nd.read_bytes())==ND
z=zipfile.ZipFile(source)
public=ROOT/'assets/village-precincts'
formal={b:load(public/f'2026-council-{b}.json')['stations'] for b in ('plains','mountain')}
published=[load(p) for p in public.glob('2026-council-reporting-*.json')]
by_book={}
scope=lambda s:[x.strip() for x in re.split(r'[、，,\n]',s) if x.strip()]
B={'66000':15,'67000':12,'64000':12,'10007':9}
out={'schemaVersion':1,'researchPR':871,'researchHead':HEAD,'baselineMain':BASE,'date':'2026-11-28','office':'council','grain':'original_printed_reporting_unit_not_legal_village_mapping','sourceArchive':{'url':'https://vote.cec.gov.tw/home/assets/all.zip','sha256':ZIP},'researchRecordsSha256':ND,'newVotes':0,'newVillageMappings':0,'newBoundaries':0,'additions':[],'sameValueEvidence':[]}
stat=['valid_votes','invalid_votes','ballots_cast','registered_voters']
n=0
for q in map(json.loads,nd.read_text().splitlines()):
 if q['status'] not in ['candidate_reconciled_original_unit_review','candidate_reconciled_partial_replacement_review']: continue
 contest=q['contestId']; _,c,d=contest.split(':'); b='plains' if int(d)==B[c] else 'mountain'
 town=q['town']; members=q['normalizedLabels']; raw=q['rawLabels']; aliases=set(raw+members)
 assert len(members)==len(raw)==1
 if c not in by_book:
  f,=[f for f in z.namelist() if f'縣表3-2-{c}' in f]
  data=z.read(f); by_book[c]=(f,sha(data),xlrd.open_workbook(file_contents=data))
 f,h,work=by_book[c]
 sts=[x for x in formal[b] if x['contestId']==contest and x['countyCode']==c and x['townOfficial']==town]
 assert all(not(set(scope(x['originalVillageLabel']))&aliases) or len(scope(x['originalVillageLabel']))==1 or x['statistics']['registered_voters']==0 for x in sts)
 exact={x['station']:x for x in sts if set(scope(x['originalVillageLabel'])).issubset(aliases) and len(scope(x['originalVillageLabel']))==1}
 assert set(exact)=={x['station'] for x in q['worksheetSources']}
 assert all(x['unitId'] is None for x in exact.values())
 for p in published:
  for u in p.get('units',[]):
   if u.get('contestId')==contest:
    assert not (set(exact)&{r['station'] for r in u.get('stationEvidence',[])})
    assert u.get('townOfficial')!=town or not (set(u.get('originalMembers',[]))&aliases)
 mapped=ROOT/f'assets/village-elections/2026-council-{b}/{c}.json'
 if mapped.exists():
  codes={str(x['liCode']).zfill(3) for x in q['cecDirectory']}
  for u in load(mapped)['units']:
   if u['contestId']!=contest:continue
   assert not set(u.get('stationIds',[]))&exact.keys()
   if u.get('townOfficial')==town:
    assert not {u.get('nameOfficial'),u.get('name')}&aliases
    assert str(u.get('cecVillageId')).zfill(3) not in codes
 sums=dict.fromkeys(stat,0); cn={}; ballot={}
 for e in q['worksheetSources']:
  p=exact[e['station']]; sheet=work.sheet_by_name(e['worksheet']); i=e['excelRows'][0]-1
  assert p['sourceSheet']==e['worksheet'] and [p['sourceRow'],*p['continuationRows']]==e['excelRows']
  rr=sheet.row_values(i)
  assert str(int(rr[2]))==str(int(e['station']))
  assert [sheet.cell_value(j-1,1).strip() for j in e['excelRows']]==e['originalLabelLines']
  j=i
  while not sheet.cell_value(j,0):j-=1
  assert sheet.cell_value(j,0).strip()==town
  number=lambda v:int(str(v).replace(',',''))
  data={k:number(rr[ix]) for k,ix in zip(stat,(-8,-7,-6,-2))}
  assert data==p['statistics']
  for k in stat:sums[k]+=data[k]
  for cid,num,val,col in p['votes']:
   assert len(col)==1 and number(rr[ord(col)-65])==val
   cn[cid]=cn.get(cid,0)+val; ballot[str(num)]=ballot.get(str(num),0)+val
  n+=len(e['excelRows'])
 assert sums==q['statistics'] and ballot==q['officialVotesByBallot']==q['taiwanVotesByBallot']
 assert sum(cn.values())==sums['valid_votes'] and sums['valid_votes']+sums['invalid_votes']==sums['ballots_cast']<=sums['registered_voters']
 before=q['previousStatistics']
 assert (before is None and not any(sums.values())) or before==sums
 k=sha(json.dumps(['2026-11-28',contest,town,members],ensure_ascii=False,separators=(',',':')).encode())[:24]
 record={'reportingKey':k,'contestId':contest,'countyCode':c,'ballot':b,'electionDate':'2026-11-28','nature':'regular','office':'council','researchPR':871,'researchHead':HEAD,'taskId':f'village:2026-council-{b}:{c}','townOfficial':town,'originalMembers':members,'rawOriginalMembers':raw,'scopeStatus':out['grain'],'unitId':None,'mappingNotProposed':True,'boundaryNotProposed':True,'originalScope':'village','fullyMappedStatisticsBefore':None,'priorPartialStatistics':before,'oldPartialDifferences':{} if not before else dict.fromkeys(stat,0),'statisticsAfter':sums,'originalWorkbook':f,'workbookSha256':h,'sourceArchiveSha256':ZIP,'candidateVotesControlOnly':cn,'taiwanVotesCsvRows':q['taiwanVotesCSVRows'],'stationEvidence':[{'station':e['station'],'sheet':e['worksheet'],'rows':e['excelRows'],'originalLabelLines':e['originalLabelLines']} for e in q['worksheetSources']]}
 out['additions' if before is None else 'sameValueEvidence'].append(record)
out['counts']={'newOriginalGroups':len(out['additions']),'newStatisticsFields':4*len(out['additions']),'sameValueEvidenceGroups':len(out['sameValueEvidence']),'physicalRowsReplayed':n}
assert out['counts']=={'newOriginalGroups':7,'newStatisticsFields':28,'sameValueEvidenceGroups':2,'physicalRowsReplayed':16}
print(json.dumps(out,ensure_ascii=False,indent=2))
