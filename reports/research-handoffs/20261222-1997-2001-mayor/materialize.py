import json,hashlib,collections as C,re,gzip,shutil
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda x:cc.convert(x).replace('臺','台').strip()
R=Path('/tmp/islnext/main');X=json.load(open('verified-nccu-derived.json'));D=json.load(open('direct-reconciliation.json'));V=json.load(open('verified.json'));N=json.load(open('nccu-mirror-pins.json'));P=json.load(open('direct-pins.json'))+json.load(open('direct-town-tickets-pins.json'));tv=json.load(open('tv-pins.json'));print(str(tv)[:300])
M=json.load(open(R/'assets/village-elections/manifest.json'));scope={};summary={}
def dump(p,x):p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
def proofpin(name,id,delivery):
 a=next(x for x in N+P if x[0]==name and x[3]>0);return dict(id=id,url=a[1],sha256=a[2],delivery=delivery,access='record')
for y,cs in X.items():
 y=int(y);date={1997:'1997-11-29',2001:'2001-12-01'}[y];key=f'{y}-mayor-regional'
 H=json.load(open(R/f'assets/history-local-{y}.json'));codes={a['area_name']:a['prv_code']+a['city_code'] for a in next(iter(json.load(open(f'{y}-county-profiles.json')).values()))}
 counts=[];tot=[0,0,0,0,0]
 for c,s in cs.items():
  k=codes[c];co=norm(c);con=next(a for a in H['contests'] if a['election_id']==f'{y}-mayor' and a['county_name']==co)
  roster=[a for a in H['candidacies'] if a['contest_id']==con['contest_id']];can={str(int(a['ballot_number'])):dict(id=a['candidacy_id'],number=str(int(a['ballot_number'])),name=a['candidate_name'],nameOfficial=a.get('candidate_name_official'),party=a['party_name'],candidacyRef=a['candidacy_id'],officialElected=a['elected_official'],listBallot=False,contestId=con['contest_id'],gender=a['gender'],incumbent=a['incumbent_at_election']) for a in roster}
  bad={a[0] for a in D[str(y)][c]['errors']};us=[u for u in s['accepted'] if norm(u['townOfficial']) not in bad];assert len(us)==D[str(y)][c]['units']
  pro={norm(a['area_name']):a for a in next(iter(json.load(open(f'{y}-{k}-profiles-D.json')).values()))}
  towns={norm(u['townOfficial']) for u in us};remaining=sorted({norm(u['townOfficial']) for u in V[str(y)][c]['units']}-towns);partial=len(us)!=s['totalUnits'];assert partial==bool(remaining)
  tvp=next(a for a in tv if a[0].startswith(f'縣市長_{y}-') and '_'+c+'.csv' in a[0]);srcs=[dict(id='taiwanvotes',url=tvp[1],sha256=tvp[2],delivery='taiwanvotes_nccu_derived',access='record'),proofpin(f'{y}-nccu-votes.csv','nccu-votes','nccu_published_table_mirror'),proofpin(f'{y}-nccu-stats.csv','nccu-stats','nccu_published_table_mirror'),proofpin(f'{y}-{k}-profiles-D.json','cec-parent-stats','official_town_profile'),proofpin(f'{y}-{k}-tickets-D.json','cec-parent-votes','official_town_votes')]
  units=[];index={}
  for u in us:
   t=norm(u['townOfficial']);p=pro[t];tc='source:'+k+p['ris_dept_code'];assert re.fullmatch(r'source:\d{5}[0-9A-Z]{3}',tc);name=u['nameOfficial'];uid=f'nccu:{y}:{k}:{tc}:'+hashlib.sha256(name.encode()).hexdigest()[:16];assert uid not in index
   unitType='combined' if '、' in name else 'unresolved' if any(ch in name for ch in ['.','．','?','�','(合','（合']) else 'village'
   stats=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],u['stats']));votes=[[can[n]['id'],v] for n,v in sorted(u['votes'].items(),key=lambda a:int(a[0]))]
   row=dict(id=uid,county=co,countyOfficial=c,countyCode=k,town=t,townOfficial=u['townOfficial'],townCode=tc,name=norm(name),nameOfficial=name,sourceCode=None,originalReportingCode=None,originalReportingKey=None,originalTownKey=u['originalTownKey'],districtCode='00',contestId=con['contest_id'],unitType=unitType,memberSourceCodes=[],statistics=stats,votes=votes,sourceGrain='nccu_aggregate_village_record',sourceId='nccu-votes',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified',invalidVotesBasis=u['invalidVotesBasis'])
   units.append(row);index[uid]=[name,t,tc,unitType,con['contest_id'],u['invalidVotesBasis'],u['stats'],u['votes']]
  sh=dict(schemaVersion=1,year=y,nature='regular',electionDate=date,office='mayor',ballot='regional',countyCode=k,county=co,mapRenderable=False,boundaryVersion=None,candidates=list(can.values()),units=units,coverageScope='early_mayor_nccu_checked_towns',coverage=dict(status='partial' if partial else 'complete',sourceUnits=s['totalUnits'],includedUnits=len(units),remainingTowns=remaining),provenance=srcs,verification=dict(cec=dict(status='town_and_county_original_parent_reconciled',villageDirect='not_available'),taiwanvotes=dict(status='record',sameSourceFamilyAsNCCU=True),nccu=dict(status='record',delivery='pinned_public_mirror_and_direct_sample_verified'),decision='政大原网站村里统计公开样本与固定公开镜像核对；台湾票逐格一致；乡镇候选票及四统计与正式数据、中选会直接父项一致。--仅在实投和有效相等时以明确公式衍生无效0，未作缺值补零。合报不拆；缺当届几何，只显示村里表。'))
  f='assets/village-elections/'+key+'/'+k+'.json';dump(R/f,sh);sc=scope.setdefault(str(y),{});sc[k]={'units':index,'coverage':sh['coverage']}
  n=sum(len(u['votes']) for u in units);tally=[len(units),n,len(units)*4,int(not partial),sum(u['invalidVotesBasis']!='printed' for u in units)]
  tot=[a+b for a,b in zip(tot,tally)];counts.append(dict(code=k,name=co,file=f,units=len(units),villages=sum(u['unitType']=='village' for u in units),combined=sum(u['unitType']=='combined' for u in units),unresolved=sum(u['unitType']=='unresolved' for u in units),towns=len(towns)))
 M['datasets'].append(dict(id=key,year=y,office='mayor',ballot='regional',counties=sorted(counts,key=lambda a:a['code']),boundaryVersion=None,verification='source_and_parent_reconciled',independentVerification='partial',expectedVillageCount=None,comparability='unverified',unitCount=tot[0],candidateVoteCells=tot[1],coverage=dict(expectedCounties=23,includedCounties=len(counts),status='partial')))
 summary[str(y)]={'totals':tot,'countyCount':len(counts)};print(y,tot)
dump(R/'assets/village-elections/manifest.json',M)
report=R/'reports/research-handoffs/20261222-1997-2001-mayor';report.mkdir(parents=True,exist_ok=True)
(report/'scope-index.json.gz').write_bytes(gzip.compress(json.dumps(scope,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
for f in ['verify.py','verify-nccu-derived.py','compare-direct.py','materialize.py','nccu-mirror-tree.json','nccu-mirror-pins.json','direct-pins.json','direct-town-tickets-pins.json','tv-pins.json','direct-reconciliation.json']:shutil.copyfile(f,report/f)
dump(report/'summary.json',summary)
