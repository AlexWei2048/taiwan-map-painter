import collections as C,gzip,hashlib,html,json,re,unicodedata
from pathlib import Path
import xlrd
J=lambda p:json.loads(Path(p).read_bytes())
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
F=('registered_voters','ballots_cast','valid_votes','invalid_votes')
clean=lambda s:html.unescape(re.sub('<[^>]+>','',s)).strip()
def norm(s):
 s=re.sub(r'@([0-9A-F]{4,6})@',lambda m:chr(int(m[1],16)) if int(m[1],16)<=0x10ffff else m[0],s)
 return unicodedata.normalize('NFKC',s).replace('臺','台')
conf=json.load(gzip.open('conflicts.gz'))
data={}; idx={}
for b in ('plains','mountain'):
 st={r['station']:r for r in J(b+'.json')['stations'] if r['countyCode']=='67000'}
 assert len(st)==1563
 n=C.defaultdict(list)
 for d in J('cec'+b+'.json')['depts']:
  towns={st[x['tboxNo']]['townOfficial'] for l in d['lis'] for x in l['tboxs']}
  assert len(towns)<=1
  if not towns: continue
  town=towns.pop()
  for l in d['lis']:
   n[(town,norm(l['liName']))].append(dict(dept=d['deptCode'],village=l['liCode'],raw=l['liName'],scope=[dict(station=x['tboxNo'],scope=clean(x['ScopeLiName'])) for x in l['tboxs']]))
 idx[b]=n; data[b]=st
print('Roster towns:',*[len({k[0] for k in n}) for n in idx.values()])
results=[]
for row in conf['held']:
 b='mountain' if row['contestId'].endswith(':13') else 'plains'; st=data[b]
 evidence=row['originalWorksheetSources']
 record={'ballot':b,'contestId':row['contestId'],'town':row['town'],'originalMembers':row['originalMembers'],'statistics':row['statistics'],'worksheet':evidence,'members':[]}
 if not evidence:record['status']='no_exact_printed_key';results.append(record);continue
 for f in F:assert sum(st[e['station']]['statistics'][f] for e in evidence)==row['statistics'][f]
 if row['statistics']['registered_voters']:record['status']='positive_not_zero';results.append(record);continue
 for v in row['originalMembers']:
  hits=idx[b].get((row['town'],norm(v)),[])
  member={'original':v,'rosterMatches':hits}
  dest=[dict(**x,statistics=st[x['station']]['statistics']) for z in hits for x in z['scope'] if '不含' not in x['scope'] and st[x['station']]['statistics']['registered_voters']>0]
  member['positiveDestinations']=dest
  member['class']=('ambiguous_or_unmatched_label' if len(hits)!=1 else 'positive_destination' if dest else 'no_positive_destination')
  record['members'].append(member)
 record['status']='singleton_positive_destination' if len(record['members'])==1 and record['members'][0]['class']=='positive_destination' else 'hold_zero_scope'
 results.append(record)
proof={'西港區':'0360','麻豆區':'0439','龍崎區':'1561'}
for r in results:
 if r['status']=='positive_not_zero' and r['town']=='西港區' and r['ballot']=='mountain':r['disposition']='candidate_combined_printed_scope'
 elif r['status']=='positive_not_zero':r['disposition']='ten_same_values_as_prior_evidence_no_vote_change'
 elif r['status']=='hold_zero_scope' and r['town']=='西港區':
  h=idx['mountain'][('西港區',norm('@2F8EB@林里'))]
  assert len(h)==1 and h[0]['village']=='004' and any(x['station']=='0359' and data['mountain']['0359']['statistics']['registered_voters']==8 for x in h[0]['scope'])
  assert [e['station'] for e in r['worksheet']]==['0360']
  r['disposition']='alias_verified_positive_destination';r['members'][0]['rosterMatches']=h
 elif r['status'] in ('hold_zero_scope','no_exact_printed_key'):
  matches=[x for x in J('expanded.json' if r['ballot']=='mountain' else 'expanded-plains.json')['units'] if x['townOfficial']==r['town'] and any(e['station']==proof[r['town']] for e in x['stationEvidence'])]
  assert len(matches)==1 and not any(matches[0]['statisticsAfter'].values())
  r['publishedAliasEvidence']=matches[0]['originalMembers']
  r['disposition']='same_published_alias_do_not_reimport'
 else:r['disposition']='positive_same_ballot_destination_no_village_zero'
