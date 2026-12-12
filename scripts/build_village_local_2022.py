#!/usr/bin/env python3
"""2022 mayor village subtotals and the separately dated Chiayi rerun.
Only the rerun's explicit village column is used for station grouping.
"""
import argparse,csv,gzip,hashlib,io,json,re
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import quote
import requests
from build_village_elections import ROOT,OUT,RAW,simple,save,key,basekey,stats

BASE='https://raw.githubusercontent.com/kiang/db.cec.gov.tw/master/voteData/'

def originals(cache=None):
 specs=[(area,f,BASE+quote('2022-111年地方公職人員選舉/C1/'+area+'/'+f+'.csv')) for area in ['city','prv'] for f in ['elbase','elcand','elctks','elprof','elpaty']]
 specs += [('chiayi',f,BASE+quote('2022年_嘉義市長重行選舉/'+f+'.csv')) for f in ['cand','prof']]
 specs += [('admin','elbase',BASE+quote('2022-111年地方公職人員選舉/T1/city/elbase.csv'))]
 def load(spec):
  area,f,url=spec;p=RAW/'2022'/'mayor'/area/(f+'.csv.gz')
  cached=Path(cache)/(('mayor-'+area+'/'+f+'.csv') if area in ['city','prv'] else ('chiayi-'+f+'.csv') if area=='chiayi' else 'city/elbase.csv') if cache else None
  if p.exists():raw=gzip.decompress(p.read_bytes())
  elif cached and cached.exists():raw=cached.read_bytes()
  else:r=requests.get(url,timeout=(20,90));r.raise_for_status();raw=r.content
  p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(gzip.compress(raw,mtime=0))
  return area,f,list(csv.reader(io.StringIO(raw.decode('utf-8-sig')))),{'file':str(p.relative_to(ROOT)),'url':url,'sha256':hashlib.sha256(raw).hexdigest(),'access':'record','delivery':'public_archive_of_cec_original_files'}
 with ThreadPoolExecutor(max_workers=4) as ex:items=list(ex.map(load,specs))
 data=defaultdict(dict);evidence=[]
 for a,f,rows,meta in items:data[a][f]=rows;evidence.append(meta)
 return data,evidence

