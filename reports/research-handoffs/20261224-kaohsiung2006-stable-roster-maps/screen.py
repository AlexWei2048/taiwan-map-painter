import pathlib,json,hashlib,zipfile,re,collections
R=pathlib.Path('.')
old=json.load(open('reports/research-handoffs/20261222-2004-legislative-regional/20261224-raw-roster-proof.json'))
snap=[]
for label,url,f,sha,*_ in old['sourcePins']:
 b=(R/'ris'/f).read_bytes();assert hashlib.sha256(b).hexdigest()==sha
 z=zipfile.ZipFile(R/'ris'/f);d={}
 for l in z.read(z.namelist()[0]).splitlines():
  m=re.match(rb'^(\d{11})(?:,\d{8},|,)?([^,]*),?\s*$',l.strip())
  assert m,(label,l)
  c,n=m.groups();c=c.decode();assert c not in d;d[c]=n.replace(b'\xa1\x40',b'').strip()
 snap.append((label,d))
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def gsha(p):
 b=p.read_bytes();return hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()
towns=collections.defaultdict(dict)
for k,v in snap[0][1].items():towns[k[:8]][k]=v
stable={}
for tc,d in towns.items():
 if not all({k:v for k,v in x.items() if k.startswith(tc)}==d for _,x in snap):continue
 decoded={}
 for c,n in d.items():
  try:decoded[c]=n.decode('cp950')
  except UnicodeDecodeError:pass
 if len(set(decoded.values()))!=len(decoded):continue
 stable[tc]=(d,decoded)
print('stable towns',len(stable),'rows',sum(len(x[0]) for x in stable.values()))
results={};held=collections.Counter();used={}
for p in sorted(R.glob('assets/village-elections/200[68]-*/*.json')):
 d=json.load(p.open());c=d['countyCode'];gpath=R/'assets/village-history/2011-01-01'/f'{c}-2008-reference.json'
 if not gpath.exists():continue
 if d['electionDate'] not in ('2006-12-09','2008-01-12','2008-03-22'):continue
 g={x['id']:x for x in json.load(gpath.open())}
 ref=d.get('historicalReferenceScope',{}).get('unitCodes')
 if ref is None:held['no existing versioned reference scope']+=1;continue
 bytown=collections.defaultdict(list)
 for u in d['units']:bytown[u.get('townCode')].append(u)
 additions={};townproof={}
 for tc,us in bytown.items():
  if tc not in stable:continue
  raw,decoded=stable[tc]
  if len(us)!=len(raw) or any(u['unitType']!='village' for u in us):held['town total or non-single mismatch']+=1;continue
  names=[u['nameOfficial'] for u in us]
  if len(set(names))!=len(names):held['duplicate names']+=1;continue
  codes={n:c for c,n in decoded.items()}
  if not set(codes)<=set(names):held['decoded roster mismatch']+=1;continue
  if any(u['id'] in ref and u['nameOfficial'] in codes and ref[u['id']]!=codes[u['nameOfficial']] for u in us):held['existing map conflicts']+=1;continue
  tadd={}
  for u in us:
   uid=u['id'];code=codes.get(u['nameOfficial'])
   if uid in ref or not code or code in ref.values():continue
   f=g.get(code)
   if not f or [f.get('nameOfficial'),f.get('townId'),f.get('countyOfficial'),f.get('townOfficial')]!=[u['nameOfficial'],tc,u['countyOfficial'],u['townOfficial']] or not f.get('d'):held['no exact old geometry feature']+=1;continue
   if u.get('sourceCode') is not None or u.get('historicalHouseholdVillageCode') is not None or any('Evidence' in k or 'Adjudication' in k or 'Supplement' in k for k in u):held['special prior proof held']+=1;continue
   stats=u['statistics'];v=sum(x[1] for x in u['votes'])
   if not all(isinstance(x[1],int) and x[1]>=0 for x in u['votes']) or not all(isinstance(stats.get(k),int) for k in ['registered_voters','ballots_cast','valid_votes','invalid_votes']) or v!=stats['valid_votes'] or stats['valid_votes']+stats['invalid_votes']!=stats['ballots_cast'] or stats['ballots_cast']>stats['registered_voters']:
    held['vote/stat reconciliation unavailable']+=1;continue
   tadd[uid]={'mapId':code,'townCode':tc,'nameOfficial':u['nameOfficial'],'oldReportingCode':u.get('originalReportingCode'),'voteCells':len(u['votes'])}
  if tadd:
   townproof[tc]={'sourceUnits':len(us),'officialRoster':len(raw),'decoded':len(decoded),'additions':len(tadd)}
   used[tc]={'rows':{k:{'rawHex':v.hex(),'name':decoded.get(k)} for k,v in raw.items()},'snapshotHashes':[[label,hashlib.sha256(json.dumps({k:v.hex() for k,v in sorted(d.items()) if k.startswith(tc)},separators=(',',':')).encode()).hexdigest()] for label,d in snap]}
   additions.update(tadd)
 if additions:
  assert len(set(a['mapId'] for a in additions.values()))==len(additions)
  results[str(p)]={'before':len(ref),'after':len(ref)+len(additions),'sourceSha256':sha(p),'sourceGitBlob':gsha(p),'geometrySha256':sha(gpath),'geometryGitBlob':gsha(gpath),'geometryPath':str(gpath),'townProof':townproof,'additions':additions}
  print(p,len(additions),len(townproof),'before',len(ref))
proof={'base':'6df6aca160feb26fad0c661e1078067d01db7db2','sourcePins':old['sourcePins'],'exactElectionDayBoundary':False,'usedTownRosters':used,'files':results,'held':dict(held)}
pathlib.Path('screen200608.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2)+'\n')
print('TOTAL',sum(len(x['additions']) for x in results.values()),'files',len(results),'held',dict(held))
