#!/usr/bin/env python3
"""Import explicit CEC village subtotals. No station/address allocation.
Raw archives are reproducible inputs; every parent subtotal is an assertion.
"""
import argparse, csv, gzip, hashlib, io, json, re
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import quote
import requests
from opencc import OpenCC

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'assets/village-elections'
RAW=ROOT/'sources/villages/raw'
CC=OpenCC('t2s')
BALLOTS={'president':('president','regional','總統'), 'regional':('legislative','regional','區域立委'), 'party':('legislative','party','不分區政黨'), 'plains':('legislative','plains','平地立委'), 'mountain':('legislative','mountain','山地立委')}
def simple(s):return CC.convert(s.strip().replace('臺','台').replace('\ue006','塭').replace('\uf073','垅'))
def save(p,x):
 p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
def key(r):return tuple(r[:5])
def basekey(r):return (r[0],r[1],r[3],r[4])
def stats(r):
 v,i,b,e=map(int,r[6:10]);assert v+i==b<=e,('invalid profile',r);return dict(valid_votes=v,invalid_votes=i,ballots_cast=b,registered_voters=e)
def source(year,kind,refresh=False):
 folder=f'{year}總統立委/{BALLOTS[kind][2]}'
 def get(f):
  path=RAW/str(year)/kind/(f+'.gz');url='https://raw.githubusercontent.com/kiang/db.cec.gov.tw/master/voteData/'+quote(folder+'/'+('elbese.csv' if kind=='regional' and year==2024 and f=='elbase.csv' else f.replace('.csv','_P1.csv') if year==2016 and kind=='president' else f))
  if path.exists() and not refresh:raw=gzip.decompress(path.read_bytes())
  else:
   r=requests.get(url,timeout=(20,90));r.raise_for_status();raw=r.content
   path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(gzip.compress(raw,mtime=0))
  return f,raw,{'file':str(path.relative_to(ROOT)),'url':url,'sha256':hashlib.sha256(raw).hexdigest(),'access':'record','delivery':'public_archive_of_cec_original_files'}
 with ThreadPoolExecutor(max_workers=4) as ex:items=list(ex.map(get,['elbase.csv','elprof.csv','elctks.csv','elcand.csv']))
 return {f:list(csv.reader(io.StringIO(b.decode('utf-8-sig')))) for f,b,m in items},[m for f,b,m in items]
