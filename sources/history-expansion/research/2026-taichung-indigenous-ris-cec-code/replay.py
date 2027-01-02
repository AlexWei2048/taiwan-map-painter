import csv,gzip,json,hashlib,glob,pathlib,os,sys,re,html,xlrd,collections,copy
D=pathlib.Path(__file__).resolve().parent;R=D.parents[3];os.chdir(R)
def ser(x):return (json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n').encode()
def sha(b):return hashlib.sha256(b).hexdigest()
def git(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def pin(p):
 b=pathlib.Path(p).read_bytes();return dict(git=git(b),sha256=sha(b))
P=str(D.relative_to(R))+'/evidence.json';identity=dict(kind='official_ris_cec_election_period',proofFile=P,risMonths=['11509','11510','11511'],electionDate='2026-11-28')
A='sources/history-expansion/research/2026-taichung-indigenous-council-village-returns/'
risP='sources/history-expansion/research/2026-ris-cec-official-village-code-467/raw/'
workbook=pathlib.Path(sys.argv[1]);create='--create' in sys.argv
assert sha(workbook.read_bytes())=='d6e62ed4176adaf1c61006d09239249cafe8133b2f159565ae55d2b44658a67f'
F=['registered_voters','ballots_cast','valid_votes','invalid_votes'];source=json.load(open(A+'sources.json'))
arch=json.load(gzip.open(A+'station-ballot-statistics.json.gz'));archive={(x['contestId'],x['station']):x for x in arch};assert len(archive)==3960
maps={m:{} for m in ['11509','11510','11511']};site={m:{} for m in ['11510','11511']}
for c,t,n in csv.reader(gzip.open(risP+'11509.gz','rt')):
 if c.startswith('66000'):maps['11509'][t,n]=c
for m in ['11510','11511']:
 for f in glob.glob(risP+m+'-*.gz'):
  for r in json.load(gzip.open(f,'rt'))['responseData']:
   c=r['district_code']
   if c.startswith('66000'):maps[m][c[:8],r['village']]=c;site[m][r['site_id'][3:],r['village']]=c
assert maps['11509']==maps['11510']==maps['11511'] and site['11510']==site['11511'] and len(maps['11509'])==625
dirpath=D/'raw/directory.json';directory={(d['deptCode'],v['liCode']):(d['deptName'],v['liName']) for d in json.load(open(dirpath))['depts'] for v in d['lis']};assert len(directory)==625 and len(set(directory.values()))==625
expectedDir={v:k for k,v in directory.items()};w=xlrd.open_workbook(str(workbook))
proof=dict(schemaVersion=1,countyCode='66000',electionDate='2026-11-28',sourcePRs=[796,827],scope='Positive single original reporting village only; no split, new station, vote, geometry, or legal boundary.',workbook=dict(url='https://vote.cec.gov.tw/home/assets/all.zip',**pin(workbook)),officialDirectory=dict(url='https://info.cec.gov.tw/vote2026/static/json/dist/66000_deptLi.json',**pin(dirpath)),risArchives={f:pin(f) for f in sorted(glob.glob(risP+'115*.gz'))},oldEvidence={A+f:pin(A+f) for f in ['sources.json','station-ballot-statistics.json.gz']},shards=[])
assert len(proof['risArchives'])==9
for b,n,role,ds,oldhash in [('plains','03','平地',[15],'bd2a46f95e17216db9dd5d49314b4ecb5cf79dc0'),('mountain','02','山地',[16,17],'575c95605cdb86c43623960a6ac1c93b48874bea')]:
 scope=D/('raw/scope-'+n+'.json');tvf=D/('raw/tv-'+role+'.csv')
 assert sha(scope.read_bytes())==source['raw/scope'+n+'.json']['sha256'] and sha(tvf.read_bytes())==source[role+'原住民議員.csv']['sha256']
 st=collections.defaultdict(set);vs=collections.defaultdict(set)
 for d in json.load(open(scope))['depts']:
  for l in d['lis']:
   k=directory[d['deptCode'],l['liCode']];assert l['liName']==k[1]
   for t in l['tboxs']:
    label=html.unescape(re.sub('<[^>]*>','',t['ScopeLiName']))
    if '不含' in label:continue
    st[t['tboxNo']].add((*k,d['deptCode'],l['liCode'],label));vs[k].add(t['tboxNo'])
 tv=collections.defaultdict(list)
 for r in csv.DictReader(open(tvf,encoding='utf-8-sig')):
  assert r['縣市']=='臺中市'
  tv[r['選區'],r['鄉鎮市區'],r['村里'],r['號次']].append(int(r['得票數']))
 raw={}
 for dist in ds:
  sh=w.sheet_by_name('第'+str(dist)+'選舉區');inds={c.split('\n')[0]:i for i,c in enumerate(sh.row_values(2)) if '\n' in str(c)};nv=len(inds);town=prev=None
  for i in range(5,sh.nrows):
   a=sh.row_values(i)
   if a[0]:town=a[0]
   if a[2] and str(a[2]).isdigit():
    sid=str(a[2]).zfill(4);k=(str(dist),sid);assert k not in raw;raw[k]=dict(row=i+1,town=town,labels=[a[1]],statistics={f:int(a[col]) for f,col in [('registered_voters',3+nv+6),('ballots_cast',3+nv+2),('valid_votes',3+nv),('invalid_votes',3+nv+1)]},votes={n:int(a[col]) for n,col in inds.items()});prev=k
   elif a[1] and not a[0] and prev:raw[prev]['labels'].append(a[1])
 f='assets/village-elections/2026-council-'+b+'/66000.json';x=json.load(open(f));old=copy.deepcopy(x)
 if not create:
  for u in old['units']:
   if u['sourceCode'] is not None:
    assert u['sourceCodeStatus']=='official_ris_election_period_corroborated' and u['sourceCodeEvidence']==identity;u['sourceCode']=None;u['sourceCodeStatus']='not_in_source_pending';del u['sourceCodeEvidence']
 assert git(ser(old))==oldhash
 q=copy.deepcopy(old);num={c['id']:c['number'] for c in old['candidates']};groups={(u['contestId'],u['townOfficial'],m) for u in old['units'] if u['unitType']!='village' for m in u['nameOfficial'].split('、')};accepted=[];held=[]
 report=dict(ballot=b,path=f,oldBlob=oldhash,oldSHA256=sha(ser(old)),scope=dict(url=source['raw/scope'+n+'.json']['url'],**pin(scope)),tv=dict(url=source[role+'原住民議員.csv']['url'],**pin(tvf)),workbookStationCount=len(raw),accepted=accepted,held=held)
 for u in q['units']:
  k=u['townOfficial'],u['nameOfficial'];dist=u['districtCode'];cid=u['contestId'];rsis=site['11510'].get(k);reason=None;rr=[];tally=collections.Counter();votes=collections.Counter();pos=set();extraZero=[]
  if u['unitType']!='village':reason='original group/unresolved'
  elif not u['statistics']['registered_voters']:reason='zero-only'
  elif (cid,*k) in groups:reason='overlap original whole/uncertain group'
  elif not rsis or k not in expectedDir:reason='exact RIS/CEC glyph or name absent'
  else:
   d,l=expectedDir[k];expect={(k[0],k[1],d,l,k[1])}
   if u['cecTownId']!=d or u.get('cecVillageId')!=l:reason='formal CEC direct code/name mismatch'
   for sid in u['stationIds'] if not reason else []:
    a=raw.get((dist,sid));p=archive.get((cid,sid))
    if not a or not p or a['labels']!=[k[1]] or a['town']!=k[0] or p['town']!=k[0] or a['statistics']!=p['statistics']:
     reason='original station/workbook scope or statistics mismatch';break
    if a['statistics']['registered_voters']:
     if st[sid]!=expect or p['scopeStatus']!='explicit_scope_matches_original_unit' or p['originalUnitLabel']!=k[1] or p['evidenceOnlyScopeVillages']!=[k[1]]:reason='positive station CEC scope not exact single';break
     pos.add(sid)
    elif st[sid] and st[sid]!=expect:reason='zero station contradictory CEC scope';break
    elif any(a['statistics'].values()) or any(a['votes'].values()):reason='zero inconsistency';break
    tally.update(a['statistics']);votes.update(a['votes']);rr.append(dict(station=sid,worksheetRow=a['row'],statistics=a['statistics'],votes=a['votes'],cecRows=sorted(st[sid])))
   if reason is None:
    for sid in vs[k]-set(u['stationIds']):
     a=raw.get((dist,sid));p=archive.get((cid,sid))
     if not a or not p or a['town']!=k[0] or a['labels']!=[k[1]] or p['town']!=k[0] or a['statistics']!=p['statistics'] or any(a['statistics'].values()) or any(a['votes'].values()) or st[sid]!=expect:
      reason='extra active CEC station not exact zero same village';break
     extraZero.append(sid)
   if reason is None:
    exp={num[i]:v for i,v in u['votes']}
    if dict(tally)!=u['statistics'] or dict(votes)!=exp:reason='formal source totals differ'
    elif not pos:reason='no positive same-ballot jurisdiction'
    elif any(tv['臺中市第'+dist+'選舉區',*k,no]!=[v] for no,v in exp.items()):reason='current TV vote not exact'
  if reason:held.append(dict(id=u['id'],reason=reason));continue
  assert u['sourceCode'] is None and u['sourceCodeStatus']=='not_in_source_pending'
  u['sourceCode']=rsis;u['sourceCodeStatus']='official_ris_election_period_corroborated';u['sourceCodeEvidence']=identity
  accepted.append(dict(id=u['id'],code=rsis,cecTown=d,cecVillage=l,rows=rr,additionalZeroStations=sorted(extraZero)))
 report.update(newBlob=git(ser(q)),newSHA256=sha(ser(q)));proof['shards'].append(report)
 print(b,len(accepted),collections.Counter(h['reason'] for h in held))
 if create:pathlib.Path(f).write_bytes(ser(q))
 else:assert x==q
if create:pathlib.Path(P).write_bytes(ser(proof))
else:assert pathlib.Path(P).read_bytes()==ser(proof)
