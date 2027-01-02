import json,gzip,glob,csv,tarfile,xlrd,re,collections,io,html,zipfile,xml.etree.ElementTree as E,os,sys,pathlib,hashlib,copy
D=pathlib.Path(__file__).resolve().parent
R=D.parents[3];os.chdir(R)
PROOF=str(D.relative_to(R))+'/evidence.json'
def js(x):return (json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n').encode()
def sha(b):return hashlib.sha256(b).hexdigest()
def git(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def pin(p):
 b=pathlib.Path(p).read_bytes(); return dict(git=git(b),sha256=sha(b))
create='--create' in sys.argv
workbook,nov,oct=(pathlib.Path(x) for x in sys.argv[1:4]);assert sha(workbook.read_bytes())=='8470e1739da64e77b00e308355d1f55ac88cfa09e67e8e2da9275e17bc70c350'
assert sha(nov.read_bytes())=='1593da8a75139f9a88ec72a28c565685922174682504277252f579363972b252'
assert sha(oct.read_bytes())=='cfad23cd734b34a4b90d694f26ac288548521a546c447ce37e47c28a99fbc469'
identity=dict(kind='official_ris_cec_election_period',proofFile=PROOF,risMonths=['11509','11510','11511'],electionDate='2026-11-28')
report=dict(schemaVersion=1,scope='Existing positive original single villages, exact official code only; exclude #862 corrections, whole scope, zero units, glyph and named notes; no vote/map/legal-boundary change',sourcePRs=[803,819,829,862,864],electionDate='2026-11-28',countyCode='64000',workbook=dict(url='https://vote.cec.gov.tw/home/assets/all.zip',zipSHA256='29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d',sha256=sha(workbook.read_bytes())),october=dict(url='https://web.cec.gov.tw/api/file/f32a6a13-5c30-4943-84b6-e88a99ea9047.ods',sha256=sha(oct.read_bytes())),november=dict(url='https://web.cec.gov.tw/api/file/d94fe10e-91a2-4fce-8fbb-dd6cee3687a4.pdf',sha256=sha(nov.read_bytes())),shards=[])
src='sources/history-expansion/research/2026-kaohsiung-indigenous-council-village-returns/'
risPath='sources/history-expansion/research/2026-ris-cec-official-village-code-467/raw/'
ris=os.environ.get('RIS_ARCHIVES',risPath).rstrip('/')+'/'
report['risArchives']={risPath+pathlib.Path(f).name:pin(f) for f in sorted(glob.glob(ris+'115*.gz'))}
assert len(report['risArchives'])==9
report['sourceArchives']={f:pin(f) for f in [src+'original-votes-and-scopes.tar.gz',src+'station-ballot-statistics.json.gz',src+'original-village-units.json.gz']}
ststats={(r['electorate'],r['contestId'],r['station']):r for r in json.load(gzip.open(src+'station-ballot-statistics.json.gz','rt'))}

w=xlrd.open_workbook(str(workbook))
maps={m:{} for m in ['11509','11510','11511']}; site={m:{} for m in ['11510','11511']}
for c,t,n in csv.reader(gzip.open(ris+'11509.gz','rt')):
 if c.startswith('64000'):maps['11509'][t,n]=c
for m in ['11510','11511']:
 for f in glob.glob(ris+m+'-*.gz'):
  for x in json.load(gzip.open(f,'rt'))['responseData']:
   c=x['district_code']
   if c.startswith('64000'):maps[m][c[:8],x['village']]=c;site[m][x['site_id'][3:],x['village']]=c
assert len(maps['11509'])==893 and maps['11509']==maps['11510']==maps['11511'] and site['11510']==site['11511'];report['risExactVillages']=893
movePath='sources/history-expansion/research/2026-kaohsiung-indigenous-november-precinct-amendment/move-review.json';mv=json.load(open(movePath));report['moveReview']=dict(path=movePath,**pin(movePath));assert report['moveReview']['git']=='b76fd8617be30c08bcc913fa03262bf1f152ce6a'
scopeIndex={}
T='{urn:oasis:names:tc:opendocument:xmlns:table:1.0}'
root=E.fromstring(zipfile.ZipFile(oct).read('content.xml'));tab=next(t for t in root.iter(T+'table') if t.attrib[T+'name']=='115年直轄市議員選舉')
ods=[]; lastst=None
for row in tab.iter(T+'table-row'):
 a=[]
 for cell in row:
  a += [''.join(cell.itertext())]*int(cell.attrib.get(T+'number-columns-repeated',1))
 a+=['']*(10-len(a));m=re.search(r'第(\d+)投開票所',a[0])
 if m:lastst=m.group(1).zfill(4)
 ods.append((lastst,a))

with tarfile.open(src+'original-votes-and-scopes.tar.gz') as t:
 for b,num,fn in [('plains','03','平地原住民議員.csv'),('mountain','02','山地原住民議員.csv')]:
  j=json.load(t.extractfile('raw/scope'+num+'.json'))
  tv=collections.defaultdict(list)
  for r in csv.DictReader(io.StringIO(t.extractfile(fn).read().decode('utf-8-sig'))):
   if r['縣市']=='高雄市':tv[r['鄉鎮市區'],r['村里'],r['選區'],r['號次']].append(r)
  st=collections.defaultdict(list)
  li={}
  for d in j['depts']:
   for l in d['lis']:
    li[d['deptCode'],l['liName']]=l['liCode']
    for s in l['tboxs']:
     label=html.unescape(re.sub('<[^>]*>','',s['ScopeLiName']))
     if '不含' not in label:st[s['tboxNo']].append([d['deptCode'],l['liCode'],l['liName'],label])
  scopeIndex[b]=st
  extpath='reports/research-handoffs/20261225-kaohsiung-'+('plains-112' if b=='plains' else 'mountain-161')+'-exact/proof.json'
  ext=json.load(open(extpath));extById={x['id']:x for x in ext['rows']}
  newscope=json.load(open('reports/research-handoffs/20261224-kaohsiung-829-direct/scope-'+num+'.json'));newst=collections.defaultdict(list)
  for d in newscope['depts']:
   for v in d['lis']:
    for x in v['tboxs']:newst[x['tboxNo']].append([d['deptCode'],v['liCode'],v['liName'],x['ScopeLiName']])

  shard='assets/village-elections/2026-council-'+b+'/64000.json'
  original=json.load(open(shard));q=copy.deepcopy(original)
  if not create or any(u['sourceCode'] is not None for u in q['units']):
   for u in q['units']:
    if u['sourceCode'] is not None:
     assert u['sourceCodeStatus']=='official_ris_election_period_corroborated' and u['sourceCodeEvidence']==identity
     u['sourceCode']=None;u['sourceCodeStatus']='not_in_source_pending';del u['sourceCodeEvidence']
  suffix='\n' if b=='plains' else '';serialize=lambda x:js(x) if suffix else js(x)[:-1]
  old=serialize(q);assert git(old)=={'plains':'fb49d441d26ec9cb7437d331fade7cfbe911b9ef','mountain':'e21c728bbb9b29ecc7ab149a80457d0ed093dcfe'}[b]
  rp=dict(path=shard,ballot=b,oldBlob=git(old),oldSHA256=sha(old),suffix=suffix,sources={f:pin(f) for f in [extpath,'reports/research-handoffs/20261224-kaohsiung-829-direct/scope-'+num+'.json']},accepted=[],held=[])
  used=set()

  affected=set(); stations=set()
  for m in mv['items']:
   if m['ballot']!=b:continue
   affected.add((m['officialTown'],m['officialVillage']))
   stations.update([m['endpoints']['before'].split(':')[1],m['endpoints']['after'].split(':')[1]])
   for ep in m['endpoints'].values():
    e=mv['endpoints'][ep]['countingWorksheet'];affected.update((e['town'],v) for v in e['villageLabels'])
  for m in mv['separateIssues']:
   if m.get('ballot',b)!=b:continue
   affected.add((m['town'],m['village']));stations.update(m['station'].split('/'))
  good=[];hold=collections.defaultdict(list);F=['registered_voters','ballots_cast','valid_votes','invalid_votes']
  oldRef=dict(q['scopedReference']['unitCodes']);oldRef.update(q.get('plains112Reference',{}).get('unitCodes',{}));oldRef.update(q.get('mountain161Reference',{}).get('unitCodes',{}));oldRef.update(q.get('mountain862Reference',{}).get('unitCodes',{}))
  for u in q['units']:
   k=(u['townOfficial'],u['nameOfficial']);id=u['id'];reason=None
   if u['unitType']!='village':reason='whole'
   elif not u['statistics']['registered_voters']:reason='zero'
   elif k in affected or stations.intersection(u['stationIds']):reason='amendment hold'
   elif id not in oldRef:reason='no existing map'
   else:
    code=site['11510'].get(k)
    if not code or site['11511'].get(k)!=code or maps['11509'].get((code[:8],k[1]))!=code:reason='RIS exact'
    elif oldRef[id][0]!=code:reason='map code mismatch'
    elif not u['stationIds']:reason='station missing'
    elif id in extById:
      ex=extById[id];role='平地' if b=='plains' else '山地'
      eok=ex['row']==u and len(ex['active'])==1 and set(ex['active']).issubset(u['stationIds'])
      for station,note,orig in zip(u['stationIds'],ex['notice'],ex['originalStations']):
       eok &= note['station']==station and orig['town']==u['townOfficial'] and orig['labels']==[u['nameOfficial']]
       if station in ex['active']:
        eok &= newst[station]==[[u['cecTownId'],u['cecVillageId'],u['nameOfficial'],u['nameOfficial']]]
       else:
        eok &= not newst[station] and all(v==0 for v in orig['stats'].values()) and all(v==0 for v in orig['votes'].values())
       eok &= station not in ext['amendment']['allStationMentionPages']
       rr=note['rows']; special=[x for x in rr if role in x['role']]
       eok &= (len(special)==1 and special[0]['indigenous']==u['nameOfficial'] and special[0]['indigenousNeighbors']=='全里' and special[0]['note']=='') if station in ex['active'] else len(special)==0
       for x in rr:
        os,oa=ods[x['row']-1]
        eok &= os==station and oa[3:9]==[x['general'],x['generalNeighbors'],x['role'],x['indigenous'],x['indigenousNeighbors'],x['note']]
      if not eok:reason='paper extension exact scope/notes hold'
    elif any(not st[x] or any(t[0]!=u['cecTownId'] or t[2]!=k[1] for t in st[x]) for x in u['stationIds']):reason='scope station'
    elif any(t[1]!=li.get((u['cecTownId'],k[1])) for x in u['stationIds'] for t in st[x]):reason='scope village'
    if reason is None:
     s=w.sheet_by_name('第'+str(int(u['districtCode']))+'選舉區')
     rows=q['councilWorkbook2026']['rows'][id]; inds={c.split('\n')[0]:i for i,c in enumerate(s.row_values(2)) if '\n' in str(c)};nv=len(inds)
     nums={c['number']:dict(u['votes']).get(c['id'],0) for c in q['candidates'] if c['contestId']==u['contestId']}
     cs=collections.Counter();sums=collections.Counter();ss=[];rowvalid=True
     per=[]
     for i in rows:
      rr=s.row_values(i-1)
      if not rr[2] or rr[1]!=k[1]:rowvalid=False;break
      ss.append(str(rr[2]).zfill(4))
      st0=ss[-1]; stat={f:int(rr[col]) for f,col in [('registered_voters',3+nv+6),('ballots_cast',3+nv+2),('valid_votes',3+nv),('invalid_votes',3+nv+1)]}
      vot={n:int(rr[col]) for n,col in inds.items()}
      archived=ststats[(b,u['contestId'],st0)];assert archived['town']==u['townOfficial'] and archived['statistics']==stat
      if id in extById:
       exrow=extById[id]['originalStations'][u['stationIds'].index(st0)];assert exrow['stats']==stat
       assert {c['number']:exrow['votes'][c['id']] for c in q['candidates'] if c['contestId']==u['contestId']}==vot
      sums.update(stat);cs.update(vot);per.append(dict(station=st0,row=i,statistics=stat,candidateVotes=vot))
     if not rowvalid or ss!=u['stationIds']:reason='workbook row or glyph'
     elif dict(sums)!=u['statistics'] or dict(cs)!=nums:reason='workbook totals'
     elif any(len(tv[k[0],k[1],f'高雄市第{int(u["districtCode"])}選舉區',n])!=1 or int(tv[k[0],k[1],f'高雄市第{int(u["districtCode"])}選舉區',n][0]['得票數'])!=v for n,v in nums.items()):reason='TV raw name/vote'
   if reason:hold[reason].append(id);rp['held'].append(dict(id=id,reason=reason));continue
   assert not used.intersection(u['stationIds']);used.update(u['stationIds'])
   assert u['sourceCode'] is None and u['sourceCodeStatus']=='not_in_source_pending'
   good.append(id);rp['accepted'].append(dict(id=id,code=code,officialTown=u['townOfficial'],officialVillage=u['nameOfficial'],stationIds=u['stationIds'],officialWorkbook=per,scopeSource='paper-extension' if id in extById else 'original-CEC-profile',originalNoticeRows=extById[id]['notice'] if id in extById else None))
   u['sourceCode']=code;u['sourceCodeStatus']='official_ris_election_period_corroborated';u['sourceCodeEvidence']=identity
  assert len(good)=={'plains':663,'mountain':683}[b] and len({x['code'] for x in rp['accepted']})==len(good)
  rp['newBlob']=git(serialize(q));rp['newSHA256']=sha(serialize(q));report['shards'].append(rp)
  if create:pathlib.Path(shard).write_bytes(serialize(q))
  else:assert serialize(q)==pathlib.Path(shard).read_bytes()
  print(b,len(good),{k:len(v) for k,v in hold.items()})
  for k,v in hold.items():
   if k not in ['whole','zero','scope station']:print(k,v[:10])
  if 'scope station' in hold: print('scope station sample',hold['scope station'][:10])

if create:(D/'evidence.json').write_bytes(js(report))
else:assert report==json.loads((D/'evidence.json').read_bytes())
print('PASS 1346 exact positive code-only fields; actual workbook, original station statistics, TV, official CEC scopes, original ODS and November PDF hash, RIS 893 x 3')
