import pathlib,json,hashlib,csv,tarfile,zipfile,io,collections,re
P=pathlib.Path;J=lambda f:json.load(open(f));sha=lambda b:hashlib.sha256(b).hexdigest();git=lambda b:hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest();oldproof='reports/research-handoffs/20270101-2005-taitung-city-stable184/proof.json';Q=J(oldproof);T=J('reports/research-handoffs/20270101-2005-taoyuan-indigenous-stable524/proof.json');roster={r['name']:r['code']for r in Q['rows']};assert len(roster)==46 and Q['exactElectionDayBoundary'] is False
for p in [Q['originals'],T['originals'],Q['geometry']]:assert sha(P(p['file']).read_bytes())==p['sha256']
assert sha(P(Q['laterArchive']).read_bytes())==Q['laterSHA256'];a=tarfile.open(Q['originals']['file']);t=tarfile.open(T['originals']['file']);later=tarfile.open(Q['laterArchive']);
for r in Q['risChecks']:
 z=a.extractfile(r['file']).read() if 'file'in r else later.extractfile(r['artifact']).read();assert 'sha256'not in r or sha(z)==r['sha256'];z=zipfile.ZipFile(io.BytesIO(z));raw=z.read(z.namelist()[0]);rows={}
 for f in raw.splitlines():
  if not f.startswith(b'1001401'):continue
  c=f[:11].decode();part=f[11:].strip(b',\t ');cols=part.split(b',');name=cols[-1];n=name.decode('cp950').strip();assert n not in rows;rows[n]=c
 assert rows==roster
vbytes=t.extractfile('nccu-votes.csv').read();sbytes=t.extractfile('nccu-stats.csv').read();assert sha(vbytes)=='055f7c8f9878345421f6ee5b70f30f4c34bc757d586c5efa90cefcbc61db425c' and sha(sbytes)=='5529b74c3c16057dfa07ca40fe249b404327a78f03ad9bb5c59880a37e95a7dd';
V=list(csv.DictReader(io.StringIO(vbytes.decode('utf-8-sig'))));S=list(csv.DictReader(io.StringIO(sbytes.decode('utf-8-sig'))));geo=J(Q['geometry']['file']);ref=J(Q['ballots']['council']['sourceFile']);assert ref['taitungCity2005Stable46Reference']['proofSHA256']==sha(P(oldproof).read_bytes());out={}
proof=J('reports/research-handoffs/20270102-2005-taitung-city-indigenous84/proof.json')
for q0 in [proof[x] for x in ['priorCityProof','priorNccuProof','priorCityOriginals','priorCityLaterRosters','priorNccuOriginals','priorRegionalSource','geometry']]:
 b0=P(q0['path']).read_bytes();assert sha(b0)==q0['sha256'] and git(b0)==q0['gitBlob'] and len(b0)==q0['bytes']
