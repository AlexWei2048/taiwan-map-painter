import json,gzip,tarfile,csv,io,collections,glob,hashlib,re,html
read=lambda p:json.load(open(p))
def cells(b):
 s=b.decode('utf-8-sig');return [[html.unescape(re.sub(r'<[^>]+>','',x)).strip() for x in re.findall(r'<td\b[^>]*>(.*?)</td>',row,re.S|re.I)] for row in re.findall(r'<tr\b[^>]*>(.*?)</tr>',s,re.S|re.I)]
def archive(p):
 manifest=read(p+'source-manifest.json'); out={}
 for f in glob.glob(p+'*.tar.gz'):
  t=tarfile.open(f)
  for m in t.getmembers():
   if not m.isfile():continue
   k=m.name.lstrip('./');b=t.extractfile(m).read()
   if k in manifest:assert hashlib.sha256(b).hexdigest()==manifest[k]['sha256'];out[k]=b
 return out
dir='sources/history-expansion/research/2026-lienchiang-ordinary-ris-cec-official-code-12/'
P=read(dir+'evidence.json')
ro=read(dir+'roster.json');towns={t['deptCode']:t['deptName'] for t in ro['depts']};roster={(t['deptName'],v['liName']):'09007'+t['deptCode']+v['liCode'] for t in ro['depts'] for v in t['lis']}
scope={};globalScope=collections.defaultdict(list)
for t in read(dir+'scope.json')['depts']:
 for v in t['lis']:
  k=(towns[t['deptCode']],v['liName']);scope[k]=v
  for a in v['tboxs']:globalScope[a['tboxNo']].append((k,a['ScopeLiName']))
ris={m:{} for m in ['11509','11510','11511']};pre=P
for e in pre['risOriginalArchives']:
 raw=open(e['archivePath'],'rb').read();assert hashlib.sha256(raw).hexdigest()==e['archiveSHA256'];rb=gzip.decompress(raw);assert hashlib.sha256(rb).hexdigest()==e['rawSHA256'];b=rb.decode();m=e['name'][:5]
 if m=='11509':
  for l in b.splitlines():
   if l.startswith('09007'):
    r=l.split(',');ris[m][r[0]]=r
 else:
  for x in json.loads(b)['responseData']:
   if x['district_code'].startswith('09007'):ris[m][x['district_code']]=[x['statistic_yyymm'],x['site_id'],x['village']]
print('roster',len(roster),[len(a) for a in ris.values()])
prefix='sources/history-expansion/research/2026-lienchiang-';p=prefix+'three-ballot-precinct-returns/';statsArc=archive(p);stats={}
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']
for x in csv.DictReader(open(p+'station-voting-statistics.csv','r')):
 if x['ballot']!='regional':continue
 url=x['source_url'].split('/zh-TW/')[-1];raw=statsArc[url];r=[a for a in cells(raw) if len(a)>=5 and a[0]==x['station']];assert len(r)==1,(url,x['station'])
 nums=[int(y.replace(',','')) for y in r[0][1:5]];assert nums==[int(x[f]) for f in fields]
 k=(x['office'],x['station']);assert k not in stats;stats[k]=x
out={}
for o in ['mayor','council','township']:
 p=prefix+'three-ballot-precinct-returns/';arc=archive(p);votes=collections.defaultdict(dict)
 for x in csv.DictReader(open(p+'station-votes.csv','r')):
  if x['office']!=o or x['ballot']!='regional':continue
  raw=arc[x['source_url'].split('/zh-TW/')[-1]];r=[a for a in cells(raw) if len(a)==7 and a[1]==x['candidate_number']];assert len(r)==1;assert int(r[0][4].replace(',',''))==int(x['votes'])
  assert x['candidate_id'] not in votes[x['station']];votes[x['station']][x['candidate_id']]=int(x['votes'])
 d=read('assets/village-elections/2026-'+o+'-regional/09007.json');ac=[];hold=[]
 for u in d['units']:
  k=u['townOfficial'],u['nameOfficial'];r=roster.get(k);s=scope.get(k);why=[]
  if u['unitType']=='combined':why.append('original_combined_unit_no_single_official_code')
  elif not r or not s:why.append('name_scope')
  else:
   if ris['11509'].get(r)!=[r,r[:8],k[1]] or any(ris[m].get(r)!=[m,'連江縣'+k[0],k[1]] for m in ['11510','11511']):why.append('ris')
   if r[-3:]!=s['liCode'] or r[:8]!=u['townCode']:why.append('code')
   if sorted(a['tboxNo'] for a in s['tboxs'])!=sorted(u['stationIds']):why.append('station_set')
   if any(globalScope[a['tboxNo']]!=[(k,k[1])] for a in s['tboxs']):why.append('cross_scope')
  rows=[stats[(o,x)] for x in u['stationIds']]
  if any((x['town_name'],x['district_id'])!=(k[0],u['contestId']) for x in rows):why.append('original_scope')
  if any(sum(int(x[f]) for x in rows)!=u['statistics'][f] for f in fields):why.append('stats')
  vv=collections.Counter()
  for x in u['stationIds']:vv.update(votes[x])
  if dict(vv)!=dict(u['votes']):why.append('votes')
  if why:hold.append([u['id'],why])
  else:ac.append([u['id'],r,'not_in_source_pending',u['stationIds']])
  if not why:assert u['sourceCode']==r and u['sourceCodeStatus']=='official_ris_election_period_corroborated'
  else:assert u['sourceCode'] is None
 print(o,len(ac),sum(len(x[3]) for x in ac),len(hold),collections.Counter(y for x in hold for y in x[1]),hold[:20]);out[o]={'accepted':ac,'holds':hold}
for o,d in out.items():
 assert d['accepted']==P['ballots'][o]['acceptedRows'] and d['holds']==P['ballots'][o]['heldRows']
print('PASS original source replay')
