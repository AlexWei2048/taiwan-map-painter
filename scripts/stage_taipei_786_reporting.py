"""Materialize verified research rows as original printed reporting units; never village mappings."""
import collections,gzip,hashlib,json,pathlib,re,unicodedata
root=pathlib.Path('.')
p=root/'assets/village-precincts'
proof=root/'sources/history-expansion/research/2026-taipei-special-council-village-returns/workbook-matched-786.json.gz'
outproof=root/'reports/research-handoffs/20261218-786-taipei-workbook-intake-proof.json'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
put=lambda p,o:p.write_text(json.dumps(o,ensure_ascii=False,separators=(',',':'))+'\n')
data=json.load(gzip.open(proof)); assert len(data)==864 and sha(proof)=='e9d7792b55be10fdb90cf60e80646eb625ab16ee0e3ea43be58b7c53498f9c8c'
summary=json.load(outproof.open())
assert sha(proof)==summary['acceptedCandidateSha256']
normalize=lambda s:unicodedata.normalize('NFC',s).replace('糖\ue02d里','糖廍里').strip()
def names(s):
 return tuple(sorted({normalize(v) for v in re.split('[、，,\n]+',s) if normalize(v)}))
manifest={'schemaVersion':1,'date':'2026-11-28','office':'council','baselineMain':'9aa873ecfe0e0d6c301f58c760bd64fd0262d2f6','researchPR':786,'researchHead':'5abf8d40f1c930caaddbe0190bfefe4bb7407aed','verifiedCandidateHead':'b21fe53731bb721e5adb739d13339ce50823e176','grain':'original_printed_reporting_unit_not_legal_village_mapping','candidate':{'file':str(proof),'sha256':sha(proof)},'sourceProof':{'file':str(outproof),'sha256':sha(outproof)},'files':[],'newVotes':0,'newVillageMappings':0,'newBoundaries':0}
for ballot,n,want in [('plains','07',435),('mountain','08',429)]:
 cid='council:63000:'+n
 prev=p/f'2026-council-reporting-63000-{ballot}-positive-expanded.json'
 dst=p/f'2026-council-reporting-63000-{ballot}-workbook-786-expanded.json'
 control=p/f'2026-council-{ballot}.json'
 base=json.load(prev.open());official={r['station']:r for r in json.load(control.open())['stations'] if r['countyCode']=='63000' and r['contestId']==cid}
 assert len(official)==1790
 groups=collections.defaultdict(set)
 for k,v in official.items():
  if v['statistics']['registered_voters']>0:groups[(normalize(v['townOfficial']),names(v['originalVillageLabel']))].add(k)
 oldkeys={(normalize(r['townOfficial']),tuple(sorted(map(normalize,r['originalMembers'])))) for r in base['units']}
 oldstations={s['station'] for r in base['units'] for s in r['stationEvidence']}
 additions=[]
 for r in data:
  if r['contestId']!=cid:continue
  m=tuple(sorted(map(normalize,r['members']))); k=(normalize(r['town']),m)
  assert len(m)==1 and k not in oldkeys
  matching=set(r['stationReferences']); assert matching and not matching&oldstations and matching==groups[k]
  srows={e['station']:e for e in r['sourceRows']}; assert set(srows)==matching
  stats=collections.Counter();votes=collections.Counter(); ev=[]
  for st in sorted(matching):
   o=official[st];s=srows[st];assert o['unitId'] is None and s['sheet']==o['sourceSheet'] and s['excelRows']==[o['sourceRow'],*o['continuationRows']]
   stats.update(o['statistics']);votes.update({d[0]:d[2] for d in o['votes']})
   ev.append({'station':st,'sheet':s['sheet'],'rows':s['excelRows'],'originalLabelLines':o['originalVillageLabel'].split('\n'),'scopeEvidenceStatus':'official_printed_label_only'})
  assert dict(stats)==r['statistics'] and dict(votes)==r['candidateVotesControlOnly']
  oldkeys.add(k);oldstations.update(matching)
  token=hashlib.sha256(json.dumps([cid,k],ensure_ascii=False,separators=(',',':')).encode()).hexdigest()[:24]
  additions.append({'reportingKey':token,'researchPR':786,'researchHead':manifest['researchHead'],'electionDate':manifest['date'],'office':'council','nature':'regular','countyCode':'63000','ballot':ballot,'contestId':cid,'unitId':None,'scopeStatus':manifest['grain'],'scopeType':'original_single_village_reporting_unit','mappingNotProposed':True,'boundaryNotProposed':True,'taskId':'village:2026-council-'+ballot+':63000','townOfficial':r['town'],'originalMembers':list(m),'stationEvidence':ev,'statisticsAfter':dict(stats),'candidateVotesControlOnly':dict(votes),'priorPartialStatistics':None,'sourceArchiveSha256':summary['zipSha256'],'workbookSha256':summary['memberSha256']})
 assert len(additions)==want
 put(dst,{**base,'units':base['units']+additions})
 manifest['files'].append({'countyCode':'63000','ballot':ballot,'file':str(dst),'sha256':sha(dst),'baseFile':str(prev),'baseSha256':sha(prev),'controlFile':str(control),'controlSha256':sha(control),'oldRows':len(base['units']),'newRows':want})
put(p/'2026-council-reporting-extension-786.json',manifest)
print([(x['ballot'],x['oldRows'],x['newRows']) for x in manifest['files']])
