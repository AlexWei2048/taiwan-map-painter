#!/usr/bin/env python3
"""Independent read-only replay of 2026 Changhua station HTML archives. No research code executed."""
import gzip, hashlib, json, tarfile, sys
from pathlib import Path
from collections import Counter, defaultdict
from html.parser import HTMLParser
ROOT=Path(__file__).resolve().parents[1]
OUT=Path(sys.argv[1]).resolve()
assert ROOT not in (OUT,*OUT.parents)
OUT.mkdir(parents=True,exist_ok=True)
FIELDS=('registered_voters','ballots_cast','valid_votes','invalid_votes')
BASE='a76456208f6e3eb5d55061527d10b92d0f0e07f0'
def sha(b):return hashlib.sha256(b).hexdigest()
def load(p):return json.loads(p.read_bytes())
def unpack(p,digest):
 b=p.read_bytes();assert sha(b)==digest,(p,sha(b))
 return json.loads(gzip.decompress(b))
def save(p,d):
 b=(json.dumps(d,ensure_ascii=False,indent=2)+'\n').encode();p.write_bytes(b);return sha(b)
class Table(HTMLParser):
 def __init__(self,b):
  super().__init__(convert_charrefs=True);self.body=False;self.row=None;self.cell=None;self.rows=[];self.feed(b.decode('utf-8-sig'))
 def handle_starttag(self,t,a):
  if t=='tbody':self.body=True
  if self.body and t=='tr':self.row=[]
  if self.row is not None and t=='td':self.cell=[]
 def handle_endtag(self,t):
  if t=='td' and self.cell is not None:
   self.row.append(''.join(self.cell).strip());self.cell=None
  if t=='tr' and self.row is not None:
   if self.row:self.rows.append(self.row)
   self.row=None
  if t=='tbody':self.body=False
 def handle_data(self,s):
  if self.cell is not None:self.cell.append(s)
def num(s):return int(s.replace(',','').strip())
def totals(rows,key):
 c=Counter()
 for r in rows:c.update(r[key])
 return dict(c)
h=load(ROOT/'assets/history-2026.json')
assert sha((ROOT/'assets/history-2026.json').read_bytes())=='e674ec410d4998676ae6c9d205e22f7574f49e3a5b8f0dfca38377bff5e5be92'
precinct=ROOT/'assets/village-precincts'
for p in precinct.glob('2026-*.json'):
 d=load(p)
 if not isinstance(d,dict) or d.get('office') not in ('mayor','township'):continue
 assert not any(isinstance(s,dict) and str(s.get('countyCode'))=='10007' for s in d.get('stations',[])),('already present',p)
configs=[
 ('mayor',779,'76a1420fe1b67d60fd45aae46709be588a07b931','county-magistrate','station-returns.json.gz','bd5a38df53ebbc135eb067e3a6eb8a699039e2a2dbcab99942aa4acf038b6a37','3720c8bc39b3b7f13129e6696463964d0b8f3b8d3de6a238d0982a329a320630','2e90f69b9182fc286bac180e4953e2a07dc5281778d23599c93b4b9b5d9b55c2',1,4348),
 ('township',780,'4d6913777ea5d84e364403b74bdc7f19024ce192','township-executive','precinct-returns.json.gz','521ca305e5071b032d8955f7758867287a1133f0982e2b15971f2858dcac737e','5e53cc5c760c9df847f5e0611a3b570aa3343fc0301dfe60376ff1078fc0d8a0','dea7457e67118110007b4a3ccd4caa1e3c06523294373b45e38625825b525f2c',26,2317)]