def build(year,kind,refresh=False):
 office,ballot,_=BALLOTS[kind];raw,provenance=source(year,kind,refresh)
 canonical=json.loads((ROOT/f'assets/history-{office}-{year}.json').read_text())
 county_names={tuple(r[:2]):r[5] for r in raw['elbase.csv'] if r[2]=='00' and r[3]=='000' and r[4]=='0000'}
 town_names={(r[0],r[1],r[3]):r[5] for r in raw['elbase.csv'] if r[3]!='000' and r[4]=='0000'}
 names={basekey(r):r[5] for r in raw['elbase.csv']}
 district_names={key(r):r[5] for r in raw['elbase.csv']}
 prof={key(r):stats(r) for r in raw['elprof.csv'] if r[5] in ('0000','0')}
 votes=defaultdict(dict)
 for r in raw['elctks.csv']:
  if r[5] not in ('0000','0'):continue
  k=key(r);assert r[6] not in votes[k],('duplicate vote',k,r[6]);votes[k][r[6]]=int(r[7])
 for k,ss in prof.items():
  if k not in votes and kind=='regional' and k[2]=='00' and k[3:] == ('000','0000'):continue # county/national profile across different candidacies
  assert sum(votes[k].values())==ss['valid_votes'],('candidate sum',k)
 rosters={}
 for r in raw['elcand.csv']:
  if r[-1].strip()=='Y':continue # deputy names share the ticket number
  cid=':'.join(r[:3]+[r[5]]);name=simple(r[6]);number=r[5]
  matches=[c for c in canonical['candidacies'] if str(c['ballot_number'])==number and simple(c['candidate_name'])==name]
  if kind=='party':
   match=next((x for x in canonical['rows'] if x.get('electorate')=='party' and simple(x['name'])==name),None)
   assert match,('party not in canonical data',name,number)
   candidate={'id':cid,'number':number,'name':match['name'],'party':match['party'],'officialElected':None,'listBallot':True}
  else:
   assert matches,('candidate not in canonical data',name,number)
   parties={c['party_name'] for c in matches};assert len(parties)==1,(name,parties)
   # Canonical source candidacies own biography and official elected status.
   c=next((m for m in matches if m['elected_official']==(r[14].strip()=='*')),None);assert c,('official elected mismatch',cid,name);candidate={'id':cid,'number':number,'name':c['candidate_name'],'party':c['party_name'],'candidacyRef':c['candidacy_id'],'officialElected':c['elected_official']}
  rosters[cid]=candidate
 units=[]
 for k,ss in prof.items():
  a,b,d,t,v=k
  if t=='000' or v=='0000':continue
  assert (a,b,t,v) in names,('missing source name',k)
  label=district_names.get(k,names[(a,b,t,v)]);county=county_names[(a,b)];town=town_names[(a,b,t)]
  members=label.split('、');unit_type='village' if len(members)==1 and v.isdigit() else 'combined'
  # CEC's own base directory defines membership. No name-only splitting of votes.
  membercodes=[]
  for m in members:
   found=[kk for kk,n in names.items() if kk[:3]==(a,b,t) and n==m and kk[3].isdigit() and kk[3]!='0000']
   if len(found)==1:membercodes.append(''.join(found[0]))
  if len(membercodes)!=len(members):membercodes=[]
  entries=[]
  for n,vote in votes[k].items():
   cid=':'.join([a,b,d,n]) if kind=='regional' else ':'.join(['00','000','01',n])
   assert cid in rosters,('missing candidate',cid,k)
   entries.append([cid,vote])
  units.append({'id':':'.join(k),'county':simple(county),'countyOfficial':county,'countyCode':a+b,'town':simple(town),'townOfficial':town,'townCode':a+b+t,'name':simple(label),'nameOfficial':label,'sourceCode':''.join([a,b,t,v]),'districtCode':d,'unitType':unit_type,'memberSourceCodes':membercodes,'statistics':ss,'votes':entries,'verification':'source_and_parent_reconciled','boundaryStatus':'missing','comparability':'unverified'})
 assert units,('no explicit village subtotals',year,kind)
 assert len({u['countyCode'] for u in units})==22,('county coverage',year,kind)
 if kind=='president':
  for c in canonical['national']['candidate_totals']:
   actual=sum(v for u in units for cid,v in u['votes'] if rosters[cid]['number']==str(c['number']))
   assert actual==c['votes'],('canonical national vote mismatch',year,c['name'])
 else:
  canonical_rows=[r for r in canonical['rows'] if r['electorate']==ballot and r['level']=='national']
  for cid,c in rosters.items():
   if kind=='regional':
    source_county=simple(county_names[tuple(cid.split(':')[:2])]);candidates=[m for m in canonical['candidacies'] if m['candidate_name']==c['name'] and str(m['ballot_number'])==c['number'] and any(ct['contest_id']==m['contest_id'] and ct['electorate']==ballot and simple(ct['county_name'])==source_county for ct in canonical['contests'])]
   else:candidates=[r for r in canonical_rows if simple(r['name'])==simple(c['name'])]
   assert len(candidates)==1,('ambiguous canonical candidate',cid,c['name'])
   assert sum(v for u in units for k,v in u['votes'] if k==cid)==candidates[0]['votes'],('canonical candidate vote mismatch',cid,c['name'])
 # Test all four statistics and every candidate against every source town/ballot subtotal.
 groups=defaultdict(list)
 for u in units:groups[(u['countyCode'][:2],u['countyCode'][2:],u['districtCode'],u['townCode'][5:])].append(u)
 checks=0
 for k,us in groups.items():
  p=(*k,'0000');assert p in prof,('missing parent',p)
  for field,value in prof[p].items():assert sum(u['statistics'][field] for u in us)==value,('parent profile difference',p,field);checks+=1
  for n,val in votes[p].items():assert sum(next((v for cid,v in u['votes'] if rosters[cid]['number']==n),0) for u in us)==val,('parent vote difference',p,n);checks+=1
 # County and all-region totals are independently present in CEC tables.
 for code in {u['countyCode'] for u in units}:
  us=[u for u in units if u['countyCode']==code];pk=(code[:2],code[2:],'00','000','0000')
  if pk in prof:
   for f,val in prof[pk].items():assert sum(u['statistics'][f] for u in us)==val,('county total',code,f);checks+=1
 counties=[]
 for code in sorted({u['countyCode'] for u in units}):
  us=[u for u in units if u['countyCode']==code];ids={cid for u in us for cid,v in u['votes']}
  obj={'schemaVersion':1,'year':year,'electionDate':f'{year}-01-'+('13' if year==2024 else '11' if year==2020 else '16'),'office':office,'ballot':ballot,'countyCode':code,'county':us[0]['county'],'candidates':[rosters[cid] for cid in sorted(ids)],'units':us,'provenance':provenance,'verification':{'nccu':{'status':'unchecked'},'taiwanvotes':{'status':'unchecked'},'cec':{'status':'record','delivery':'public_archive','files':provenance},'decision':'采用中选会原始格式的明确村里小计；已核候选人有效票和及乡镇/县市四项统计。公开镜像与独立来源未等同；三源独立核验仍待。'}}
  path=OUT/f'{year}-{office}-{ballot}'/(code+'.json');save(path,obj)
  counties.append({'code':code,'name':us[0]['county'],'file':str(path.relative_to(ROOT)),'units':len(us),'villages':sum(u['unitType']=='village' for u in us),'combined':sum(u['unitType']=='combined' for u in us),'towns':len({u['townCode'] for u in us})})
 report={'id':f'{year}-{office}-{ballot}','year':year,'office':office,'ballot':ballot,'counties':counties,'unitCount':len(units),'candidateVoteCells':sum(len(u['votes']) for u in units),'parentChecks':checks,'boundaryVersion':None,'verification':'source_and_parent_reconciled','independentVerification':'pending','expectedVillageCount':None,'comparability':'unverified','sourceFiles':provenance}
 print(json.dumps({k:v for k,v in report.items() if k not in ['counties','sourceFiles']},ensure_ascii=False));return report

def main():
 p=argparse.ArgumentParser();p.add_argument('--year',type=int,default=2024);p.add_argument('--ballots',nargs='+',choices=BALLOTS,default=['president']);p.add_argument('--refresh',action='store_true');args=p.parse_args()
 manifest_path=OUT/'manifest.json';manifest=json.loads(manifest_path.read_text()) if manifest_path.exists() else {'schemaVersion':1,'datasets':[],'geographyRegistry':'assets/village-geography.json'}
 for kind in args.ballots:
  report=build(args.year,kind,args.refresh);manifest['datasets']=[r for r in manifest['datasets'] if r['id']!=report['id']]+[report];save(manifest_path,manifest)
 manifest['nature']='regular';manifest['byElectionCoverage']='not_yet_catalogued'
 manifest['datasets'].sort(key=lambda r:(-r['year'],r['office'],r['ballot']));save(manifest_path,manifest)
 if (ROOT/'reports/village-precinct-intake.json').exists():
  from build_precinct_returns import main as rebuild_precincts
  rebuild_precincts()
if __name__=='__main__':main()
