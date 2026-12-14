#!/usr/bin/env python3
"""Read-only replay of archived official web rows against independent XLS and current parent.
No research code is executed; output goes only to artifacts/; no legal mapping inferred."""
import argparse,csv,gzip,hashlib,io,json,re,zipfile
from collections import Counter,defaultdict
from pathlib import Path
from urllib.request import Request,urlopen
import xlrd

ROOT=Path(__file__).resolve().parents[1]
BASE='a84d19e52a11e3861acff7596496718d47790411'
DATE='2026-11-28'
URL='https://vote.cec.gov.tw/home/assets/all.zip'
ZIP_SHA='29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d'
BALLOTS=('regional','plains','mountain')
FIELDS=('valid_votes','invalid_votes','ballots_cast','registered_voters')
CONFIG={
 '10002':dict(county='宜兰县',stations=436,villages=237,districts=13,regionalVotes=2812,specialVotes=1308,prs=[713,719,720],dirs=[
 ('2026-yilan-council-regional-precinct-votes','97e676bfbb5d8275ca70d5bcd39a0173271de900'),
 ('2026-yilan-council-indigenous-precinct-votes','f59525aabbf7c696b7ac348b03b550ce6012d944'),
 ('2026-yilan-precinct-turnout','cb1792c8c09dddf5b3779aeb80d8f8e574d46ffc')],shard='1af4d3889d4dc3cff49a463a8f7029f738c7f503'),
 '10005':dict(county='苗栗县',stations=508,villages=277,districts=8,regionalVotes=5250,specialVotes=2032,prs=[731,735,738],dirs=[
 ('2026-miaoli-regional-council-precinct-votes','c3d7c040ac6abd31012c73fdf1e482cf0b3e1112'),
 ('2026-miaoli-indigenous-council-precinct-votes','b421ccc31cfea3227b473c4ad30981aae762e98a'),
 ('2026-miaoli-precinct-turnout','d1ddf2c1de8613766a553b2f74f1a61efb1b427f')],shard='31a94ff249b78a75c436da3dd1b36fe4ef9fb297')
}
def sha(b): return hashlib.sha256(b).hexdigest()
def blob(b): return hashlib.sha1(('blob '+str(len(b))+'\0').encode()+b).hexdigest()
def read(p,expected=None):
 b=(ROOT/p).read_bytes()
 if expected: assert blob(b)==expected,(p,'blob mismatch')
 return b
def num(v):
 if isinstance(v,float): assert v.is_integer() and v>=0,v; return int(v)
 assert re.fullmatch(r'\d[\d,]*',str(v)),v
 return int(str(v).replace(',',''))
def station(v): return str(num(v)).zfill(4)
def unique(rows,key):
 out={}
 for r in rows:
  k=key(r);assert k not in out,k;out[k]=r
 return out
def key(r): return (r['district_id'],station(r['station']))
def norm(s):return re.sub(r'\s+','',s)
def save(p,obj,check):
 b=(json.dumps(obj,ensure_ascii=False,separators=(',',':'))+'\n').encode()
 if check:assert p.read_bytes()==b,p
 else:
  p.parent.mkdir(parents=True,exist_ok=True)
  assert not p.exists() or p.read_bytes()==b,p
  p.write_bytes(b)
 return sha(b)
def fetch(p):
 if not p.exists():
  with urlopen(Request(URL,headers={'User-Agent':'island-palette-acceptance'}),timeout=180) as res:b=res.read()
  assert sha(b)==ZIP_SHA
  p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b)
 b=p.read_bytes();assert sha(b)==ZIP_SHA;return b
