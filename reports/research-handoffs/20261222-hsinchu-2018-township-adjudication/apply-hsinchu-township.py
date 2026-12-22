import json,sys,hashlib,collections as C
from pathlib import Path
repo,run=map(Path,sys.argv[1:3]);r=json.loads((run/'out-10004/township-regional.json').read_text());ev=json.loads((run/'hsinchu-township-evidence.json').read_text());load=lambda p:json.loads((repo/p).read_text())
def put(p,d):
 p=repo/p;p.parent.mkdir(parents=True,exist_ok=True)
 if p.exists():p.unlink()
 p.write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
assert r['totals']['votes']==537 and ev['notice']['winnerVotes']==8782
city='新竹县';code='10004';base=load('assets/village-elections/2018-mayor-regional/10004.json')
idx={(u['townCode'],u['sourceCode'][-4:],u['nameOfficial']):u for u in base['units']}
cs=[];rows=[];scope={};refs={};H=load('assets/history-local-2018.json');cand=C.defaultdict(dict)
for x in H['candidacies']:cand[x['contest_id']][x['ballot_number']]=x
for i in r['signedScope']:
 for x in sorted(cand[i].values(),key=lambda w:int(w['ballot_number'])):
  cs.append(dict(id=x['candidacy_id'],candidacyRef=x['candidacy_id'],contestId=i,number=x['ballot_number'],name=x['candidate_name'],nameOfficial=x.get('candidate_name_official',x['candidate_name']),party=x['party_name'],gender=x.get('gender'),incumbent=x.get('incumbent_at_election'),officialElected=x['elected_official']))
for u in r['rows']:
 loc=idx[u['townCode'],u['sourceVillage'],u['nameOfficial']]; i=f"2018-township:{city}:regional:{loc['town']}"
 assert set(u['votes'])==set(cand[i]) and not u['combined']
 refs[u['id']]=base['historicalReferenceScope']['unitCodes'][loc['id']]
 scope[u['id']]=[u['nameOfficial'],u['townCode'],u['district']]
 rows.append(dict(id=u['id'],county=city,countyOfficial='新竹縣',countyCode=code,town=loc['town'],townOfficial=loc['townOfficial'],townCode=u['townCode'],name=loc['name'],nameOfficial=u['nameOfficial'],sourceCode=u['townCode']+u['sourceVillage'],originalReportingCode=u['sourceVillage'],districtCode=u['district'],contestId=i,unitType='village',statistics=dict(zip(('registered_voters','ballots_cast','valid_votes','invalid_votes'),u['stats'])),votes=[[cand[i][n]['candidacy_id'],u['votes'][n]] for n in sorted(u['votes'],key=int)],sourceGrain='official_aggregate_village_record',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified'))
assert len(rows)==192==len(set(refs.values()))
provenance=[dict(url='https://data.cec.gov.tw/%E9%81%B8%E8%88%89%E8%B3%87%E6%96%99%E5%BA%AB/votedata.zip',sha256=ev['electronic']['archiveSHA256'],access='record',delivery='official_structured_village_as_published',members=[dict(path=f'votedata/votedata/voteData/2018-107年地方公職人員選舉/縣市鄉鎮市長/{f}',sha256=h) for f,h in r['hashes'].items()]),dict(url=ev['earlyPrinted']['form4URL'],sha256=ev['earlyPrinted']['form4SHA256'],access='record',delivery='official_printed_original_one_later_adjusted_row',physicalPages=list(range(44,58)))]
for i in ['form2','form3']:provenance.append(dict(url=ev['earlyPrinted'][i+'URL'],sha256=ev['earlyPrinted'][i+'SHA256'],access='record',physicalPages=[ev['earlyPrinted'][i+'Page']]))
for i in ('notice','nccu','taiwanVotes'):
 x=ev[i];provenance.append(dict(url=x['url'],sha256=x['sha256'],access='record',scope=x.get('scope','正式當選公告' if i=='notice' else '同源电子537票格'),**({'physicalPages':[x['page']]} if 'page'in x else {'sameSourceFamilyAsCEC':True})))
proof='reports/research-handoffs/20261222-hsinchu-2018-township-adjudication/evidence.json';ver='atlas-10711-hsinchu-township-adjudicated'
p='assets/village-elections/2018-township-regional/10004.json';assert not (repo/p).exists()
put(p,dict(schemaVersion=1,year=2018,nature='regular',electionDate='2018-11-24',office='township',ballot='regional',countyCode=code,county=city,mapRenderable=False,boundaryVersion=None,historicalReferenceScope=dict(version=ver,date='2018-11-30',unitCodes=refs),candidates=cs,units=rows,provenance=provenance,verification=dict(cec={'status':'record','delivery':'official_electronic_original_and_later_stamped_announcement'},nccu={'status':'record','scope':'关西镇政党得票合计'},taiwanvotes={'status':'record','sameSourceFamilyAsCEC':True,'scope':'537票格'},formalChecks=r['totals']['formalChecks'],decision=ev['decision'],sourceVariant=proof)))
m=load('assets/village-elections/manifest.json');d=next(x for x in m['datasets']if x['id']=='2018-township-regional');d['counties'].append(dict(code=code,name=city,file=p,units=192,villages=192,combined=0,unresolved=0,towns=13));d['unitCount']+=192;d['candidateVoteCells']+=537;d['parentChecks']+=89;d['coverage']['includedCounties']=len(d['counties']);d['sourceFiles']+=provenance;d['coverage']['scope']+='；新竹县原表及历史参考范围，关西东安里保留早印异值证据。';put('assets/village-elections/manifest.json',m)
put('reports/research-handoffs/20261222-hsinchu-2018-township-adjudication/scope-index.json',{'township-regional':scope});put(proof,ev)
reg=load('assets/village-geography.json');v=next(x for x in reg['versions'] if x['version']=='atlas-10711-hsinchu-council-corroborated');reg['versions'].append(dict(v,version=ver,electionScope={'2018-11-24':{'township':['regional']}},displayDate='2018-11-30（历史参考；非当届法定边界）'))
p=repo/'assets/village-geography.json';p.unlink();p.write_text(json.dumps(reg,ensure_ascii=False,indent=2)+'\n')
print('HS Township 192 villages, 192 map refs, 537 candidates, 768 stats')