def build(cache=None):
 source,provenance=originals(cache);canonical=json.loads((ROOT/'assets/history-2022.json').read_text())
 adjudication=json.loads((ROOT/'sources/villages/name-adjudications-2022.json').read_text())
 repairs={(r['county'],r['town'],r['sourceLabel']):r['displayLabel'] for r in adjudication['repairs']}
 parents={c['county_id']:c for c in canonical['contests'] if c['election_id']=='2022-mayor'}
 canon={c['candidacy_id']:c for c in canonical['candidacies'] if c['contest_id'] in {c['contest_id'] for c in parents.values()}}
 rosters={};units=[];town_parents={};source_counts={};glyph_repairs=[];checks=0
 for area in ['city','prv']:
  raw=source[area];parties={r[0]:r[1] for r in raw['elpaty']};names={basekey(r):r[5] for r in raw['elbase']};counties={tuple(r[:2]):r[5] for r in raw['elbase'] if r[3]=='000' and r[4]=='0000' and r[0]!='00'};towns={(r[0],r[1],r[3]):r[5] for r in raw['elbase'] if r[3]!='000' and r[4]=='0000'}
  rows=[r for r in raw['elprof'] if r[5]=='0000' and r[0]!='00'];prof={key(r):stats(r) for r in rows};assert len(rows)==len(prof),('duplicate profiles',area)
  votes=defaultdict(dict)
  for r in raw['elctks']:
   if r[5]!='0000' or r[0]=='00':continue
   assert r[6] not in votes[key(r)],('duplicate votes',area,r)
   votes[key(r)][r[6]]=int(r[7])
  for k,p in prof.items():assert sum(votes[k].values())==p['valid_votes'],('village candidate sum',area,k)
  for r in raw['elcand']:
   code=r[0]+r[1];cid=':'.join(r[:3]+[r[5]]);parent=parents[code]
   matches=[c for c in canon.values() if c['contest_id']==parent['contest_id'] and str(c['ballot_number'])==r[5] and simple(c['candidate_name'])==simple(r[6])]
   if not matches:
    decoded=re.sub(r'\\u([eEfF][0-9a-fA-F]{3})',lambda m:chr(int(m[1],16)),r[6]);damaged=simple(decoded)
    if any(0xE000<=ord(ch)<=0xF8FF for ch in damaged):
     for c in canon.values():
      target=simple(c['candidate_name'])
      if c['contest_id']==parent['contest_id'] and str(c['ballot_number'])==r[5] and len(damaged)==len(target) and all(a==b or 0xE000<=ord(a)<=0xF8FF for a,b in zip(damaged,target)):
       if votes.get((r[0],r[1],r[2],'000','0000'),{}).get(r[5])==c['votes'] and simple(parties[r[7]]) in [simple(c['party_name']),simple(c.get('party_name_official') or c['party_name'])]:matches.append(c)
     if len(matches)==1:glyph_repairs.append({'countyCode':code,'ballot':r[5],'source':r[6],'accepted':matches[0]['candidate_name'],'votes':matches[0]['votes'],'reason':'唯一当届县市与号次；存留字、推荐政党、官方总票完全一致；原字保留'})
   assert len(matches)==1,('roster mismatch',code,r[5:7]);c=matches[0];assert c['elected_official']==(r[14].strip()=='*'),('winner mismatch',cid)
   raw_party=simple(parties[r[7]]);expected_party=simple(c.get('party_name_official') or c['party_name']);assert raw_party==expected_party,('formal recommendation mismatch',cid,raw_party,expected_party)
   rosters[cid]={'id':cid,'number':r[5],'name':c['candidate_name'],'party':c['party_name'],'officialElected':c['elected_official'],'candidacyRef':c['candidacy_id'],'gender':c['gender'],'incumbent':c['incumbent_at_election']}
  for k,p in prof.items():
   a,b,d,t,v=k
   if t=='000':continue
   if v=='0000':town_parents[(a+b,a+b+t)]=p;continue
   label=names[(a,b,t,v)];assert (a,b,t) in towns
   entries=[[':'.join([a,b,d,n]),v] for n,v in votes[k].items()];assert all(cid in rosters for cid,v in entries)
   units.append({'id':':'.join(k),'county':simple(counties[(a,b)]),'countyOfficial':counties[(a,b)],'countyCode':a+b,'town':simple(towns[(a,b,t)]),'townOfficial':towns[(a,b,t)],'townCode':a+b+t,'name':repairs.get((simple(counties[(a,b)]),simple(towns[(a,b,t)]),simple(label)),simple(label)),'nameOfficial':label,'sourceCode':a+b+t+v,'districtCode':d,'unitType':'village' if v.isdigit() and '、' not in label else 'combined','statistics':p,'votes':entries,'verification':'source_and_parent_reconciled','boundaryStatus':'missing','comparability':'unverified','sourceGrain':'explicit_village_subtotal','sourceGroup':area})
  for code in {u['countyCode'] for u in units}:
   pk=(code[:2],code[2:],'00','000','0000')
   if pk not in prof:continue
   group=[u for u in units if u['countyCode']==code]
   for f,v in prof[pk].items():assert sum(u['statistics'][f] for u in group)==v,('CEC county total',code,f);checks+=1
  source_counts[area]=len(raw['elctks'])
 # December 18 source explicitly labels each station's village; no address assignment.
 chiayi_parent=parents['10020'];cr=[c for c in canon.values() if c['contest_id']==chiayi_parent['contest_id']]
 candidate_source=source['chiayi']['cand'];assert candidate_source[0]==['號次','名字','政黨名稱']
 assert len(candidate_source)==6 and len(cr)==5
 for r in candidate_source[1:]:
  c=next(c for c in cr if str(c['ballot_number'])==r[0]);assert simple(c['candidate_name'])==simple(r[1]),('rerun candidate name',r)
  cid='rerun:10020:'+r[0];rosters[cid]={'id':cid,'number':r[0],'name':c['candidate_name'],'party':c['party_name'],'officialElected':c['elected_official'],'candidacyRef':c['candidacy_id'],'gender':c['gender'],'incumbent':c['incumbent_at_election']}
 table=source['chiayi']['prof'];assert table[0][:3]==['行政區別','村里別','投開票所別'];assert len(table)==194
 admin={(r[0]+r[1],r[5]):r[0]+r[1]+r[3] for r in source['admin']['elbase'] if r[3]!='000' and r[4]=='0000'}
 groups=defaultdict(list);stations=set()
 for row_index,r in enumerate(table[1:],2):
  assert len(r)==16 and r[0] in ['東區','西區'] and r[1] and r[2].isdigit(),('unresolved station mapping',r[:3]);assert r[2] not in stations,('duplicate station',r[2]);stations.add(r[2]);vs=list(map(int,r[3:8]));v,i,b,e=map(int,[r[8],r[9],r[10],r[14]]);assert sum(vs)==v and v+i==b<=e
  groups[(r[0],r[1])].append((row_index,r[2],vs,{'valid_votes':v,'invalid_votes':i,'ballots_cast':b,'registered_voters':e}))
 assert len(stations)==193 and len(groups)==84
 for (town,village),rows in groups.items():
  p={f:sum(r[3][f] for r in rows) for f in rows[0][3]};votes=[['rerun:10020:'+str(n+1),sum(r[2][n] for r in rows)] for n in range(5)];uid='rerun:10020:'+hashlib.sha256((town+'|'+village).encode()).hexdigest()[:16]
  units.append({'id':uid,'county':'嘉义市','countyOfficial':'嘉義市','countyCode':'10020','town':simple(town),'townOfficial':town,'townCode':admin[('10020',town)],'name':simple(village),'nameOfficial':village,'sourceCode':None,'sourceCodeStatus':'not_in_source_pending','districtCode':'00','unitType':'village' if '、' not in village else 'combined','statistics':p,'votes':votes,'verification':'explicit_station_village_field_and_parent_reconciled','boundaryStatus':'missing','comparability':'unverified','sourceGrain':'explicit_station_village_mapping','stationIds':[r[1] for r in rows],'sourceRows':[r[0] for r in rows]})
 # Every canonical county statistic and every candidate must reconcile, including the rerun.
 assert len({u['countyCode'] for u in units})==22
 for code,parent in parents.items():
  group=[u for u in units if u['countyCode']==code];assert group
  for f in ['registered_voters','ballots_cast','valid_votes','invalid_votes']:
   assert sum(u['statistics'][f] for u in group)==parent[f],('canonical county statistic',code,f,sum(u['statistics'][f] for u in group),parent[f]);checks+=1
  for c in [c for c in canon.values() if c['contest_id']==parent['contest_id']]:
   actual=sum(v for u in group for cid,v in u['votes'] if rosters[cid]['candidacyRef']==c['candidacy_id']);assert actual==c['votes'],('canonical candidate total',code,c['candidate_name'],actual,c['votes']);checks+=1
 for (code,tid),expected in town_parents.items():
  group=[u for u in units if u['countyCode']==code and u['townCode']==tid]
  for f,v in expected.items():assert sum(u['statistics'][f] for u in group)==v,('town total',code,tid,f);checks+=1
 for expected in [t for t in canonical['townProfiles'] if t.get('office')=='mayor' and t['county']=='嘉义市']:
  group=[u for u in units if u['countyCode']=='10020' and u['town']==expected['town']]
  for f in ['registered_voters','ballots_cast','valid_votes','invalid_votes']:assert sum(u['statistics'][f] for u in group)==expected[f],('rerun town total',expected['town'],f);checks+=1
 assert len(units)==len({u['id'] for u in units})
 counties=[]
 for code in sorted(parents):
  us=[u for u in units if u['countyCode']==code];ids={cid for u in us for cid,v in u['votes']}
  election_date='2022-12-18' if code=='10020' else '2022-11-26'
  obj={'schemaVersion':1,'year':2022,'nature':'regular','electionDate':election_date,'office':'mayor','ballot':'regional','countyCode':code,'county':us[0]['county'],'candidates':[rosters[c] for c in sorted(ids)],'units':us,'provenance':provenance,'verification':{'cec':{'status':'record','delivery':'public_archive','files':provenance},'taiwanvotes':{'status':'unchecked'},'nccu':{'status':'unchecked'},'decision':'采用明确村里小计；嘉义市使用12月18日重行选举、原表明确村里字段汇总193所，村里编码未列则保留空。全候选、四项统计和上级均闭合；独立核验另列。'}}
  p=OUT/'2022-mayor-regional'/(code+'.json');save(p,obj);counties.append({'code':code,'name':obj['county'],'file':str(p.relative_to(ROOT)),'units':len(us),'villages':sum(u['unitType']=='village' for u in us),'combined':sum(u['unitType']=='combined' for u in us),'towns':len({u['townCode'] for u in us}),'electionDate':election_date})
 report={'id':'2022-mayor-regional','year':2022,'nature':'regular','office':'mayor','ballot':'regional','counties':counties,'unitCount':len(units),'candidateVoteCells':sum(len(u['votes']) for u in units),'parentChecks':checks,'boundaryVersion':None,'independentVerification':'pending','verification':'source_and_parent_reconciled','expectedVillageCount':None,'comparability':'unverified','sourceFiles':provenance,'stationMappings':193,'sourceCodeMissing':84}
 m=json.loads((OUT/'manifest.json').read_text());m['datasets']=[d for d in m['datasets'] if d['id']!=report['id']]+[report];m['datasets'].sort(key=lambda d:(-d['year'],d['office'],d['ballot']));save(OUT/'manifest.json',m)
 if (ROOT/'reports/village-precinct-intake.json').exists():
  from build_precinct_returns import main as rebuild_precincts
  rebuild_precincts()
 save(ROOT/'reports/village-2022-mayor-intake.json',{'dataset':report['id'],'countyCount':22,'units':report['unitCount'],'voteCells':report['candidateVoteCells'],'parentChecks':checks,'chiayiRerun':{'electionDate':'2022-12-18','stations':193,'sourceUnits':84,'sourceVillageCodes':'not_in_source_pending','mappingMethod':'explicit_original_village_column','allStationIds':sorted(stations,key=int)},'sourceFiles':provenance,'candidateGlyphRepairs':glyph_repairs})
 print(json.dumps({k:v for k,v in report.items() if k not in ['counties','sourceFiles']},ensure_ascii=False))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--source-cache');a=p.parse_args();build(a.source_cache)