for b,d,dd in [('plains','六','06'),('mountain','十四','14')]:
 p=J(f'assets/village-elections/2005-council-{b}/10014.json');u=[x for x in p['units']if x['town']=='台东市'];v=[x for x in V if x['選區']==f'臺東縣第{d}選區' and '臺東市' in x['里']];s=[x for x in S if x['縣市選區']==f'臺東縣第{d}選區' and '臺東市' in x['里']];sv={x['里'].split('臺東市')[1]:x for x in s};vv={(x['里'].split('臺東市')[1],int(x['號次'])):x for x in v};assert len(u)==len(s)==len(sv)==46 and len(vv)==len(v)==(230 if b=='plains' else 92)
 cec=[x for x in p['provenance']if x['id'].endswith('-D')];
 for q in cec:
  pf='sources/history-expansion/research/2005-taitung-city-indigenous84/'+b+'-'+q['id'].split('-')[-2]+'.json';assert sha(P(pf).read_bytes())==q['sha256']
 tp=next(x for x in J('sources/history-expansion/research/2005-taitung-city-indigenous84/'+b+'-profiles.json')[f'01_014_{dd}_000_0000']if x['area_name']=='台東市');tt=[x for x in J('sources/history-expansion/research/2005-taitung-city-indigenous84/'+b+'-tickets.json')[f'01_014_{dd}_000_0000']if x['area_name']=='台東市'];K=['registered_voters','ballots_cast','valid_votes','invalid_votes'];F=['里_選舉人數','里_投票數','里_有效票數','里_無效票數'];assert {int(k.split(':')[-1]):sum(dict(x['votes'])[k] for x in u) for k,_ in u[0]['votes']}=={q['cand_no']:q['ticket_num'] for q in tt};assert {k:sum(x['statistics'][k] for x in u if x['statistics'][k] is not None) for k in K}==dict(zip(K,[tp['votable_population'],tp['vote_ticket'],tp['valid_ticket'],tp['invalid_ticket']]))
 rows=[];hold=[]
 for x in u:
  n=x['nameOfficial'];code=roster[n];r=next(q for q in Q['rows']if q['name']==n);y=next(q for q in ref['units']if q['id']==r['councilId']);f=[g for g in geo if g['id']==code];assert len(f)==1 and f[0]['nameOfficial']==n and f[0]['townOfficial']=='臺東市' and f[0]['townId']=='10014010' and ref['taitungCity2005Stable46Reference']['unitCodes'][y['id']]==code and x['unitType']=='village' and x['sourceCode'] is None and x['nameOfficial']==y['nameOfficial'] and x['townOfficial']==y['townOfficial']=='台東市' and x['sourceGrain']=='nccu_aggregate_village_record'
  q=sv[n];qs=[vv[n,int(k.split(':')[-1])]for k,_ in x['votes']];assert all(int(e['里_得票數'])==n for e,(_,n)in zip(qs,x['votes']))
  for f,k in zip(F,K):
   if q[f]=='--':
    if x['statistics'][k] is not None:assert k=='invalid_votes' and x['invalidVotesBasis']=='derived_from_printed_cast_minus_valid' and x['statistics'][k]==x['statistics']['ballots_cast']-x['statistics']['valid_votes']
   else:assert x['statistics'][k]==int(q[f])
  item={'id':x['id'],'name':n,'code':code,'regionalId':y['id'],'originalVotes':qs,'originalStatistics':q,'formalStatistics':x['statistics'],'formalVotes':x['votes'],'invalidVotesBasis':x.get('invalidVotesBasis')};(hold if None in x['statistics'].values() else rows).append(item)
 assert len(rows)==(46 if b=='plains'else 38) and len(hold)==(0 if b=='plains'else 8);out[b]={'rows':rows,'hold':hold,'parentVotes':tt,'parentStatistics':tp}
print('RIS 20 periods × 46, raw NCCU 322 vote cells, 92 village rows and CEC 2 parents exact; 84 new geographic references, 8 unknown statistics held')
assert out==proof['ballotEvidence']
for b,pin in proof['ballots'].items():
 s=J(pin['sourceFile']);m=s.pop('taitungCity2005IndigenousStable84Reference')
 if 'taitungGuanshan2005Stable30Reference' in s:
  gf='reports/research-handoffs/20270102-2005-taitung-guanshan-stable30/proof.json';gb=P(gf).read_bytes();assert sha(gb)=='d3ae836f0bcb48032a704f59ceb234b48c596829651ef4c15f57efa3b2fa5297'
  g=json.loads(gb)['ballots']['council-'+b];gm=s.pop('taitungGuanshan2005Stable30Reference')
  assert gm['proofFile']==gf and gm['proofSHA256']==sha(gb) and gm['sourceFile']==g['sourceFile']==pin['sourceFile'] and gm['oldShardSHA256']==g['oldShardSHA256']==pin['oldShardSHA256'] and gm['unitCodes']=={r['id']:r['mapId'] for r in g['rows']} and gm['exactElectionDayBoundary'] is False
 assert m=={**pin,'proofSHA256':sha(P('reports/research-handoffs/20270102-2005-taitung-city-indigenous84/proof.json').read_bytes())} and sha((json.dumps(s,ensure_ascii=False,separators=(',',':'))+'\n').encode())==pin['oldShardSHA256']

