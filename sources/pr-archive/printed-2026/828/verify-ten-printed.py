import json,hashlib,gzip,collections as C
from pathlib import Path
import xlrd
S='e5afbd8ca96e3af2c35048cd7e20486122914771'
J=lambda p:json.loads(Path(p).read_bytes())
H=lambda b:hashlib.sha256(b).hexdigest()
SH=lambda p:H(Path(p).read_bytes())
F=['registered_voters','ballots_cast','valid_votes','invalid_votes']
anchor=J('ten-seeds.json')
assert len(anchor)==10
wb=gzip.decompress(Path('official.xls.gz').read_bytes())
ws=H(wb);assert ws=='e08697edf977cb6fadb77389332c78cff54d39b0d5a4b3dda2fa3cd29d559047'
book=xlrd.open_workbook(file_contents=wb)
layers={b:J(b+'.json') for b in ('plains','mountain')}
old={b:J('current-'+b+'.json') for b in layers}
assert len(old['plains']['units'])==110 and len(old['mountain']['units'])==121
vs=J('current-villages.json')
assert all(not any(c['code']=='67000' for c in d['counties']) for d in vs['datasets'] if d['id'] in ('2026-council-plains','2026-council-mountain'))
assert old['mountain']['units'][-1]['stationEvidence'][0]['station']=='0359'
z=[]
for b,town,sid,hits in anchor:
 (raw,labels,rows,stats,ballotVotes,tw,twrows),=hits
 assert len(raw)==len(labels)==1 and ballotVotes==tw and len(twrows)==2
 district='12' if b=='plains' else '13';cid='council:67000:'+district
 ss=book.sheet_by_name('第'+district+'選舉區')
 formal={o['station']:o for o in layers[b]['stations'] if o['contestId']==cid}
 exact={x['station'] for x in formal.values() if x['townOfficial']==town and x['originalVillageLabel']==raw[0]}
 assert exact=={station for station,_ in rows} and sid in exact
 assert not any(u['townOfficial']==town and (set(u['originalMembers'])&set(raw+labels) or {r['station'] for r in u['stationEvidence']}&exact) for u in old[b]['units'])
 vs=C.Counter(); ids=C.Counter(); bvs=C.Counter(); ev=[]
 for station,(sheetrow,) in rows:
  o=formal[station];row=ss.row_values(sheetrow-1)
  assert o['unitId'] is None and o['sourceRow']==sheetrow and o['sourceSheet']==ss.name and not o['continuationRows']
  assert row[1]==raw[0] and int(row[2])==int(station)
  v0,v1=int(row[3]),int(row[4]); f={k:int(row[i]) for k,i in zip(F,(11,7,5,6))}
  assert f==o['statistics']
  assert {str(n):v for _,n,v,*_ in o['votes']}=={'1':v0,'2':v1}
  vs.update(f);ids.update({i:v for i,_,v,*_ in o['votes']});bvs.update({'1':v0,'2':v1})
  ev.append(dict(station=station,sheet=ss.name,rows=[sheetrow],originalLabelLines=raw))
 assert dict(vs)==stats and dict(bvs)==ballotVotes and sum(ids.values())==stats['valid_votes'] and stats['valid_votes']+stats['invalid_votes']==stats['ballots_cast']<=stats['registered_voters']
 z.append(dict(taskId=f'village:2026-council-{b}:67000',ballot=b,contestId=cid,townOfficial=town,electionDate='2026-11-28',countyCode='67000',office='council',originalMembers=labels,rawOriginalMembers=raw,statisticsAfter=stats,statisticsBeforePrinted=None,priorReferenceScopeStatistics=stats,candidateVotesControlOnly=dict(ids),candidateVotesByBallotNumberControlOnly=dict(bvs),stationEvidence=ev,taiwanVotesCsvRows=twrows,unitId=None,mappingNotProposed=True,boundaryNotProposed=True,scopeStatus='original_printed_reporting_unit_not_legal_village_mapping'))
assert len(z)==10 and len({(u['ballot'],u['townOfficial'],u['originalMembers'][0]) for u in z})==10
d=dict(schemaVersion=1,baselineMain=S,sourcePR828='b04e4ac39d6ba6cde0f0351c3a7eb3477977ebbb',glyphEvidencePR871='72b3a5db735842fda9ac050935609de9c435300e',sources=dict(cec=dict(url='https://vote.cec.gov.tw/home/assets/all.zip',workbookSha256=ws,zipSha256='29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d'),nccu='未以独立细目核验',taiwanVotes='与原印组及四统计同值；独立源头未确认'),formalFiles={'plains':'assets/village-precincts/2026-council-reporting-67000-plains-expanded.json','mountain':'assets/village-precincts/2026-council-reporting-67000-mountain-xigang-extension.json'},fingerprints={p:SH(p) for p in ('plains.json','mountain.json','current-plains.json','current-mountain.json','current-villages.json','ten-seeds.json')},groups=10,fields=40,stationEvidenceRows=sum(len(u['stationEvidence']) for u in z),netNewVotes=0,newVillageMappings=0,newBoundaries=0,units=z)
Path('ten-printed-candidates.json').write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
print(d['groups'],d['fields'],d['stationEvidenceRows'],d['fingerprints'])