out=C.Counter(x['disposition'] for x in results)
assert out=={'positive_same_ballot_destination_no_village_zero':202,'same_published_alias_do_not_reimport':6,'ten_same_values_as_prior_evidence_no_vote_change':10,'candidate_combined_printed_scope':1,'alias_verified_positive_destination':1}
print(out);print('Unresolved zero',[(r['ballot'],r['town'],r['originalMembers'],[i['class'] for i in r['members']]) for r in results if r['status']=='hold_zero_scope'][:35])
wb=gzip.decompress(Path('official.xls.gz').read_bytes())
assert hashlib.sha256(wb).hexdigest()=='e08697edf977cb6fadb77389332c78cff54d39b0d5a4b3dda2fa3cd29d559047'
s=xlrd.open_workbook(file_contents=wb).sheet_by_name('第13選舉區')
row=s.row_values(404); cont=s.row_values(405); assert row[1:5]==['檨林里、','359','4','2'] and cont[1:3]==['後營里','']
a=data['mountain']['0359']; totals=dict(zip(F,(int(row[11]),int(row[7]),int(row[5]),int(row[6]))))
assert a['statistics']==totals and a['sourceRow']==405 and a['continuationRows']==[406] and a['originalVillageLabel']==row[1]+cont[1]
assert [(x[1],x[2]) for x in a['votes']]==[(1,int(row[3])),(2,int(row[4]))]
stats=lambda no:data['mountain'][no]['statistics']
assert all(not x for no in ('0360','0361') for x in stats(no).values())
assert any(z['station']=='0359' and '異動至本所' in z['scope'] for i in idx['mountain'][('西港區','後營里')] for z in i['scope'])
assert any(z['station']=='0361' and '不含山地原住民議員' in z['scope'] for i in idx['mountain'][('西港區','後營里')] for z in i['scope'])
assert not any(x['contestId']==a['contestId'] and any(y['station']=='0359' for y in x['stationEvidence']) for x in J('expanded.json')['units'])
assert sha('mountain.json')==sha('live-mountain.json') and sha('expanded.json')==sha('live-expanded.json')
c={'schemaVersion':1,'taskId':'village:2026-council-mountain:67000','candidateStatus':'original_printed_reporting_only_review_required','countyCode':'67000','electionDate':'2026-11-28','office':'council','nature':'regular','ballot':'mountain','contestId':a['contestId'],'townOfficial':'西港區','scopeType':'original_composite_reporting_unit','scopeStatus':'original_printed_reporting_unit_not_legal_village_mapping','unitId':None,'originalMembers':['後營里','檨林里'],'originalWorkbook':'全國投開票所一覽表/計票/67000臺南市/縣表3-2-67000(臺南市)-115年臺南市縣市議員選舉候選人在各投開票所得票數一覽表.xls','sourceArchiveSha256':'29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d','oldPartialDifferences':{},'stationEvidence':[{'station':'0359','scopeEvidenceStatus':'explicit_scope_matches_original_unit','sheet':'第13選舉區','rows':[405,406],'originalLabelLines':[row[1],cont[1]]}], 'fullyMappedStatisticsBefore':None,'priorPartialStatistics':None,'statisticsAfter':totals,'targetFields':list(F),'candidateVotesControlOnly':{x[0]:x[2] for x in a['votes']},'ballotNumberVotesControlOnly':{str(x[1]):x[2] for x in a['votes']},'mappingNotProposed':True,'boundaryNotProposed':True,'newVotes':0,'formalTarget':'assets/village-precincts/2026-council-reporting-67000-mountain-expanded.json','workbookSha256':hashlib.sha256(wb).hexdigest(),'sourceArchive':{'url':'https://vote.cec.gov.tw/home/assets/all.zip','sha256':'29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d'},'independentSources':{'CEC':'official worksheets and ballot-specific assignment site; same agency, different evidence functions','TaiwanVotes':'previous group matched values; data independence not demonstrated','NCCU':'no independently verified record used'},'note':'0360及0361山地原印零均未单独并入；普通或平地辖区不复用，本案不得拆票。','fixedMain':'54a2dade0cbeb2f3631a298f851386fdd28e0cd7','fixedResearchHead':'94a5f7823446553c64a1eb1e1de1dbb320c50467','fingerprints':{p:sha(p) for p in ('conflicts.gz','cecplains.json','cecmountain.json','plains.json','mountain.json','expanded.json','expanded-plains.json')}}
for name,obj in [('held-220-recheck.json',{'summary':out,'rows':results}),('xigang-0359-candidate.json',c)]:
 Path(name).write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n')
