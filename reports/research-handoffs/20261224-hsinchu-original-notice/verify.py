import json,gzip,hashlib,re,collections as C,opencc,xlrd
from pathlib import Path
rd=lambda f:json.load(open(f))
cc=opencc.OpenCC('t2s'); sha=lambda b:hashlib.sha256(b).hexdigest()
bookbytes=gzip.open('original.xls.gz').read(); assert sha(bookbytes)=='c0715b52c21cd655aaa937a56f31b6c06c34fe68f372c16c627f23bf986fa8bd'
book=xlrd.open_workbook(file_contents=bookbytes); history=rd('history.json')
K=['registered_voters','ballots_cast','valid_votes','invalid_votes']; m=rd('map.json')
assert sha(Path('map.json').read_bytes())=='3d3879a6bf43a6300c26a45478c41883fea994cd8807d50fae422579367dd1f4'
maps={(x['town'],x['name']):x for x in m}; assert len(maps)==len(m)
def ksum(rows,k):
 c=C.Counter()
 for row in rows:c.update(row[k])
 return dict(c)
proof={}
for b,ds in [('plains',[12]),('mountain',[13,14])]:
 d=rd(b+'.json'); r=rd(b+'-reporting.json'); prec=rd(b+'-precinct.json')
 ix={(u['contestId'],u['station']):u for u in prec['stations']}; groups=C.defaultdict(list); allmem=C.defaultdict(set); total=C.defaultdict(C.Counter)
 for n in ds:
  c=f'council:10004:{n:02}'; s=book.sheet_by_name(f'第{n}選舉區')
  candidates={int(x['ballot_number']):x for x in history['candidacies'] if x['contest_id']==c}; hd=[(int(re.match(r'^(\d+)\n',v)[1]),j) for j,v in enumerate(s.row_values(2)) if isinstance(v,str) and re.match(r'^(\d+)\n',v)]
  assert set(candidates)=={a for a,_ in hd}; town=None; last=None; original=[]
  for i in range(4,s.nrows):
   v=s.row_values(i)
   if v[0]:town=v[0];last=None
   if town and re.fullmatch(r'\d{1,4}',str(v[2])):
    st=str(v[2]).zfill(4); cnt=len(hd)
    stat={k:int(v[cnt+j]) for k,j in zip(K,(9,5,3,4))}; votes={candidates[a]['candidacy_id']:int(v[j]) for a,j in hd}
    assert sum(votes.values())==stat['valid_votes'] and stat['valid_votes']+stat['invalid_votes']==stat['ballots_cast']<=stat['registered_voters']
    p=ix[c,st]; assert p['townOfficial']==town and p['statistics']==stat and {x[0]:x[2] for x in p['votes']}==votes
    last=dict(contest=c,town=town,station=st,rows=[i+1],labels=[v[1]],statistics=stat,votes=votes);original.append(last);total[c].update(stat);total[c].update(votes)
   elif v[2]:last=None
   elif last is not None and v[1]:last['rows'].append(i+1);last['labels'].append(v[1])
  assert len(original)==sum(z['contestId']==c for z in prec['stations'])
  contest=next(x for x in history['contests'] if x['contest_id']==c)
  assert all(total[c][k]==contest[k] for k in K)
  assert all(total[c][v['candidacy_id']]==v['votes'] for v in candidates.values())
  for x in original:
   labels=tuple(sorted(re.split(r'[、，,]',''.join(x['labels']).strip('、'))))
   p=ix[c,x['station']]; assert p['originalLabels']==x['labels'],(c,x,p)
   q=(c,x['town'],labels);groups[q].append(x)
   for l in labels: allmem[c,x['town'],l].add(q)
 assert len(ix)==492
 exact={(u['contestId'],u['townOfficial'],u['nameOfficial']) for u in d['units'] if u['unitType']=='village'}
 occ=C.defaultdict(set); usedmaps={v[0] for v in d['scopedReference']['unitCodes'].values()}
 for u in d['units']:occ[u['contestId']].update(u.get('stationIds',[]))
 counts=C.Counter(); cand=[]
 for u in r['units']:
  q=(u['contestId'],u['townOfficial'],tuple(sorted(u['originalMembers'])))
  if q not in groups: counts['not_exact_original_group']+=1;continue
  G=groups[q]
  if len(q[2])!=1:counts['combined']+=1;continue
  k=(*q[:2],q[2][0])
  if k in exact:counts['existing']+=1;continue
  if set(occ[k[0]])&{e['station'] for e in u['stationEvidence']}:counts['station_overlap']+=1;continue
  if len(allmem[k])!=1:counts['overlapping_original_scope']+=1;continue
  if {e['station'] for e in u['stationEvidence']}!={x['station'] for x in G}:counts['scope_not_equal']+=1;continue
  assert ksum(G,'statistics')==u['statisticsAfter'] and ksum(G,'votes')==u['candidateVotesControlOnly']
  shape=maps.get((cc.convert(k[1]),cc.convert(k[2])))
  if not shape:counts['no_exact_map']+=1;continue
  if shape['id'] in usedmaps:counts['map_overlap']+=1;continue
  usedmaps.add(shape['id']);occ[k[0]].update(x['station'] for x in G);counts['candidate']+=1;counts['candidate_zero']+=u['statisticsAfter']['registered_voters']==0
  cand.append(dict(reportingKey=u['reportingKey'],contest=k[0],town=k[1],name=k[2],mapCode=shape['id'],mapTown=shape['town'],mapName=shape['name'],townCode=shape['townId'],statistics=u['statisticsAfter'],votes=u['candidateVotesControlOnly'],stations=G))
 print(b,dict(counts),'votes',sum(len(x['votes']) for x in cand),'stats',len(cand)*4)
 proof[b]=dict(counts=counts,candidates=cand,sourceStationCount=len(ix),fullOfficialTotals={k:dict(v) for k,v in total.items()})
Path('proof.json').write_text(json.dumps(proof,ensure_ascii=False,separators=(',',':'))+'\n')
