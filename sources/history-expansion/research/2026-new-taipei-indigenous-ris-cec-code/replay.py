import csv,gzip,json,hashlib,glob,pathlib,os,sys,re,html,xlrd,collections,copy
D=pathlib.Path(__file__).resolve().parent;R=D.parents[3];os.chdir(R)
def ser(x,suffix='\n'):return (json.dumps(x,ensure_ascii=False,separators=(',',':'))+suffix).encode()
def sha(x):return hashlib.sha256(x).hexdigest()
def git(x):return hashlib.sha1(b'blob '+str(len(x)).encode()+b'\0'+x).hexdigest()
def pin(p):
 b=pathlib.Path(p).read_bytes(); return dict(git=git(b),sha256=sha(b))
P=str(D.relative_to(R))+'/evidence.json';identity=dict(kind='official_ris_cec_election_period',proofFile=P,risMonths=['11509','11510','11511'],electionDate='2026-11-28')
A='sources/history-expansion/research/2026-new-taipei-council-indigenous-precincts/'
risP='sources/history-expansion/research/2026-ris-cec-official-village-code-467/raw/';ris=os.environ.get('RIS_ARCHIVES',risP).rstrip('/')+'/'
workbook=pathlib.Path(sys.argv[1]);create='--create' in sys.argv
assert sha(workbook.read_bytes())=='0e6dde15c0356f097d83466a7c6fdb34fe342fd428282f22881df7881804eaad'
index=json.load(open('sources/villages/2026-ntp-km-evidence.json'));F=['registered_voters','ballots_cast','valid_votes','invalid_votes']
archive={}
for f in sorted(glob.glob(A+'precincts-*.csv')):
 assert sha(pathlib.Path(f).read_bytes())==index['678']['sha256'][pathlib.Path(f).name]
 for r in csv.DictReader(open(f,encoding='utf-8-sig')):
  k=(r['contest_id'],r['station_code']);assert k not in archive
  archive[k]=dict(town=r['town_raw'],name=r['reporting_scope_raw'],status=r['reporting_scope_status'],statistics={f:int(r[f]) for f in F},votes={str(i+1):int(v) for i,v in enumerate(r['votes_in_ballot_order'].split(';'))},pages=r['return_pdf_pages'])
assert len(archive)==5442
wp='sources/research/2026-new-taipei-wulai-precincts/wulai-2026-precinct-returns.json';assert sha(pathlib.Path(wp).read_bytes())==index['675']['sha256'][pathlib.Path(wp).name]
for c in json.load(open(wp))['contests']:
 if c['office']!='council' or c['ballot'] not in ['plains','mountain']:continue
 cid='council:65000:'+str(c['council_district_number']).zfill(2)
 for r in c['precincts']:
  archive[cid,r['station_code']]=dict(town='烏來區',name=r['source_reporting_label'],status='single_as_printed' if r['vote_scope_kind']=='within_nominal_village' and len(r['reported_constituent_villages'])==1 else 'wulai_group_hold',statistics={f:r[f] for f in F},votes=r['candidate_votes'],pages=c['station_pdf_pages'])
assert len(archive)==5456
maps={m:{} for m in ['11509','11510','11511']};site={m:{} for m in ['11510','11511']}
for c,t,n in csv.reader(gzip.open(ris+'11509.gz','rt')):
 if c.startswith('65000'):maps['11509'][t,n]=c
for m in ['11510','11511']:
 for f in glob.glob(ris+m+'-*.gz'):
  for r in json.load(gzip.open(f,'rt'))['responseData']:
   c=r['district_code']
   if c.startswith('65000'):maps[m][c[:8],r['village']]=c;site[m][r['site_id'][3:],r['village']]=c
