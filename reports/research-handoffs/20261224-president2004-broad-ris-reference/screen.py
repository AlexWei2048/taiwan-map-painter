import pathlib as P,hashlib,json,gzip,zipfile,re,collections
pins=json.load(open('pins.json'));snap=[]
for label,url,f,sha,*_ in pins:
 b=P.Path('ris/'+f).read_bytes();assert hashlib.sha256(b).hexdigest()==sha;z=zipfile.ZipFile('ris/'+f)
 d={}
 for l in z.read(z.namelist()[0]).splitlines():
  m=re.match(rb'^(\d{11})(?:,\d{8},|,)?([^,]*),?\s*$',l.strip());assert m
  c,n=m.groups();d[c.decode()]=n.replace(b'\xa1\x40',b'').strip()
 snap.append((label,d))
towns=collections.defaultdict(list)
for label,d in snap:
 by=collections.defaultdict(dict)
 for k,v in d.items():by[k[:8]][k]=v
 for t,x in by.items():towns[t].append((label,x))
stable={t:rs[0][1] for t,rs in towns.items() if len(rs)==13 and all(x==rs[0][1] for _,x in rs)}
print('stable',len(stable),'total',len(towns),'villages',sum(len(x) for x in stable.values()))
held=collections.Counter(); result={};tot=collections.Counter()
for p in sorted(P.Path('assets/village-elections').glob('*/*.json')):
 try:d=json.load(open(p))
 except Exception:continue
 c=d['countyCode'];gpath=P.Path('assets/village-history/2011-01-01')/f'{c}-2008-reference.json'
 if not gpath.exists():continue
 g={x['id']:x for x in json.load(open(gpath))}
 ref=d.get('historicalReferenceScope',{}).get('unitCodes')
 if ref is None or d['historicalReferenceScope'].get('date')!='2011-01-01':held['no compatible reference scope']+=1;continue
 allRefs=set(ref)
 for k,x in d.items():
  if k!='historicalReferenceScope' and isinstance(x,dict) and 'unitCodes' in x: allRefs.update(x['unitCodes'])
 by=collections.defaultdict(list)
 for u in d['units']:by[u.get('townCode')].append(u)
 add={}
 for tc,us in by.items():
  if tc not in stable:continue
  rows=stable[tc]
  if len(us)!=len(rows) or any(u['unitType']!='village' for u in us):continue
  names=[u['nameOfficial'] for u in us]
  if len(set(names))!=len(names):continue
  code={v.decode('cp950','replace'):k for k,v in rows.items() if '�' not in v.decode('cp950','replace')}
  if len(code)!=sum('�' not in v.decode('cp950','replace') for v in rows.values()) or not set(code)<=set(names):continue
  if any(u['id'] in ref and u['nameOfficial'] in code and ref[u['id']]!=code[u['nameOfficial']] for u in us):continue
  for u in us:
   uid=u['id'];k=code.get(u['nameOfficial'])
   if uid in allRefs or not k or k in ref.values():continue
   f=g.get(k)
   if not f or f['nameOfficial']!=u['nameOfficial'] or f['townId']!=tc or f['townOfficial'].replace('臺','台')!=u['townOfficial'].replace('臺','台') or f.get('countyOfficial')!=u.get('countyOfficial'):continue
   if u.get('sourceCode') is not None:held['source code already set']+=1;continue
   if not all(isinstance(x[1],int) and x[1]>=0 for x in u['votes']):continue
   stats=u['statistics'];v=sum(x[1] for x in u['votes'])
   if not all(isinstance(stats.get(k),int) for k in ['registered_voters','ballots_cast','valid_votes','invalid_votes']) or v!=stats['valid_votes'] or stats['valid_votes']+stats['invalid_votes']!=stats['ballots_cast'] or stats['ballots_cast']>stats['registered_voters']:continue
   add[uid]={'mapId':k,'townCode':tc,'name':u['nameOfficial'],'voteCells':len(u['votes']),'specialEvidence':[k for k in u if 'Evidence' in k or 'Adjudication' in k or 'Supplement' in k]}
 if add:result[str(p)]=add;tot[p.parent.name]+=len(add)
print('candidates',tot,'files',len(result),'held',held);P.Path('screen.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