receipt={};denoms={}
for office,pr,head,slug,filename,digest,manifestsha,vsha,ncont,want in configs:
 rel=Path('sources/history-expansion/research')/('2026-changhua-'+slug+'-village-returns')
 src=ROOT/rel
 rows=unpack(src/filename,digest);manifest=unpack(src/'source-manifest.json.gz',manifestsha)
 vp=ROOT/f'assets/village-elections/2026-{office}-regional/10007.json'
 assert sha(vp.read_bytes())==vsha
 v=load(vp);assert len(v['units'])==591
 index={};units={}
 for u in v['units']:
  assert u['id'] not in units;units[u['id']]=u
  for sn in u['stationIds']:
   assert sn not in index;index[sn]=u
 assert len(index)==len(rows)==1087
 cids={u['contestId'] for u in units.values()}
 contests={c['contest_id']:c for c in h['contests'] if c['contest_id'] in cids}
 candidates={c['candidacy_id']:c for c in h['candidacies'] if c['contest_id'] in cids}
 assert len(contests)==ncont
 bynum={(c['contest_id'],str(int(c['ballot_number']))):c['candidacy_id'] for c in candidates.values()}
 assert len(bynum)==len(candidates)
 needed=set()
 for s in rows:
  loc=s['source'] if office=='mayor' else s['sources']
  needed.update((loc['votePage' if office=='mayor' else 'votes'],loc['statisticsPage' if office=='mayor' else 'statistics']))
 # The original HTML members are read as bytes, never extracted or executed.
 names={Path(x).name:x for x in needed};assert len(names)==len(needed)
 tables={}
 for archive in sorted(src.glob('raw-*.tar.gz')):
  with tarfile.open(archive,'r:gz') as t:
   for m in t:
    n=Path(m.name).name
    if not m.isfile() or n not in names:continue
    k=names[n];b=t.extractfile(m).read()
    assert sha(b)==manifest[k]['sha256'],(k,sha(b),manifest[k])
    parsed=Table(b).rows
    if k in tables:assert tables[k]==parsed
    tables[k]=parsed
 assert set(tables)==needed,('missing original HTML', sorted(needed-set(tables))[:10])
 groups=defaultdict(list);cg=defaultdict(list);out=[];seen=set();cells=0
 for s in rows:
  sn=s['station'];assert sn not in seen and sn in index;seen.add(sn)
  u=index[sn];cid=s['contestId']
  assert cid==u['contestId'] and s['town']==u['townOfficial'] and s['rawVillage']==u['nameOfficial']
  assert s['office']==office and s['electionDate']=='2026-11-28' and s['countyCode']=='10007' and s['electorate']=='regional'
  loc=s['source'] if office=='mayor' else s['sources']
  vk=loc['votePage' if office=='mayor' else 'votes'];sk=loc['statisticsPage' if office=='mayor' else 'statistics']
  assert Path(vk).name.startswith('TC_' if office=='mayor' else 'TD_')
  assert Path(sk).name.startswith('SC_' if office=='mayor' else 'SD_')
  vr=tables[vk];assert all(len(r)==7 for r in vr)
  vv={bynum[cid,str(num(r[1]))]:num(r[4]) for r in vr}
  assert len(vv)==len(vr) and vv==s['candidateVotes']
  assert set(vv)=={k for k,c in candidates.items() if c['contest_id']==cid}
  sr=[r for r in tables[sk] if len(r)==6 and r[0].strip().zfill(4)==sn]
  assert len(sr)==1,(sk,sn,sr)
  st=dict(zip(FIELDS,map(num,sr[0][1:5])))
  assert st==s['statistics'] and min(st.values())>=0 and min(vv.values())>=0
  assert sum(vv.values())==st['valid_votes'] and st['valid_votes']+st['invalid_votes']==st['ballots_cast']<=st['registered_voters']
  groups[u['id']].append({'statistics':st,'votes':vv});cg[cid].append({'statistics':st,'votes':vv});cells+=len(vv)
  denoms.setdefault(office,{})[sn]=st['registered_voters']
  out.append(dict(countyCode='10007',contestId=cid,station=sn,townOfficial=u['townOfficial'],townCode=u['townCode'],existingVillageId=u['id'],scopeStatus='already_published_same_ballot_station_reference',villageOriginal=u['nameOfficial'],statistics=st,statisticsSource=manifest[sk],votes=[dict(candidateId=k,number=int(candidates[k]['ballot_number']),votes=x,source=manifest[vk]) for k,x in sorted(vv.items())]))
 assert seen==set(index) and cells==want and len(groups)==591
 for uid,rr in groups.items():
  assert totals(rr,'statistics')==units[uid]['statistics'],uid
  assert totals(rr,'votes')==dict(units[uid]['votes']),uid
 for cid,rr in cg.items():
  assert totals(rr,'statistics')=={k:contests[cid][k] for k in FIELDS},cid
  assert totals(rr,'votes')=={k:c['votes'] for k,c in candidates.items() if c['contest_id']==cid},cid
 data=dict(schemaVersion=1,status='station_archive',baselineMain=BASE,date='2026-11-28',office=office,ballot='regional',county='彰化县',countyCode='10007',noNewVillageMapping=True,source=dict(pr=pr,head=head,path=str(rel/filename),sha256=digest,manifestSha256=manifestsha),primary={'cec':'record','nccu':'unchecked_at_station_grain','taiwanvotes':'unchecked_at_station_grain'},stations=out)
 name=f'2026-{office}-regional-changhua.json'
 receipt[office]=dict(file=name,sha256=save(OUT/name,data),stationRows=len(out),voteCells=cells,statisticsFields=len(out)*4,villageControls=len(groups),contestCount=len(cg),originalHTMLFiles=len(tables))
 print(office,receipt[office],flush=True)
assert set(denoms['mayor'])==set(denoms['township'])
diff=sum(denoms['mayor'][x]!=denoms['township'][x] for x in denoms['mayor'])
assert diff==716,diff
summary=dict(schemaVersion=1,baselineMain=BASE,groups=receipt,stationRows=2174,voteCells=6665,statisticsFields=8696,differentRegisteredStationCount=diff,newVillageVoteCells=0,newVillageMappings=0,newExactBoundaries=0,limits=['Archived CEC HTML hash and independent parse; not new download','No historical boundary certification','Do not conflate ballot denominators','Candidate only; not published'])
save(OUT/'receipt.json',summary)
print(json.dumps(summary,ensure_ascii=False))
