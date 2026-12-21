import json, pathlib, sys, urllib.parse
root=pathlib.Path(sys.argv[1]);rd=lambda p:json.loads(p.read_text())
rd_root=lambda s:rd(root/s)
out=lambda p,x,compact=False:p.write_text(json.dumps(x,ensure_ascii=False,indent=None if compact else 2,separators=(',',':') if compact else None)+'\n')
main=rd_root('assets/history-local-2018.json'); manifest=rd_root('assets/village-elections/manifest.json')
assert not any(x['id']=='2018-mayor-regional' for x in manifest['datasets'])
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']
E=[]
PDF={'penghu':'c95d0257-eb60-4ceb-b040-ebd12efac11b','kinmen':'1705c8a0-b673-41dd-9c91-06fef74a99ed'}
for region,county,code in [('penghu','澎湖县','10016'),('kinmen','金门县','09020')]:
 d=rd(pathlib.Path(region+'-verified.json')); N=len(d['totals'])-4
 assert d['parentComparisons']['result']=='exact'
 c=next(x for x in main['contests'] if x['election_id']=='2018-mayor' and x['county_name']==county)
 assert c['election_date']=='2018-11-24' and c['electorate']=='regional'
 cs=sorted([x for x in main['candidacies'] if x['contest_id']==c['contest_id']],key=lambda x:int(x['ballot_number']))
 assert [x['votes'] for x in cs]+[c[k] for k in fields]==d['totals']
 candidates=[dict(id=x['candidacy_id'],number=x['ballot_number'],name=x['candidate_name'],nameOfficial=x['candidate_name_official'],party=x['party_name'],gender=x['gender'],incumbent=x['incumbent_at_election'],officialElected=x['elected_official']) for x in cs]
 geometry=rd_root(f'assets/village-history/2019-11-21/{code}.json')
 geo={g['id']:g for g in geometry}
 assert len(geo)==len(geometry)==len(d['units'])
 U=[]
 for u in d['units']:
  key=u['officialVillageCode'];gid=key[:8]+key[9:]
  g=geo[gid]; assert g['nameOfficial']==u['village'] and g['townId']==u['townCode']
  U.append(dict(id='2018-mayor:'+key,county=county,countyOfficial=c['county_name_official'],countyCode=code,town=g['town'],townOfficial=u['town'],townCode=u['townCode'],name=g['name'],nameOfficial=u['village'],sourceCode=key,districtCode='00',unitType='village',statistics=dict(zip(fields,u['values'][N:])),votes=[[x['id'],v] for x,v in zip(candidates,u['values'][:N])],verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified',sourceGrain='explicit_village_subtotal',sourceGroup=region,witnesses=[{k:x for k,x in a.items() if k!='values'} for a in u['witnesses']]))
 for town,vals in d['parents'].items():
  v=next(x['town'] for x in U if x['townOfficial']==town); v='乌丘乡' if county=='金门县' and town=='烏坵鄉' else v
  p=next(x for x in main['townProfiles'] if x['office']=='mayor' and x['county']==county and x['town']==v)
  vv={int(x['number']):x['votes'] for x in main['rows'] if x['type']=='mayor' and x['county']==county and x['town']==v and x['level']=='town'}
  assert [vv[i+1] for i in range(N)]+[p[k] for k in fields]==vals
 f=f'assets/village-elections/2018-mayor-regional/{code}.json'; path=root/f;path.parent.mkdir(exist_ok=True)
 src='https://raw.githubusercontent.com/kiang/db.cec.gov.tw/master/voteData/'+urllib.parse.quote('2018-107年地方公職人員選舉/縣市市長',safe='/')
 provenance=[dict(url='https://web.cec.gov.tw/api/file/'+PDF[region]+'.pdf',sha256=d['originalSha256'],access='record',delivery='official_printed_return',pages=[1,2,3,4] if region=='penghu' else [1,2,3])]
 provenance+=[dict(url=src+'/'+name,sha256=sha,access='record',delivery='public_archive_of_cec_original_files') for name,sha in d['baseSourcesSha256'].items()]
 out(path,dict(schemaVersion=1,year=2018,nature='regular',electionDate='2018-11-24',office='mayor',ballot='regional',countyCode=code,county=county,candidates=candidates,units=U,provenance=provenance,verification=dict(cec=dict(status='record',delivery='printed_and_structured_crosschecked'),nccu=dict(status='not_verified_at_village'),taiwanvotes=dict(status='not_verified_at_village')),mapRenderable=False,boundaryVersion=None),True)
 E.append(dict(code=code,name=county,file=f,units=len(U),villages=len(U),expectedVillageCount=None))
manifest['datasets'].append(dict(id='2018-mayor-regional',year=2018,nature='regular',office='mayor',ballot='regional',counties=E,unitCount=133,candidateVoteCells=894,expectedVillageCount=None,coverage='partial',comparability='unverified'))
out(root/'assets/village-elections/manifest.json',manifest)
print('2018 Penghu and Kinmen: archived county and town results reconcile in all 147 compared values')
