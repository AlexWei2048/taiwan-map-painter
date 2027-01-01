import json,gzip,glob,csv,hashlib,pathlib,sys,copy,xlrd,collections
D=pathlib.Path(__file__).resolve().parent; R=D.parents[3]
P=str(D.relative_to(R))+'/evidence.json'
def raw(p):return (R/p).read_bytes()
def js(j):return (json.dumps(j,ensure_ascii=False,separators=(',',':'))+'\n').encode()
def sha(b):return hashlib.sha256(b).hexdigest()
def git(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def parse(p):return json.loads(raw(p))
F=['registered_voters','ballots_cast','valid_votes','invalid_votes']
oldStatus='cec_village_directory_code_separate'
identity=dict(kind='official_ris_cec_election_period',proofFile=P,risMonths=['11509','11510','11511'],electionDate='2026-11-28')
ris='sources/history-expansion/research/2026-ris-cec-official-village-code-467/raw/'
src='sources/history-expansion/research/2026-pingtung-council-precincts/'
scope='reports/research-handoffs/20261222-pingtung-2026-indigenous-villages/'
def screen(workbook,notice,create=False):
 assert sha(workbook.read_bytes())=='ab966eaa2e3c62c9ce65259a8641361fec6239892b47a4eaa9249a9b4a3dadc0'
 assert sha(notice.read_bytes())=='6dea64b8d18cc33054a44255a1f476a16e36122b15e36f6aa4039f659d1ace8b'
 w=xlrd.open_workbook(str(workbook)); maps={m:{} for m in identity['risMonths']}; pins={}
 for p in sorted((R/ris).glob('115*.gz')):
  name=p.name; m=name[:5]; pins[str(p.relative_to(R))]=dict(git=git(p.read_bytes()),sha256=sha(p.read_bytes()))
  rr=csv.reader(gzip.open(p,'rt')) if m=='11509' else ((r['district_code'],r['district_code'][:8],r['village']) for r in json.load(gzip.open(p,'rt'))['responseData'])
  for c,t,n in rr:
   if c.startswith('10013'):
    assert (t,n) not in maps[m];maps[m][t,n]=c
 assert maps['11509']==maps['11510']==maps['11511'] and len(maps['11509'])==443
 report=dict(schemaVersion=1,electionDate='2026-11-28',countyCode='10013',description='Only exact existing positive single-village ballot-scoped units; no map/legal-boundary change; no transfer or whole-group allocations.',sourcePRs=[681,685,865,869],officialWorkbook=dict(url='https://vote.cec.gov.tw/home/assets/all.zip',zipSHA256='29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d',memberSHA256=sha(workbook.read_bytes())),signedNotice=dict(url='https://web.cec.gov.tw/api/file/ca55e649-b85e-49ad-a5a8-5fa470ced522.pdf',sha256=sha(notice.read_bytes())),risArchives=pins,risExactCount=443,shards=[])
 for b,n in [('plains',220),('mountain',289)]:
  p=f'assets/village-elections/2026-council-{b}/10013.json'; before=parse(p); after=copy.deepcopy(before)
  if not create:
   for u in before['units']:
    if u['sourceCode'] is not None:
     assert u['sourceCodeStatus']=='official_ris_election_period_corroborated' and u['sourceCodeEvidence']==identity
     u['sourceCode']=None;u['sourceCodeStatus']=oldStatus;del u['sourceCodeEvidence']
  assert git(js(before))=={'plains':'75676eaea8973aab8ab91ef4c1337034c14ab4a7','mountain':'59ab55a007e4c0be6725ee437c6ae0a8edcc253c'}[b]
  q=dict(path=p,ballot=b,oldBlob=git(js(before)),oldSHA256=sha(js(before)),sources={},accepted=[],held=[])
  scp=scope+b+'-scope-sanitized.json'; cp=src+b+'.csv'; tp=scope+b+'-tv-replay.json'
  for f in [scp,cp,tp]:q['sources'][f]=dict(git=git(raw(f)),sha256=sha(raw(f)))
  st=collections.defaultdict(list)
  for r in parse(scp)['rows']:st[r[3]].append(r)
  rr={(r['contest_id'],r['station']):r for r in csv.DictReader((R/cp).open())}; tv=parse(tp)['matched']
  allstations=set(); nextj=copy.deepcopy(before)
  for u in nextj['units']:
   assert u['sourceCode'] is None
   reason=None
   if u['unitType']!='village':reason='original whole group not individual code'
   elif any(x in u['nameOfficial'] for x in ['寶厝','香楊','崎峯','崎峰','瓦磘']):reason='prior #869 scope or exact glyph hold'
   elif u['id'] not in before['scopedReference']['unitCodes']:reason='previous no map, separate geography hold'
   elif b=='mountain' and u['id']=='2026-11-28:council:10013:13:東港鎮:下廍里':reason='official workbook PUA 下 U+E02D 里, no glyph inference'
   if reason:q['held'].append(dict(id=u['id'],reason=reason));continue
   assert u['sourceCodeStatus']==oldStatus and u['statistics']['registered_voters']>0
   assert u['stationIds'] and not allstations.intersection(u['stationIds']);allstations.update(u['stationIds'])
   scopeRows=[]
   for station in u['stationIds']:
    r=st[station];assert r and all(x[:3]==[u['cecTownId'],u['cecVillageId'],u['nameOfficial']] for x in r);scopeRows.extend(r)
   code=maps['11509'][(u['townCode'],u['nameOfficial'])];assert code==before['scopedReference']['unitCodes'][u['id']][0]
   csvrows=[rr[(u['contestId'],i)] for i in u['stationIds']]
   assert all(r['reported_scope']==u['nameOfficial'] and r['historical_town']==u['townOfficial'] for r in csvrows)
   assert {f:sum(int(r[f]) for r in csvrows) for f in F}==u['statistics']
   nums={c['number']:dict(u['votes']).get(c['id'],0) for c in before['candidates'] if c['contestId']==u['contestId']}
   counts=collections.Counter()
   for r in csvrows:
    for token in r['candidate_votes_by_ballot_number'].split(';'):
     k,v=token.split(':');counts[k]+=int(v)
   assert dict(counts)==nums
   assert {k:val[0] for k,val in tv[u['id']].items()}==dict(u['votes'])
   s=w.sheet_by_name('第'+str(int(u['districtCode']))+'選舉區'); rows=before['councilWorkbook2026']['rows'][u['id']]
   inds={c.split('\n')[0]:i for i,c in enumerate(s.row_values(2)) if '\n' in str(c)}; nv=len(inds); cs=collections.Counter(); sums=collections.Counter()
   assert len(rows)==len(u['stationIds'])
   for i,station in zip(rows,u['stationIds']):
    rr0=s.row_values(i-1);assert str(rr0[2]).zfill(4)==station and rr0[1]==u['nameOfficial']
    for k,col in [('registered_voters',3+nv+6),('ballots_cast',3+nv+2),('valid_votes',3+nv),('invalid_votes',3+nv+1)]:sums[k]+=int(rr0[col])
    for k,col in inds.items():cs[k]+=int(rr0[col])
   assert dict(sums)==u['statistics'] and dict(cs)==nums
   q['accepted'].append(dict(id=u['id'],code=code,town=u['townOfficial'],village=u['nameOfficial'],stationIds=u['stationIds'],rows=rows,scopeRows=scopeRows))
   u['sourceCode']=code;u['sourceCodeStatus']='official_ris_election_period_corroborated';u['sourceCodeEvidence']=identity
  assert len(q['accepted'])==n and len({r['code'] for r in q['accepted']})==n
  q['newSHA256']=sha(js(nextj));q['newBlob']=git(js(nextj));report['shards'].append(q)
  if create:(R/p).write_bytes(js(nextj))
  else:assert js(nextj)==raw(p)
 if create:(D/'evidence.json').write_bytes(js(report))
 else:assert report==parse(P)
 print('PASS 509 exact code-only units, original workbook and notice SHA, CEC ballot station scope, TaiwanVotes, prior raw and RIS 443 x 3')
if __name__=='__main__':screen(pathlib.Path(sys.argv[1]),pathlib.Path(sys.argv[2]),'--create' in sys.argv)
