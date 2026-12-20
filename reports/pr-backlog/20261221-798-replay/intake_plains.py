from pathlib import Path
from collections import Counter
import json,gzip,sys,hashlib
R=Path(sys.argv[1]); W=Path(sys.argv[2]); W.mkdir(parents=True,exist_ok=True)
p=Path('original-village-units.json.gz'); packed='baedb005ec778380c8e0deddd739fabf89e81a4c1ddec69b0b4a54585a201968'
assert hashlib.sha256(p.read_bytes()).hexdigest()==packed
source=json.load(gzip.open(p,'rt')); stationPack=Path('station-ballot-statistics.json.gz')
statSHA='6cef67eb3548d86375417672f68250b82893fec355892992329294ec8c071d01'
assert hashlib.sha256(stationPack.read_bytes()).hexdigest()==statSHA
st={x['station']:(j,x) for j,x in enumerate(json.load(gzip.open(stationPack,'rt')),1) if x['electorate']=='plains'}
def read(x):return json.load(open(R/x))
history=read('assets/history-2026.json')
areas=read('assets/village-elections/2026-council-regional/67000.json')['units']
byarea={(x['townOfficial'],x['nameOfficial']):x for x in areas}
towns={x['townOfficial']:x['town'] for x in areas}; cid='council:67000:12'
ds=[x for x in history['rows'] if x['level']=='district' and x['candidateId'].startswith(cid+':')]
can=[dict(id=x['candidateId'],candidacyRef=x['candidateId'],contestId=cid,number=x['number'],name=x['name'],party=x['party'],gender=x['gender'],incumbent=x['incumbent'],officialElected=x['elected']) for x in ds]
assert len(can)==2 and sum(x['votes'] for x in ds)==1898
src='sources/history-expansion/research/2026-tainan-indigenous-council-village-returns/'
url='https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/8e4fd2c9492234c616ea66a7ebbeb5b1f9bc1492/'+src
units=[]; omitted=[]; all_st=set()
for x in source:
 if x['contestId']!=cid:continue
 t=x['town']; n=x['rawVillageLabel']
 if not x.get('fullyMappedStatistics'):
  assert x['mappingStatus']=='original_zero_candidate_votes_no_mapped_precinct' and sum(x['candidateVotes'].values())==0
  omitted.append({'townOfficial':t,'unitAsPrinted':n,'candidateVotes':x['candidateVotes'],'candidateSource':x['candidateSource'],'reason':'printed_zero_votes_no_verified_four_statistics'})
  continue
 members=[byarea[t,m] for m in x['memberVillages']]
 ref=[a['referenceMapId'] for a in members]
 assert set(ref)==set(x['referenceMapIds'])
 assert len(ref)==1 if x['unit']=='village' else len(ref)>1
 ids=x['mappedStationNumbers']; rows=[st[n] for n in ids]
 assert not all_st.intersection(ids) and len(set(ids))==len(ids)
 all_st.update(ids)
 assert all(q['originalUnitLabel']==n and q['town']==t for _,q in rows)
 se=[dict(id=q['station'],sourcePR=798,archiveRecordRow=j,archiveFile=src+str(stationPack),source=q['source'],officialOnlineScope=q['officialOnlineScope']) for j,q in rows]
 u=dict(id='2026-11-28:'+cid+':'+t+':'+n,county='台南市',countyOfficial='臺南市',countyCode='67000',town=towns[t],townOfficial=t,townCode='source:2026-mayor:67000:'+t,townCodeStatus='internal_source_key_not_official_code',name='、'.join(a['name'] for a in members),nameOfficial=n,sourceCode=None,sourceCodeStatus='not_in_source_pending',cecTownId=members[0]['cecTownId'],districtCode='12',contestId=cid,unitType='village' if len(ref)==1 else 'combined',statistics=x['fullyMappedStatistics'],votes=[[k,n] for k,n in sorted(x['candidateVotes'].items())],stationIds=ids,sourceRows=[j for j,_ in rows],stationEvidence=se,candidateSource=x['candidateSource'],sourceId='798',sourceGrain='explicit_station_village_mapping',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified')
 assert all(q['townCecId']==u['cecTownId'] for _,q in rows)
 if len(ref)==1:u['referenceMapId']=ref[0]
 else:
  u['printedVillageLabels']=x['memberVillages']
  u['referenceMapIds']=ref
 units.append(u)
assert (len(units),len(omitted),len([u for u in units if u['unitType']=='village']))==(468,110,421)
for field,n in zip(('registered_voters','ballots_cast','valid_votes','invalid_votes'),(3559,1961,1898,63)):assert sum(u['statistics'][field] for u in units)==n
s=dict(schemaVersion=1,year=2026,electionDate='2026-11-28',nature='regular',office='council',ballot='plains',countyCode='67000',county='台南市',mapRenderable=False,candidates=can,provenance=[dict(file=src+f,url=url+f,sha256=h,access='record',delivery='official_source_reconciliation',researchPR=798) for f,h in [(str(p),packed),(str(stationPack),statSHA)]],units=units,verification={'cec':{'status':'record','researchPRs':[798]},'taiwanvotes':{'status':'record','note':'原表逐格与中选会正式区／乡镇票核对；不主张两源独立。'},'nccu':{'status':'unchecked'},'decision':'只入库原单元四项可核实票数；合报不拆票；110行原印零票不推定四项；非投票日边界。'},acceptance={'researchPR':798,'sourceCommit':'8e4fd2c9492234c616ea66a7ebbeb5b1f9bc1492','reviewer':'蛋卷','date':'2026-12-21','parentChecks':37})
for name,x in [('67000.json',s),('printed-zero-withheld.json',omitted)]:(W/name).write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
print(len(units),len(omitted),len(all_st),len({u['town'] for u in units}))
