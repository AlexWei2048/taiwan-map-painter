import json,pathlib,hashlib,collections
root=pathlib.Path('.');r=json.load(open('reports/research-handoffs/20261222-2004-legislative-regional/20261224-raw-roster-proof.json')); out={}; held=collections.Counter(); total=0
for p in sorted(root.glob('assets/village-elections/2004-president-regional/*.json')):
 d=json.load(open(p));c=d['countyCode'];gpath=root/'assets/village-history/2011-01-01'/f'{c}-2008-reference.json'
 if not gpath.exists():continue
 gh=hashlib.sha256(gpath.read_bytes()).hexdigest()
 assert gh==r['counties'][c]['geometrySha256'];g={x['id']:x for x in json.load(open(gpath))}
 ref=d.get('historicalReferenceScope',{}).get('unitCodes')
 if ref is None:held['no existing versioned reference scope']+=1;continue
 if d['electionDate'] not in ('2004-03-20',):held['different election date']+=1;continue
 bytown=collections.defaultdict(list)
 for u in d['units']:bytown[u.get('townCode')].append(u)
 additions={}; townproof={}
 for tc,us in bytown.items():
  t=r['towns'].get(tc)
  if not t:continue
  assert len(t['snapshotHashes'])==13
  if len(us)!=len(t['rows']) or any(u['unitType']!='village' for u in us):held['town total or non-single mismatch']+=1;continue
  names=[u['nameOfficial'] for u in us]
  if len(set(names))!=len(names):held['duplicate names']+=1;continue
  codes={row['name']:code for code,row in t['rows'].items() if code not in t['undecodable']}
  if len(codes)!=len(t['rows'])-len(t['undecodable']) or not set(codes)<=set(names):held['decoded name roster mismatch']+=1;continue
  if any(k!=tc and k.startswith(tc) for k in []):raise ValueError()
  # Existing reference associations, if any, must agree with exact official name+code.
  if any(u['id'] in ref and u['nameOfficial'] in codes and ref[u['id']]!=codes[u['nameOfficial']] for u in us):held['existing map conflicts']+=1;continue
  tadd={}
  for u in us:
   uid=u['id'];code=codes.get(u['nameOfficial'])
   if uid in ref or not code or code in ref.values():continue
   f=g.get(code)
   if not f or f['nameOfficial']!=u['nameOfficial'] or f['townId']!=tc or f['townOfficial'].replace('臺','台')!=u['townOfficial'].replace('臺','台'):continue
   special=[k for k in u if 'Evidence' in k or 'Adjudication' in k or 'Supplement' in k]
   if u.get('sourceCode') is not None or len(special)!=1 or special[0] not in ('northTaipeiOriginalEvidence','remaining2004OriginalEvidence'):continue
   e=u[special[0]]
   if not (u['verification']=='source_and_parent_reconciled' and u['sourceGrain']=='official_aggregate_village_record' and e['nccuName']==u['nameOfficial'] and r['counties'][c]['added'].get(e['decRosterId'])==code):held['special independent roster mismatch']+=1;continue
   if 'decRosterName' in e:assert e['decRosterName']==u['nameOfficial']
   if 'nccuStats' in e:assert e['nccuStats']==[u['statistics'][k] for k in ['registered_voters','ballots_cast','valid_votes','invalid_votes']]
   assert all(isinstance(x[1],int) and x[1]>=0 for x in u['votes'])
   stats=u['statistics'];v=sum(x[1] for x in u['votes'])
   if not all(isinstance(stats.get(k),int) for k in ['registered_voters','ballots_cast','valid_votes','invalid_votes']) or v!=stats['valid_votes'] or stats['valid_votes']+stats['invalid_votes']!=stats['ballots_cast'] or stats['ballots_cast']>stats['registered_voters']:
    held['vote/stat reconciliation unavailable']+=1;continue
   tadd[uid]={'mapId':code,'townCode':tc,'nameOfficial':u['nameOfficial'],'oldReportingCode':u.get('originalReportingCode'),'voteCells':len(u['votes'])}
  if tadd: townproof[tc]={'sourceUnits':len(us),'officialRoster':len(t['rows']),'decoded':len(codes),'undecodable':len(t['undecodable']),'additions':len(tadd)};additions.update(tadd)
 if additions:
  assert len(set(a['mapId'] for a in additions.values()))==len(additions)
  out[str(p)]={'priorReferenceCount':len(ref),'newCount':len(additions),'geometrySha256':gh,'sourceSha256':hashlib.sha256(p.read_bytes()).hexdigest(),'townProof':townproof,'additions':additions}
  total+=len(additions);print(p.parent.name,c,len(additions),len(townproof),len(ref))
print('TOTAL',total,'files',len(out),'held',dict(held));pathlib.Path('screen-2004-special.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