def run_county(code,cfg,history,archive,oldkeys,out,check):
 sources={};research=defaultdict(dict);rmeta={};statistics={}
 for j,(d,expected) in enumerate(cfg['dirs']):
  path=f"sources/history-expansion/research/{d}/"+('station-voting-statistics.csv.gz' if j==2 else 'station-candidate-votes.csv.gz')
  raw=read(path,expected);sources[path]={'blob':expected,'sha256':sha(raw)}
  for row in csv.DictReader(io.StringIO(gzip.decompress(raw).decode('utf-8-sig'))):
   assert row['election_date']==DATE and row['county_code']==code
   if row['office']!='council':
    assert j==2;continue
   k=key(row);meta=(row['ballot'],row['town_name'],row['town_code'])
   if j==2:
    assert k not in statistics,k
    statistics[k]=(meta,{f:num(row[f]) for f in FIELDS})
   else:
    n=num(row['candidate_number']);assert n not in research[k],(k,n)
    research[k][n]=(row['candidate_id'],num(row['votes']))
    assert k not in rmeta or rmeta[k]==meta,k;rmeta[k]=meta
 assert len(statistics)==len(research)==3*cfg['stations']
 assert research.keys()==statistics.keys()==rmeta.keys()
 shardpath=f'assets/village-elections/2026-council-regional/{code}.json'
 shardbytes=read(shardpath,cfg['shard']);shard=json.loads(shardbytes)
 units=unique(shard['units'],lambda u:u['id']);assert len(units)==cfg['villages']
 station_unit=unique(((station(s),u) for u in units.values() for s in u['stationIds']),lambda x:x[0]);assert len(station_unit)==cfg['stations']
 contests=unique((c for c in history['contests'] if c['contest_id'].startswith('council:'+code+':')),lambda c:c['contest_id'])
 assert len(contests)==cfg['districts']
 member,=[n for n in archive.namelist() if '縣表3-2-'+code in n and n.endswith('.xls')]
 xls=archive.read(member);book=xlrd.open_workbook(file_contents=xls)
 result={b:[] for b in BALLOTS};seen=set();uv,us=defaultdict(Counter),defaultdict(Counter);counts=defaultdict(Counter);scope_differences=[];candidate_total=0
 for cid,c in sorted(contests.items()):
  b=c['electorate'];assert b in BALLOTS and c['election_id']=='2026-council'
  district=int(cid.split(':')[-1]);sheet=book.sheet_by_name(f'第{district}選舉區')
  roster=unique((r for r in history['candidacies'] if r['contest_id']==cid),lambda r:num(r['ballot_number']))
  n=len(roster);candidate_total+=n;assert set(roster)==set(range(1,n+1))
  assert [num(str(sheet.cell_value(2,j)).split('\n')[0]) for j in range(3,n+3)]==list(range(1,n+1)),cid
  total=Counter();actual=defaultdict(Counter);printed={};town=None
  for i in range(5,sheet.nrows):
   row=sheet.row_values(i)
   if row[0]:
    town=row[0];assert not row[2] and town not in printed,(cid,i+1)
    printed[town]=[num(v) for v in row[3:n+10]]
   st=row[2]
   if not (str(st).isdigit() or (isinstance(st,float) and st.is_integer() and st>0)):continue
   s=station(st);k=(cid,s);assert k not in seen,k;seen.add(k)
   meta,expectedstats=statistics[k];assert meta==rmeta[k] and meta[0]==b and norm(meta[1])==norm(town),(k,meta,town)
   vec=[num(v) for v in row[3:n+10]]
   valid,invalid,cast,uncast,issued,unused,registered=vec[n:]
   assert sum(vec[:n])==valid and valid+invalid==cast<=registered and cast+uncast==issued and issued+unused==registered,k
   stats=dict(zip(FIELDS,(valid,invalid,cast,registered)));assert stats==expectedstats,(k,stats,expectedstats)
   assert set(research[k])==set(roster),(k,'roster')
   for no in roster:assert research[k][no]==(roster[no]['candidate_id'],vec[no-1]),(k,no,research[k][no],roster[no]['candidate_id'],vec[no-1])
   total.update(dict(enumerate(vec)));actual[town].update(dict(enumerate(vec)))
   cont=[];j=i+1
   while j<sheet.nrows and not sheet.cell_value(j,0) and not sheet.cell_value(j,2) and sheet.cell_value(j,1):
    assert not any(sheet.row_values(j)[3:]),(cid,j+1)
    cont.append(j);j+=1
   label=str(row[1])+''.join(str(sheet.cell_value(j,1)) for j in cont)
   uid=None
   if b=='regional':
    _,u=station_unit[s]
    assert u['contestId']==cid and norm(u['townOfficial'])==norm(town) and u['townCode']==meta[2],(k,'existing station mapping')
    uid=u['id'];us[uid].update(stats)
    if norm(label)!=norm(u['nameOfficial']):scope_differences.append(dict(contestId=cid,station=s,xls=label,existing=u['nameOfficial'],row=i+1,disposition='existing station association retained; raw labels both preserved; no new mapping'))
   votes=[]
   for no in range(1,n+1):
    candidate=roster[no]['candidate_id'];v=vec[no-1]
    if uid:uv[uid][candidate]+=v
    votes.append([candidate,no,v,xlrd.colname(no+2)])
   result[b].append(dict(countyCode=code,contestId=cid,station=s,townOfficial=town,unitId=uid,scopeStatus='existing_regional_mapping' if uid else 'raw_scope_only_no_village_allocation',originalVillageLabel=label,sourceSheet=sheet.name,sourceRow=i+1,continuationRows=[j+1 for j in cont],statistics=stats,votes=votes))
   counts[b].update(stationRows=1,voteCells=n,continuationRows=len(cont))
  assert actual.keys()==printed.keys(),cid
  for t,v in printed.items():assert [actual[t][i] for i in range(n+7)]==v,(cid,t,'town subtotal')
  counts[b]['townSubtotals']+=len(printed)
  assert [total[i] for i in range(n)]==[roster[j]['votes'] for j in range(1,n+1)],cid
  assert [total[i] for i in (n,n+1,n+2,n+6)]==[c[f] for f in FIELDS],cid
 assert seen==research.keys() and uv.keys()==us.keys()==units.keys()
 for uid,u in units.items():assert uv[uid]==dict(u['votes']) and us[uid]==u['statistics'],uid
 keys=set();output={}
 for b in BALLOTS:
  assert len(result[b])==cfg['stations'] and len({r['station'] for r in result[b]})==cfg['stations'],b
  for r in result[b]:
   k=(b,code,r['contestId'],r['station']);assert k not in oldkeys and k not in keys,k;keys.add(k)
   if b!='regional':assert r['unitId'] is None
  output[b]=save(out/code/(b+'.json'),dict(status='candidate_not_production',date=DATE,countyCode=code,office='council',ballot=b,sourcePRs=cfg['prs'],sourceWorkbook=member,workbookSha256=sha(xls),stations=result[b]),check)
 assert counts['regional']['voteCells']==cfg['regionalVotes']
 assert counts['plains']['voteCells']+counts['mountain']['voteCells']==cfg['specialVotes']
 return dict(countyCode=code,county=cfg['county'],sourcePRs=cfg['prs'],fixedSources=sources,workbook={'member':member,'sha256':sha(xls)},villageShardSha256=sha(shardbytes),counts={b:dict(counts[b]) for b in BALLOTS},totalStationRows=len(keys),totalVoteCells=sum(x['voteCells'] for x in counts.values()),statisticsFields=len(keys)*4,districts=len(contests),candidates=candidate_total,regionalVillagesChecked=len(units),scopeDifferences=scope_differences,outputSha256=output,newVillageVoteCells=0,newVillageMappings=0,newExactBoundaries=0)
