import json,hashlib,pathlib,collections
P=pathlib.Path(__file__).parent
def read(s):return json.load(open(P/s))
def dump(s,v):
 f=P/s;f.parent.mkdir(parents=True,exist_ok=True);f.write_text(json.dumps(v,ensure_ascii=False,separators=(',',':'))+'\n')
proof=read('taipei2001-proof.json');maps=read('taipei2001-map-proof.json');formal=read('history-legislative-2001.json');regional=read('taipei2001-regional.json');manifest=read('manifest.json');reg=read('village-geography.json')
version='atlas-segis-201101-2001-taipei-indigenous-corroborated'
scope='taipei2001_indigenous_official_scope'
geo=next(v for v in reg['versions'] if v['version']==regional['historicalReferenceScope']['version'])
path=geo['countyFiles']['63000'];hash=geo['renderSHA256ByCounty']['63000'];assert hash==maps['geometrySha256']
refs={b:{tuple(z['stationIds']):z for z in rr}for b,rr in maps['references'].items()}
names={('mountain',i+1):n for i,n in enumerate(['高金素梅','李文來','何信軍','余夢蝶','伊掃魯刀','全文盛','瓦歷斯‧貝林','高揚昇','林文生','林春德','巴燕‧達魯','曾華德'])}
names.update({('plains',i+1):n for i,n in enumerate(['章仁香','莊金生','李泰康','楊仁福','林正二','楊德金','楊仁煌','廖國棟','陳義信'])})
towns={u['townOfficial']:(u['town'],u['townCode']) for u in regional['units']}
regionNames={(u['townOfficial'],u['nameOfficial']):u['name'] for u in regional['units']}
missing=['registered_voters','ballots_cast','invalid_votes']
for b,groups in proof['candidates'].items():
 cid=next(c['contest_id']for c in formal['contests']if c['electorate']==b)
 cand=sorted((x for x in formal['candidacies']if x['contest_id']==cid),key=lambda x:int(x['ballot_number']))
 candidates=[dict(id=x['candidacy_id'],number=x['ballot_number'],name=x['candidate_name'],nameOfficial=names[b,int(x['ballot_number'])],party=x['party_name'],candidacyRef=x['candidacy_id'],officialElected=x['elected_official'],listBallot=False,districtCode='national',contestId=cid,gender=x.get('gender'),incumbent=x.get('incumbent_at_election'))for x in cand]
 units=[];single={};combined={}
 for z in groups:
  d=z['district'];v=z['villages'];ids=z['stationIds'];town,tc=towns[d];name='、'.join(regionNames.get((d,n),n)for n in v);uid=f'taipei:2001:{b}:{min(ids):04d}'
  u=dict(id=uid,county='台北市',countyOfficial='臺北市',countyCode='63000',town=town,townOfficial=d,townCode=tc,name=name,nameOfficial='、'.join(v),sourceCode=None,originalReportingCode=None,originalReportingKey=None,districtCode='national',contestId=cid,unitType=z['unitType'],memberSourceCodes=[],statistics={'registered_voters':None,'ballots_cast':None,'valid_votes':z['derivedValidVotes'],'invalid_votes':None},votes=[[c['id'],n]for c,n in zip(candidates,z['votes'])],sourceGrain='official_verified_village_group_aggregation',sourceId='taipei-cec-2001-legislative-report',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified',statisticsCoverage='partial_original',missingStatisticsFields=missing,missingStatisticsBasis='not printed at village or polling station grain',validVotesBasis='sum of complete candidate roster',originalReportingName='、'.join(v),originalVillageMembers=v,sourceStationIds=ids,sourceReportSHA256=proof['sha256'],derivedVoteZeros=[{'station':110,'candidateNumber':8}]if b=='plains' and 110 in ids else [])
  ref=refs[b].get(tuple(ids))
  if ref:
   assert ref['villages']==v and ref['district']==d
   u['referenceMemberNames']=v;u['sameDateRegionalUnitIds']=ref['sameDateRegionalUnitIds']
   if z['unitType']=='village':single[uid]=ref['referenceIds'][0];u['historicalHouseholdVillageCode']=single[uid]
   else:combined[uid]=ref['referenceIds']
  units.append(u)
 coverage=dict(status='partial',includedOriginalUnits=len(units),excludedOriginalUnits=sum(u["district"]=="中山區" for u in proof["candidates"]["mountain"]) if b=="plains" else 0,remainingTowns=['中山区']if b=='plains'else[],scope='官方当届投开票所票表与明列管辖聚合；选举人数、实投、无效未印；中山区平地票差3未入库。')
 provenance=[dict(url=proof['source'],sha256=proof['sha256'],access='record',delivery='official_local_election_report',pages=[[49,49],[305,370],[389,392],[546,589]])]
 verification=dict(cec={'status':'record','originalLocalReport':True,'printedDistrictTotalsCrosschecked':True,'directVillageVotesCrosschecked':False},nccu={'status':'town_only','villageAvailable':False},taiwanvotes={'status':'village_unavailable'},independentVerification='partial')
 shard=dict(schemaVersion=1,year=2001,nature='regular',electionDate='2001-12-01',office='legislative',ballot=b,countyCode='63000',county='台北市',mapRenderable=False,boundaryVersion=None,coverageScope=scope,candidates=candidates,units=units,coverage=coverage,verification=verification,historicalReferenceScope={'version':version,'date':'2011-01-01','unitCodes':single,'combinedCodes':combined},provenance=provenance)
 file=f'assets/village-elections/2001-legislative-{b}/63000.json'
 dump('taipei2001-candidate/'+file,shard)
 ds=dict(id=f'2001-legislative-{b}',year=2001,office='legislative',ballot=b,counties=[dict(code='63000',name='台北市',file=file,units=len(units),villages=sum(u['unitType']=='village'for u in units),combined=sum(u['unitType']=='combined'for u in units),unresolved=0,towns=len(set(u['town']for u in units)))],boundaryVersion=None,verification='source_and_parent_reconciled',independentVerification='partial',expectedVillageCount=None,comparability='unverified',unitCount=len(units),candidateVoteCells=sum(len(u['votes'])for u in units),coverage=dict(expectedCounties=25,includedCounties=1,status='partial',scope='台北市当届原件管辖及候选票对账；三项原始统计缺失，历史参考非当届界，其他地区仍缺。'))
 assert not any(d['id']==ds['id']for d in manifest['datasets']);manifest['datasets'].append(ds)
 print(b,len(units),len(single),len(combined),sum(len(u['votes'])for u in units))
dump('taipei2001-candidate/assets/village-elections/manifest.json',manifest)
# Same-pinned single-county geometry file, no new source or claims to election-day boundaries.
newGeo={**geo,'version':version,'displayDate':'2011-01（2001台北原住民民代历史参考）','electionScope':{'2001-12-01':{'legislative':['plains','mountain']}},'countyFiles':{'63000':path},'renderSHA256ByCounty':{'63000':hash},'sha256':hash,'sha256Basis':'single pinned existing Taipei historical SVG geometry file','notes':'同日区域民代村里资料与当届原住民选委会投票所明列辖区，逐成员相符；历史参考非当届法定边界。'}
reg['versions'].append(newGeo);dump('taipei2001-candidate/assets/village-geography.json',reg)