assert maps['11509']==maps['11510']==maps['11511'] and site['11510']==site['11511'] and len(maps['11509'])==1039
dirpath=D/'raw/directory.json';j=json.load(open(dirpath));directory={(d['deptCode'],v['liCode']):(d['deptName'],v['liName']) for d in j['depts'] for v in d['lis']};assert len(directory)==1039 and len(set(directory.values()))==1039
expectedDir={v:k for k,v in directory.items()}
proof=dict(schemaVersion=1,countyCode='65000',electionDate='2026-11-28',sourcePRs=[675,678],scope='Original positive singleton whole village scope only. Exclude merged/unresolved and zero-only rows; do not add station, vote, geometry, or legal boundary.',workbook=dict(url='https://vote.cec.gov.tw/home/assets/all.zip',sha256=sha(workbook.read_bytes())),officialDirectory=dict(url='https://info.cec.gov.tw/vote2026/static/json/dist/65000_deptLi.json',**pin(dirpath)),risArchives={risP+pathlib.Path(f).name:pin(f) for f in sorted(glob.glob(ris+'115*.gz'))},oldPdfEvidence={f:pin(f) for f in [*sorted(glob.glob(A+'precincts-*.csv')),wp,'sources/villages/2026-ntp-km-evidence.json']},shards=[])
assert len(proof['risArchives'])==9
w=xlrd.open_workbook(str(workbook))
for b,n,role,dist,oldhash in [('plains','03','平地','12','982df1bcf7f1de71f09c14b4336d2d59ba3f8deb'),('mountain','02','山地','13','e521d9cbf3e85577247c6a2ce5356c201b801d0b')]:
 cid='council:65000:'+dist;scope=D/('raw/scope-'+n+'.json');tvf=D/('raw/tv-'+role+'.csv')
 st=collections.defaultdict(set);vs=collections.defaultdict(set)
 for d in json.load(open(scope))['depts']:
  for l in d['lis']:
   k=directory[d['deptCode'],l['liCode']];assert l['liName']==k[1]
   for t in l['tboxs']:
    label=html.unescape(re.sub('<[^>]*>','',t['ScopeLiName']))
    if '不含' in label:continue
    st[t['tboxNo']].add((k[0],k[1],d['deptCode'],l['liCode'],label));vs[k].add(t['tboxNo'])
 tv=collections.defaultdict(list)
 for r in csv.DictReader(open(tvf,encoding='utf-8-sig')):
  assert r['縣市']=='新北市' and r['選區']=='新北市第'+dist+'選舉區'
  tv[r['鄉鎮市區'],r['村里'],r['號次']].append(int(r['得票數']))
 sh=w.sheet_by_name('第'+str(int(dist))+'選舉區');inds={c.split('\n')[0]:i for i,c in enumerate(sh.row_values(2)) if '\n' in str(c)};nv=len(inds);raw={};town=None;prev=None
 for i in range(5,sh.nrows):
  a=sh.row_values(i)
  if a[0]:town=a[0]
  if a[2] and str(a[2]).isdigit():
   s=str(a[2]).zfill(4);assert s not in raw;raw[s]=dict(row=i+1,town=town,labels=[a[1]],statistics={f:int(a[col]) for f,col in [('registered_voters',3+nv+6),('ballots_cast',3+nv+2),('valid_votes',3+nv),('invalid_votes',3+nv+1)]},votes={n:int(a[col]) for n,col in inds.items()});prev=s
  elif a[1] and not a[0] and prev:raw[prev]['labels'].append(a[1])
 # Exact current formal units, no re-aggregation/rewriting.
 f='assets/village-elections/2026-council-'+b+'/65000.json';x=json.load(open(f));old=copy.deepcopy(x);suffix='\n' if pathlib.Path(f).read_bytes().endswith(b'\n') else ''
 if not create:
  for u in old['units']:
   if u['sourceCode'] is not None:
    assert u['sourceCodeStatus']=='official_ris_election_period_corroborated' and u['sourceCodeEvidence']==identity;u['sourceCode']=None;u['sourceCodeStatus']='not_in_source_pending';del u['sourceCodeEvidence']
 assert git(ser(old,suffix))==oldhash
 q=copy.deepcopy(old);num={c['id']:c['number'] for c in old['candidates']};groups={(u['townOfficial'],m) for u in old['units'] if u['unitType']!='village' for m in u['nameOfficial'].split('、')};accepted=[];held=[]
 report=dict(ballot=b,path=f,oldBlob=oldhash,oldSHA256=sha(ser(old,suffix)),suffix=suffix,scope=dict(url='https://info.cec.gov.tw/vote2026/static/json/tbox/65000/'+n+'65000.json',**pin(scope)),tv=dict(url='https://taiwanvotes.tw/data/csv/'+role+'原住民議員_2026_新北市.csv',**pin(tvf)),workbookStationCount=len(raw),accepted=accepted,held=held)
 for u in q['units']:
  k=u['townOfficial'],u['nameOfficial'];rsis=site['11510'].get(k);reason=None;rr=[];tally=collections.Counter();votes=collections.Counter();pos=set();extraZero=[]
  if u['unitType']!='village':reason='original group/unresolved'
  elif not u['statistics']['registered_voters']:reason='zero-only'
  elif k in groups:reason='overlap original whole/uncertain group'
  elif not rsis or k not in expectedDir:reason='exact RIS/CEC glyph or name absent'
  else:
   d,l=expectedDir[k];expect=(k[0],k[1],d,l,k[1])
   for s in u['stationIds']:
    a=raw.get(s);p=archive.get((cid,s))
    if not a or not p or a['labels']!=[k[1]] or a['town']!=k[0] or p['town']!=k[0] or p['name']!=k[1] or p['status']!='single_as_printed' or a['statistics']!=p['statistics'] or a['votes']!=p['votes']:
     reason='original PDF/workbook scope or row mismatch';break
    if a['statistics']['registered_voters']:
     if st[s]!={expect}:reason='positive station CEC scope not exact single';break
     pos.add(s)
    elif st[s] and st[s]!={expect}:reason='zero station contradictory CEC scope';break
    elif not a['statistics']['registered_voters'] and (any(a['statistics'].values()) or any(a['votes'].values())):reason='zero inconsistency';break
    tally.update(a['statistics']);votes.update(a['votes']);rr.append(dict(station=s,worksheetRow=a['row'],originalPDFPages=p['pages'],statistics=a['statistics'],votes=a['votes'],cecRows=sorted(st[s])))
   if reason is None:
    for s in vs[k]-set(u['stationIds']):
     a=raw.get(s);p=archive.get((cid,s))
     if not a or not p or a['town']!=k[0] or a['labels']!=[k[1]] or p['town']!=k[0] or p['name']!=k[1] or p['status']!='single_as_printed' or a['statistics']!=p['statistics'] or a['votes']!=p['votes'] or any(a['statistics'].values()) or any(a['votes'].values()) or st[s]!={expect}:
      reason='extra active CEC station not exact zero same village';break
     extraZero.append(s)
   if reason is None:
    expected={num[i]:v for i,v in u['votes']}
    if dict(tally)!=u['statistics'] or dict(votes)!=expected:reason='formal source totals differ'
    elif not pos:reason='no positive same-ballot jurisdiction'
    elif any(tv[*k,n]!=[v] for n,v in expected.items()):reason='current TV vote not exact'
  if reason:held.append(dict(id=u['id'],reason=reason));continue
  assert u['sourceCode'] is None and u['sourceCodeStatus']=='not_in_source_pending'
  u['sourceCode']=rsis;u['sourceCodeStatus']='official_ris_election_period_corroborated';u['sourceCodeEvidence']=identity
  accepted.append(dict(id=u['id'],code=rsis,cecTown=d,cecVillage=l,rows=rr,additionalZeroStations=sorted(extraZero)))
 report.update(newBlob=git(ser(q,suffix)),newSHA256=sha(ser(q,suffix)));proof['shards'].append(report)
 print(b,len(accepted),collections.Counter(h['reason'] for h in held))
 if create:pathlib.Path(f).write_bytes(ser(q,suffix))
 else:assert x==q
if create:pathlib.Path(P).write_bytes(ser(proof))
else:assert pathlib.Path(P).read_bytes()==ser(proof)