def main():
 p=argparse.ArgumentParser();p.add_argument('--check',action='store_true');a=p.parse_args()
 out=ROOT/'artifacts/yilan-miaoli-council-replay'
 history=json.loads(read('assets/history-2026.json'))
 prior=json.loads(read('assets/village-precincts/2026-council-intake.json'))
 assert prior['totals']['stationRows']==40208 and prior['totals']['voteCells']==243432
 assert not set(CONFIG)&{c['code'] for c in prior['counties']}
 oldkeys=set()
 for f in prior['files']:
  raw=read(f['file']);assert sha(raw)==f['sha256']
  data=json.loads(raw);assert len(data['stations'])==f['stationRows'] and sum(len(r['votes']) for r in data['stations'])==f['voteCells']
  for r in data['stations']:
   k=(f['ballot'],r['countyCode'],r['contestId'],r['station']);assert k not in oldkeys;oldkeys.add(k)
 assert len(oldkeys)==40208
 with zipfile.ZipFile(io.BytesIO(fetch(ROOT/'artifacts/yilan-miaoli-cache/all.zip'))) as archive:
  reports=[run_county(code,cfg,history,archive,oldkeys,out,a.check) for code,cfg in CONFIG.items()]
 report=dict(status='official_replay_passed_candidate_only',baseline=BASE,sourceArchive={'url':URL,'sha256':ZIP_SHA},counties=reports,totalStationRows=sum(r['totalStationRows'] for r in reports),totalVoteCells=sum(r['totalVoteCells'] for r in reports),statisticsFields=sum(r['statisticsFields'] for r in reports),existingStationBallotKeys=len(oldkeys),overlapStationBallotKeys=0,productionWrites=0,newVillageVoteCells=0,newVillageMappings=0,newExactBoundaries=0,primary={'cec':'record','nccu':'unchecked','taiwanvotes':'unchecked'},remaining=['formal integration with latest main','special ballot legal mapping','exact historical geometry'])
 assert report['totalStationRows']==2832 and report['totalVoteCells']==11402 and report['statisticsFields']==11328
 save(out/'verification.json',report,a.check);print(json.dumps(report,ensure_ascii=False))
if __name__=='__main__':main()
