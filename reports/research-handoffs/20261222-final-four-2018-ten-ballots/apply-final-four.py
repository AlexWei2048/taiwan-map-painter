from pathlib import Path
import sys,json,hashlib,collections as C
repo=Path(sys.argv[1]);srcroot=Path(sys.argv[2]);rd=lambda p:json.loads((repo/p).read_text());wr=lambda p,d:(repo/p).write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
cc={'10014':('台东县','臺東縣',147,146),'10017':('基隆市','基隆市',157,157),'10018':('新竹市','新竹市',122,122),'09007':('连江县','連江縣',9,1)}
H=rd('assets/history-local-2018.json');CAND=C.defaultdict(dict)
for x in H['candidacies']:CAND[x['contest_id']][x['ballot_number']]=x
manifest=rd('assets/village-elections/manifest.json')
reg=rd('assets/village-geography.json');v=next(x for x in reg['versions'] if x['version']=='atlas-10711-mayor-corroborated')
direct=json.load(open(srcroot/'final-four-direct/direct-verification.json'));directSources={(c,k,t):(u,h) for c,k,t,u,h,l in json.load(open(srcroot/'final-four-direct/direct-fetch-sources.json')) if l}
tv={(c,k):d for c,k,d in json.load(open(srcroot/'final-four-tv-preflight.json'))}
scope={};omitted={};summary={};version='atlas-10711-final-four-corroborated'
geomfiles={c:v['countyFiles'][c] for c in cc};geomfiles['10018']='assets/village-history/2018-11-30/10018-reference-precision.json';geomfiles['09007']='assets/village-history/2018-11-30/09007-group-reference.json'
geomhash={c:hashlib.sha256((repo/f).read_bytes()).hexdigest() for c,f in geomfiles.items()}
g=dict(v,version=version,displayDate='2018-11-30（历史参考；台东、基隆、新竹市、连江经核实村里及合报范围）',electionScope={'2018-11-24':{'council':['regional','plains','mountain'],'township':['regional'],'mayor':['regional']}},countyFiles=geomfiles,renderSHA256ByCounty=geomhash,sha256=hashlib.sha256(''.join(geomhash[c] for c in sorted(geomhash)).encode()).hexdigest());reg['versions'].append(g)
official='https://data.cec.gov.tw/%E9%81%B8%E8%88%89%E8%B3%87%E6%96%99%E5%BA%AB/votedata.zip'
for county,(city,officialCity,expected,matched) in cc.items():
 base=rd('assets/village-elections/2018-mayor-regional/'+county+'.json')
 T={u['townCode']:(u['town'],u['townOfficial']) for u in base['units']};known={(u['townCode'],u['nameOfficial']):u for u in base['units']}; old=dict(base['historicalReferenceScope']['unitCodes'])
 groupmap={}
 if county=='09007':
  proof=json.load(open(srcroot/'final-four-direct/matsu-group-proof.json'))
  a=json.load(open(srcroot/'out-09007/council-regional.json'))
  groupmap={(u['townCode'],u['nameOfficial']):proof['groups'][u['id']] for u in a['rows'] if u['combined']}
  assert len(groupmap)==8
 if county=='10018':
  for u in base['units']:
   if u['sourceCode'] in ['100180100032','100180200044']:
    assert u['id'] not in old;old[u['id']]=u['sourceCode'][:8]+u['sourceCode'][-3:]
 if county in ['10018','09007']:
  base['historicalReferenceScope']=dict(version=version,date='2018-11-30',unitCodes=old)
  if groupmap:base['historicalReferenceScope']['combinedCodes']={u['id']:groupmap[u['townCode'],u['nameOfficial']] for u in base['units'] if u['unitType']=='combined'}
  wr('assets/village-elections/2018-mayor-regional/'+county+'.json',base)
 assert len(known)==expected and len(old)==matched
 nccu=json.load(open(srcroot/f'out-{county}/nccu-preflight.json'))
 for o,b,orig in [('council','regional','縣市區域議員'),('council','plains','縣市平原議員'),('council','mountain','縣市山原議員'),('township','regional','縣市鄉鎮市長')]:
  k=o+'-'+b; dk=county+'-'+k;
  if not (srcroot/f'out-{county}/{k}.json').exists() or dk not in direct:continue
  a=json.load(open(srcroot/f'out-{county}/{k}.json'))
  assert a['rows']
  z=direct[dk];t=tv[county,k];n=nccu[o];assert z['votesExact']==z['votes']==a['totals']['votes'] and z['statisticsRowsExact']==expected and z['stats']==a['totals']['stats'] and not any(z[x] for x in ['missingVotes','extraVotes','voteDifferences','missingStats','extraStats','statDifferences'])
  assert t['exact']==a['totals']['votes'] and not any(t[x] for x in ['missing','extra','differences']) and not n['differences'] and not n['missing'] and n['rows']==n['equal']
  d='2018-'+k;cs=[];rows=[]
  for i in a['signedScope']:
   for num,x in sorted(CAND[i].items(),key=lambda p:int(p[0])):
    cs.append(dict(id=x['candidacy_id'],candidacyRef=x['candidacy_id'],contestId=i,number=num,name=x['candidate_name'],nameOfficial=x.get('candidate_name_official',x['candidate_name']),party=x['party_name'],gender=x.get('gender'),incumbent=x.get('incumbent_at_election'),officialElected=x['elected_official']))
  for u in a['rows']:
   town,townOfficial=T[u['townCode']];i=f'2018-{o}:{city}:{b}:'+(f"第{int(u['district'])}选举区" if o=='council' else town);code=u['townCode']+u['sourceVillage'];ref=known[u['townCode'],u['nameOfficial']];assert ref['unitType']==('combined' if u['combined'] else 'village') and ref['nameOfficial']==u['nameOfficial'] and set(CAND[i])==set(u['votes'])
   rows.append(dict(id=u['id'],county=city,countyOfficial=officialCity,countyCode=county,town=town,townOfficial=townOfficial,townCode=u['townCode'],name=ref['name'],nameOfficial=u['nameOfficial'],sourceCode=None if u['combined'] else code,memberSourceCodes=[],originalReportingCode=u['sourceVillage'],districtCode=u['district'],contestId=i,unitType='combined' if u['combined'] else 'village',statistics=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],u['stats'])),votes=[[CAND[i][num]['candidacy_id'],v0] for num,v0 in sorted(u['votes'].items(),key=lambda p:int(p[0]))],sourceGrain='combined_reporting_unit' if u['combined'] else 'official_aggregate_village_record',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified'))
  ids={u['id']:old[known[u['townCode'],u['nameOfficial']]['id']] for u in rows if known[u['townCode'],u['nameOfficial']]['id'] in old};assert len(rows)==expected and len(set(ids.values()))==matched
  refplan=dict(version=version,date='2018-11-30',unitCodes=ids)
  if groupmap:refplan['combinedCodes']={u['id']:groupmap[u['townCode'],u['nameOfficial']] for u in rows if u['unitType']=='combined'}
  prov=[dict(url=official,sha256='84740535b1f4a9a8fec8ebfe8f7577889837b7639cd7f5e40ef8826c6ab2f69a',access='record',delivery='official_structured_village_as_published',members=[dict(path=f'votedata/votedata/voteData/2018-107年地方公職人員選舉/{orig}/{f}',sha256=h) for f,h in a['hashes'].items()])]
  for typ,delivery in [('tickets','official_public_direct_village_candidate_votes'),('profiles','official_public_direct_village_voting_statistics')]:
   url,h=directSources[county,k,typ];prov.append(dict(url=url,sha256=h,access='record',delivery=delivery,sameSourceFamilyAsCEC=True))
  prov.extend([dict(url=t['url'],sha256=t['sha256'],access='record',delivery='same_source_family_crosscheck'),dict(url='https://vote.nccu.edu.tw/cec/'+('G' if o=='council' else 'H')+'2018005.PDF',sha256=n['sourceSha256'],access='record',delivery='town_party_aggregate_crosscheck',physicalPages=n['pages'])])
  f=f'assets/village-elections/{d}/{county}.json';assert not (repo/f).exists();(repo/f).parent.mkdir(exist_ok=True)
  wr(f,dict(schemaVersion=1,year=2018,nature='regular',electionDate='2018-11-24',office=o,ballot=b,countyCode=county,county=city,mapRenderable=False,boundaryVersion=None,historicalReferenceScope=refplan,candidates=cs,units=rows,provenance=prov,verification=dict(cec={'status':'record','delivery':'official_structured_and_public_direct_village_exact','directVoteCells':z['votesExact'],'directStatisticsFields':4*z['statisticsRowsExact']},nccu={'status':'not_checked_at_village','townPartyAggregateExact':n['equal'],'scope':'county-office all applicable ballots'},taiwanvotes={'status':'record','sameSourceFamilyAsCEC':True,'exactVoteCells':a['totals']['votes']},formalChecks=a['totals']['formalChecks'],decision='中选会原始电子村里小计与官网直接村里候选票和投票统计逐格相同，逐级上卷，对政大乡镇党别和有效票、TaiwanVotes同源逐格复核。按同日县长原名、乡镇及原始代码逐一匹配已核参考几何；连江原合报按当届公告确证完整组范围、仅显示整组，不拆分票数；无可靠图形的原单元保留票表不着色。2018-11-30是历史参考，不冒认当届法定界。')))
  e=next(x for x in manifest['datasets'] if x['id']==d);e['counties'].append(dict(code=county,name=city,file=f,units=len(rows),villages=len(rows)-a['totals']['combined'],combined=a['totals']['combined'],unresolved=0,towns=len(T)));e['unitCount']+=len(rows);e['candidateVoteCells']+=a['totals']['votes'];e['parentChecks']+=a['totals']['formalChecks'];e['coverage']['includedCounties']=len(e['counties']);e['coverage']['scope']+=f'；{city}{expected}直接村里小计、{matched}历史参考。';e['sourceFiles']+=prov
  scope[dk]={x['id']:[x['nameOfficial'],x['townCode'],x['districtCode'],x['unitType']] for x in rows};omitted[dk]=[x['nameOfficial'] for x in rows if x['id'] not in ids];summary[dk]={**a['totals'],'matched':len(ids),'held':expected-matched-len(refplan.get('combinedCodes',{})),'combinedMaps':len(refplan.get('combinedCodes',{}))}
wr('assets/village-elections/manifest.json',manifest);(repo/'assets/village-geography.json').write_text(json.dumps(reg,ensure_ascii=False,indent=2)+'\n')
Path('scope-index.json').write_text(json.dumps(scope,ensure_ascii=False,separators=(',',':'))+'\n');Path('map-omitted.json').write_text(json.dumps(omitted,ensure_ascii=False,indent=2)+'\n');Path('summary.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n');print(summary);print(geomhash,g['sha256'])
