import json,gzip,collections,subprocess,re,hashlib
read=lambda p:json.load(open(p))
dir='sources/history-expansion/research/2026-kinmen-ordinary-ris-cec-official-code-111/'
P=read(dir+'evidence.json')
ro=read(dir+'roster.json');towns={t['deptCode']:t['deptName'] for t in ro['depts']};roster={(t['deptName'],v['liName']):'09020'+t['deptCode']+v['liCode'] for t in ro['depts'] for v in t['lis']}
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
   if l.startswith('09020'):
    r=l.split(',');ris[m][r[0]]=r
 else:
  for x in json.loads(b)['responseData']:
   if x['district_code'].startswith('09020'):ris[m][x['district_code']]=[x['statistic_yyymm'],x['site_id'],x['village']]
print('roster',len(roster),[len(a) for a in ris.values()])
import io,zipfile,xml.etree.ElementTree as E
raw='sources/villages/raw/2026/mayor/2026-kinmen-magistrate-villages/'
pdf=gzip.open(raw+'returns.pdf.gz','rb').read();assert hashlib.sha256(pdf).hexdigest()=='2609db6713acd64552435018b295e56d7c508cc66bd292dec16d95fa8f60dbb1'
ods=gzip.open(raw+'mapping.ods.gz','rb').read();assert hashlib.sha256(ods).hexdigest()=='c3998fd5e727c6f3a8e352b9558b68e9d398eb75fac37b7b77f436932e4b4d23'
z=zipfile.ZipFile(io.BytesIO(ods));root=E.fromstring(z.read('content.xml'));ns={'table':'urn:oasis:names:tc:opendocument:xmlns:table:1.0','text':'urn:oasis:names:tc:opendocument:xmlns:text:1.0'}
assignment={}
for row in root.findall('.//table:table-row',ns):
 a=[''.join(c.itertext()) for c in row.findall('table:table-cell',ns)]
 if not a:continue
 m=re.fullmatch(r'金門縣(.+?)第(\d{4})投開票所',a[0])
 if m:
  assert m[2] not in assignment;assignment[m[2]]=(m[1],a[3])
assert len(assignment)==101
pages=subprocess.check_output(['pdftotext','-layout','-f','1','-l','29','-','-'],input=pdf).decode().split('\f')
stat=['valid_votes','invalid_votes','ballots_cast','issued_not_cast','issued_ballots','unused_ballots','registered_voters'];fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];out={}
for o,pp in [('mayor',range(1,9)),('council',range(9,23)),('township',range(23,30))]:
 original={};labels={}
 for page in pp:
  t=pages[page-1];assert '115年11月28日' in t
  nums=re.findall(r'（(\d+)）',t);cols=nums+(stat+['turnout_percent'] if 'H=C/G' in t else [])
  for l in t.splitlines():
   m=re.match(r'^\s*(\S+)\s+(0\d{3})\s+([\d,].+)$',l)
   if not m:continue
   label,code,raw=m.groups();assert labels.setdefault(code,label)==label
   v=raw.split();assert len(cols)==len(v),(page,code,cols,v)
   row=original.setdefault(code,{});assert not(set(row)&set(cols))
   row.update({k:(x if k=='turnout_percent' else int(x.replace(',',''))) for k,x in zip(cols,v)})
 assert len(original)==101
 d=read('assets/village-elections/2026-'+o+'-regional/09020.json');cand={x['id']:str(x['number']) for x in d['candidates']};ac=[];hold=[]
 for u in d['units']:
  k=u['townOfficial'],u['nameOfficial'];r=roster.get(k);s=scope.get(k);why=[]
  if not r or not s:why.append('name_scope')
  else:
   if ris['11509'].get(r)!=[r,r[:8],k[1]] or any(ris[m].get(r)!=[m,'金門縣'+k[0],k[1]] for m in ['11510','11511']):why.append('ris')
   if r[-3:]!=s['liCode']:why.append('code')
   if sorted(a['tboxNo'] for a in s['tboxs'])!=sorted(u['stationIds']):why.append('station_set')
   if any(globalScope[a['tboxNo']]!=[(k,k[1])] for a in s['tboxs']):why.append('cross_scope')
  rows=[original[x] for x in u['stationIds']]
  if any(labels[x]!=k[1] or assignment[x]!=k for x in u['stationIds']):why.append('original_scope')
  if any(sum(x[f] for x in rows)!=u['statistics'][f] for f in fields):why.append('stats')
  if any(sum(x[cand[i]] for x in rows)!=v for i,v in u['votes']):why.append('votes')
  for row in rows: assert sum(row[cand[i]] for i,v in u['votes'])==row['valid_votes']
  if why:hold.append([u['id'],why])
  else:ac.append([u['id'],r,'not_in_source_pending',u['stationIds']])
  if not why:assert u['sourceCode']==r and u['sourceCodeStatus']=='official_ris_election_period_corroborated'
  else:assert u['sourceCode'] is None
 print(o,len(ac),sum(len(x[3]) for x in ac),len(hold),collections.Counter(y for x in hold for y in x[1]),hold[:20]);out[o]={'accepted':ac,'holds':hold}
for o,d in out.items():
 assert d['accepted']==P['ballots'][o]['acceptedRows'] and d['holds']==P['ballots'][o]['heldRows']
print('PASS original PDF+ODS source replay')
