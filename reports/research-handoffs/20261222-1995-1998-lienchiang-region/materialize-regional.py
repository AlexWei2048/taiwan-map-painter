from pathlib import Path
import json,hashlib,copy
p=Path(__file__).parent
root=p.parent/'repo'
def load(f):return json.loads(Path(f).read_text())
e=load(p/'pr118-evidence.json')
geom=load(root/'assets/village-history/2011-01-01/09007-2001-legislative-reference.json')
bycode={f['id']:f for f in geom}
assert hashlib.sha256((root/'assets/village-history/2011-01-01/09007-2001-legislative-reference.json').read_bytes()).hexdigest()=='9ccd249742497dd5f4adfc930b47577a6001a804a400cac879768e5ccd4f55d1'
basegroups=[(['09007010001','09007010002','09007010003'],['介壽村','復興村','經澤村'],['介壽村','復興村','福沃村']),(['09007010004','09007010005','09007010006','09007010007','09007010008','09007010009'],['清水村','仁愛村','津沙村','馬祖村','珠螺村','四維村'],['清水村','仁愛村','津沙村','馬祖村','珠螺村','四維村']),(['09007020001','09007020002','09007020003'],['塘岐村','后沃村','橋仔村'],['塘岐村','后沃村','橋仔村']),(['09007020006','09007020005','09007020004'],['白沙村','坂里村','芹壁村'],['白沙村','坂里村','芹壁村']),(['09007030001','09007030002','09007030003'],['青帆村','田沃村','西坵村'],['青帆村','田沃村','西坵村']),(['09007030005','09007030004'],['大坪村','福正村'],['大坪村','福正村']),(['09007040001','09007040002'],['中柳村','樂華村'],['中柳村','樂華村'])]
group98=[(['09007010001'],['介壽村'],['介壽村']),(['09007010002','09007010003'],['復興村','經澤村'],['復興村','福沃村'])]+basegroups[1:]
for year in [1995,1998]:
 s=load(root/f'assets/village-elections/{year}-legislative-regional/09007.json')
 orig=copy.deepcopy(s);pr=e[f'lienchiang{year}'];gg=basegroups if year==1995 else group98
 src=e['sources']['m'+str(year)];singles={};combined={};seen=set()
 assert len(s['units'])==len(gg)==len(pr['rows'])
 for u,(codes,raw,refs),r in zip(s['units'],gg,pr['rows']):
  assert [v for _,v in u['votes']]==r['regionalCandidateVotes']
  if year==1998:
   assert u['statistics']==dict(registered_voters=r['electorate'],ballots_cast=r['ballots'],valid_votes=r['regionalCandidateVotes'][0],invalid_votes=r['invalidPrinted'])
  elif r['station']==1:
   assert u['statistics']==dict(registered_voters=r['mixedElectorate']-1,ballots_cast=r['mixedBallots']-1,valid_votes=sum(r['regionalCandidateVotes']),invalid_votes=r['invalidPrinted'])
  else:assert u['statistics']==dict(registered_voters=r['mixedElectorate'],ballots_cast=r['mixedBallots'],valid_votes=sum(r['regionalCandidateVotes']),invalid_votes=r['invalidPrinted'])
  assert not any(k in seen for k in codes) and all(k.startswith(u['townCode']) for k in codes)
  seen.update(codes)
  reported='、'.join(raw);canonical=reported if year==1995 else reported.replace('經澤村','福澳村')
  u['originalElectronicName']=u['nameOfficial'];u['originalReportingName']=reported;u['nameOfficial']=canonical;u['name']=canonical.translate(str.maketrans('壽復興經澤仁愛馬維橋樂','寿复兴经泽仁爱马维桥乐'))
  u['unitType']='village' if len(codes)==1 else 'combined'
  u['referenceMemberNames']=refs
  u['sourceGrain']='explicit_station_village_mapping'
  station=str(r['station']).zfill(4)
  u['stationIds']=[station];u['sourceRows']=[r['station']]
  u['stationEvidence']=[dict(id=station,mappingSheetRow=r['station'],sourceFile=src['url'],sourceDate='1995-12-03' if year==1995 else '1998-12-06',sourcePage=src['pdfPages'][0],printedVillageScope=reported)]
  if len(codes)==1:u['historicalHouseholdVillageCode']=codes[0]
  else:u['historicalHouseholdMemberCodes']=codes
  if all(k in bycode for k in codes):
   assert [bycode[k]['nameOfficial'] for k in codes]==refs
   if len(codes)==1:singles[u['id']]=codes[0]
   else:combined[u['id']]=codes
  # Deliberately leave original formal results/metadata unchanged.
  old=next(a for a in orig['units'] if a['id']==u['id'])
  assert old['votes']==u['votes'] and old['statistics']==u['statistics'] and old['contestId']==u['contestId']
 assert len(seen)==22
 s['historicalReferenceScope']=dict(version='atlas-segis-201101-'+str(year)+'-lienchiang-regional-corroborated',date='2011-01-01',unitCodes=singles,combinedCodes=combined)
 s['coverageScope']='matsu1995_1998_official_station_scope_corrected'
 s['coverage']=dict(status='complete',includedOriginalUnits=len(s['units']),excludedOriginalUnits=0,remainingTowns=[],individualVillages=len(singles),combinedGroups=len(s['units'])-len(singles),coveredVillages=22)
 s['provenance'].append(dict(url=src['url'],sha256=src['sha256'],access='record',delivery='contemporary_scope_and_result_evidence_replayed',sourcePR=118))
 s['provenance'].append(dict(url='https://www.nankan.gov.tw/chhtml/Detail/2414?mcid=33065',access='record',delivery='official_1998-10-19_village_rename_chronology'))
 s['provenance'].append(dict(url='https://www.nankan.gov.tw/chhtml/content/2110?mcid=31274',access='record',delivery='official_village_alias_history'))
 (p/f'{year}-regional-candidate.json').write_text(json.dumps(s,ensure_ascii=False,indent=2)+'\n')
 print(year,'units',len(s['units']),'votes',sum(len(u['votes']) for u in s['units']),'reference',len(singles),len(combined))
