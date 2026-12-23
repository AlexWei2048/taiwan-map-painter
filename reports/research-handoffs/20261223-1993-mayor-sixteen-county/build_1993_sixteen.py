import json,collections as C,hashlib
from pathlib import Path
base=Path('.');D=Path('candidate93sixteen');D.mkdir(exist_ok=True)
A=json.load(open('reconcile-sixteen.json')); H=json.load(open('history-local-1993.json')); simple=json.load(open('simple.json')); norm=lambda n:simple.get(n,n)
codes={'新竹市':'10018','嘉義市':'10020','基隆市':'10017','澎湖縣':'10016','金門縣':'09020','新竹縣':'10004','宜蘭縣':'10002','花蓮縣':'10015','臺東縣':'10014','南投縣':'10008','桃園縣':'10003','臺中縣':'10006','臺中市':'10019','雲林縣':'10009','嘉義縣':'10010','屏東縣':'10013'}
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']
p=json.load(open('nccu-small-pins.json'))+json.load(open('nccu-next-pins.json'))+json.load(open('nccu-next2-pins.json'))+json.load(open('nccu-next3-pins.json')); tvpins=json.load(open('tv-pins.json'))
def dump(f,a):q=D/f;q.parent.mkdir(parents=True,exist_ok=True);q.write_text(json.dumps(a,ensure_ascii=False,separators=(',',':'))+'\n')
def sha(f):return hashlib.sha256(Path(f).read_bytes()).hexdigest()
def short(x):return hashlib.sha256(x.encode()).hexdigest()[:20]
proof={};summary={}
for co,code in codes.items():
 ct=next(c for c in H['contests']if c['county_name_official']==co);c=ct['county_name'];cand=sorted([r for r in H['candidacies']if r['contest_id']==ct['contest_id']],key=lambda x:int(x['ballot_number']))
 can=[dict(id=x['candidacy_id'],number=x['ballot_number'],name=x['candidate_name'],nameOfficial=x['candidate_name_official'],party=x['party_name'],candidacyRef=x['candidacy_id'],officialElected=x['elected_official'],contestId=x['contest_id'],gender=x['gender'],incumbent=x['incumbent_at_election'])for x in cand]
 b=[] if co=='金門縣' else [json.load(open('maps/'+y+'-'+code+'.json'))for y in ['1992-legislative-regional','1994-governor-regional']]
 prior=json.load(open('maps/1997-mayor-regional-'+code+'.json'))
 ref=[{(u['townOfficial'].strip().replace('台東市','臺東市').replace('台西鄉','臺西鄉').replace('霧台鄉','霧臺鄉'),u['nameOfficial'].strip()):[u,d['historicalReferenceScope']['unitCodes'].get(u['id'])]for u in d['units'] if u['unitType']=='village'} for d in b]
 towns={u['townOfficial'].strip().replace('台東市','臺東市').replace('台西鄉','臺西鄉').replace('霧台鄉','霧臺鄉'):u['townCode'] for u in (b[-1] if b else prior)['units']}
 us=[];m={};townProof={}
 for cc,t,st,rs in A['good']:
  if cc!=co:continue
  tOriginal=t; t=t.replace('台東市','臺東市').replace('台西鄉','臺西鄉').replace('霧台鄉','霧臺鄉');origNames={x[0]for x in rs}; sameRoster=bool(b) and all(origNames=={nm for (tt,nm)in r if tt==t}for r in ref)
  tcode=towns.get(t,'source:1993:'+short(co+'|'+t))
  tvotes=C.Counter();stats=[0]*4
  tp=next(r for r in H['townProfiles']if r['county']==c and r['town']==st)
  for n,v,s,derived,alias in rs:
   uid='nccu:1993:'+code+':'+short(co+'|'+t+'|'+n);vr=[[x['id'],v[x['number']]]for x in can]
   u=dict(id=uid,county=c,countyOfficial=co,countyCode=code,town=norm(t),townOfficial=t,formalParentTown=st,townCode=tcode,name=norm(n),nameOfficial=n,sourceCode=None,originalReportingCode=None,originalReportingKey=None,originalTownKey=co+'|'+t,districtCode='00',contestId=ct['contest_id'],unitType='village',memberSourceCodes=[],statistics=dict(zip(fields,s)),votes=vr,sourceGrain='nccu_aggregate_village_record',sourceId='nccu-village-direct',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified',invalidVotesBasis='derived_from_printed_cast_minus_valid' if derived else 'printed')
   if derived:u['invalidVotesOriginal']='--'
   if alias:u['nccuOriginalFullName']=alias;u['taiwanVotesOriginalFullName']=co+tOriginal+n
   if co=='新竹縣' and t=='北埔鄉' and n=='水際村':
    u['nameOfficial']='水祭村';u['name']='水磜村';u['sourceNameAdjudication']={'nccuPrinted':'水祭村','taiwanVotes':'水際村','displayOfficialName':'水磜村','officialNameEvidence':'https://web.cec.gov.tw/api/file/2029287d-e103-465f-a668-39cb98278989.pdf#page=10','historicalNineVillagesEvidence':'https://ir.lib.nycu.edu.tw/bitstream/11536/45684/2/050902.pdf#page=18','decision':'同乡唯一对应原报名称且三候选逐值一致、四统计与父项闭合；保留异文并暂不匹配图形。'}
   if sameRoster and (t,n) in ref[0] and (t,n) in ref[1] and ref[0][t,n][1] and ref[0][t,n][1]==ref[1][t,n][1]:
    code2=ref[0][t,n][1];assert code2.startswith(tcode);m[uid]=code2;u['historicalHouseholdVillageCode']=code2;u['historicalHouseholdVillageCodeEvidence']='1992及1994正式全乡同名册与同一历史参考代码逐项一致，1993原页全乡名册完全匹配；2011历史参考，非当届法定界。'
   us.append(u);tvotes.update(v)
   for i,x in enumerate(s):stats[i]+=x
  assert list(stats)==[tp[k]for k in fields]
  pv={str(r['number']):r['votes']for r in H['rows']if r['county']==c and r['level']=='town' and r['town']==st}
  assert dict(tvotes)==pv
  townProof[t]={'formalParentTown':st,'units':len(rs),'stats':stats,'votes':pv,'sameRoster':sameRoster}
 available={x['formalParentTown']for x in us}; remaining=sorted({r['town']for r in H['townProfiles']if r['county']==c}-available)
 cov=dict(status='partial' if remaining else 'complete',includedOriginalUnits=len(us),remainingTowns=remaining)
 sources=[dict(id='taiwanvotes',url=x[1],sha256=x[2],access='record',delivery='mirror_of_NCCU')for x in tvpins if x[0].endswith('_'+co+'.csv')]
 sources += [dict(id='nccu-village-direct',url=x[1],sha256=x[2],access='record',delivery='NCCU_CEC_archival_table') for x in p if x[0].startswith(('towns/'+co,'votes/'+co)) and x[2]]
 # sourceId is the original archive family. Each source is pinned in evidence index; IDs unique.
 for i,z in enumerate(sources[1:]):z['id']='nccu-village-direct-'+str(i+1)
 sources[1]['id']='nccu-village-direct'
 a=dict(schemaVersion=1,year=1993,nature='regular',electionDate='1993-11-27',office='mayor',ballot='regional',countyCode=code,county=c,mapRenderable=False,boundaryVersion=None,candidates=can,units=us,coverageScope='mayor1993_nccu_direct_checked_towns',coverage=cov,provenance=sources,verification={'cec':{'status':'not_available','archivalThroughNCCU':True,'contemporaryOpenDataAvailable':False},'nccu':{'status':'record','directVillageTables':True},'taiwanvotes':{'status':'record','sameSourceFamilyAsNCCU':True},'decision':'政大中选会档案原表逐村五/四项等字段与TaiwanVotes逐票一致（同源不冒充独立三源），逐乡与正式上级结果闭合；无效票原印--且有效=实投的零另标算式导出。早期无现行CEC电子档；地图仅历史参考。'})
 if m:a['historicalReferenceScope']=dict(version='atlas-segis-201101-1993-mayor-bracketed-rosters',date='2011-01-01',unitCodes=m)
 fn='assets/village-elections/1993-mayor-regional/'+code+'.json';dump(fn,a)
 proof[code]={'sourcePins':[[x['id'],x['url'],x['sha256']]for x in sources],'coverage':cov,'townProof':townProof,'units':{u['id']:[u['townOfficial'],u['nameOfficial'],u['townCode'],u['formalParentTown'],list(u['statistics'].values()),u['votes'],u['invalidVotesBasis'],u.get('invalidVotesOriginal'),m.get(u['id']),u.get('nccuOriginalFullName'),u.get('taiwanVotesOriginalFullName'),u.get('sourceNameAdjudication')]for u in us},'mapPins':{y:sha('maps/'+y+'-'+code+'.json')for y in ['1992-legislative-regional','1994-governor-regional'] if b}}
 summary[code]={'units':len(us),'votes':sum(len(u['votes'])for u in us),'stats':4*len(us),'maps':len(m),'derived':sum(u['invalidVotesBasis']!='printed'for u in us),'coverage':cov}
dump('reports/research-handoffs/20261223-1993-mayor-sixteen-county/proof.json',proof)
dump('reports/research-handoffs/20261223-1993-mayor-sixteen-county/summary.json',summary)
print(json.dumps(summary,ensure_ascii=False))
