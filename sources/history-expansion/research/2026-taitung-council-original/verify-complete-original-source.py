#!/usr/bin/env python3
import json,xlrd,hashlib,gzip,openpyxl,re,collections,pathlib,sys
here=pathlib.Path(__file__).resolve().parent
root=here.parents[3]
proof=json.loads((here/'complete-original-source-replay-20261228.json').read_text())
raw=json.loads((root/'assets/history-2026.json').read_text()); p=json.loads((here/'partial-candidate-workbook-replay-20261228.json').read_text())
g=(root/proof['precinctWorkbook']['existingGzipPath']).read_bytes(); b=gzip.decompress(g); h=lambda b:hashlib.sha256(b).hexdigest()
assert h(g)=='a1a340511d9a0d8ece62b71623908066bd562c426ba75181be31d19e29a428c3' and h(b)=='6c13e69e43e10e5134ffd435e9a6ca612c752c8ff1c827fd6b03d07feb23d22c'
assert len(g)==61339 and len(b)==216064
w=xlrd.open_workbook(file_contents=b);assert len(w.sheets())==16
cs={c['contest_id']:c for c in raw['contests'] if c['contest_id'].startswith('council:10014:')}; cands=collections.defaultdict(list)
for c in raw['candidacies']:
 if c['contest_id'] in cs:cands[c['contest_id']].append(c)
def num(s): return int(str(s).replace(',',''))
def norm(s):
 return re.sub(r'[\s‧・．·•.]','',str(s)).replace('溫','温').replace('臺','台').lower()
def party(s):
 return '無' if s in ['無','無黨籍及未經政黨推薦','无党籍'] else s
workbookrows=[x for q in p['workbooks'] for x in q['rows']]
assert len(workbookrows)==56
for d in p['workbooks']:
 f=here/('cec-'+d['kind']+'-candidates.xlsx'); b=f.read_bytes();assert h(b)==d['sha256'] and len(b)==d['bytes']
 rows=list(openpyxl.load_workbook(f,read_only=True,data_only=True).active.values)[1:]
 print('candidate workbook',d['kind'],len(rows))
 assert len(rows)==len(d['rows'])
 district=None
 for index,(actual,obs) in enumerate(zip(rows,d['rows']),2):
  district=actual[0] or district
  assert index==obs['row'] and int(re.search(r'\d+',district).group())==obs['district']
  assert actual[1]==obs['name'] and actual[2]==obs['ballot'] and actual[3]==obs['gender'] and actual[5]==obs['party']
  assert int(actual[6].replace(',',''))==obs['votes'] and float(actual[7].replace('%',''))==obs['rate']
  assert (actual[8]=='*')==obs['elected'] and actual[9]==obs['incumbentMarker']
facts=[]; allstation=[];cells=0;zero=0; identity=[]
for i,s in enumerate(w.sheets(),1):
 id=f'council:10014:{i:02d}';cc=sorted(cands[id],key=lambda c:int(c['ballot_number'])); pc=sorted([c for c in workbookrows if c['district']==i],key=lambda c:c['ballot'])
 heads=s.row_values(2)[3:-8]; n=len(heads);assert n==len(cc)==len(pc)
 for j,(header,c,k) in enumerate(zip(heads,cc,pc),1):
  a,name,partyname=header.split('\n'); 
  assert int(a)==int(c['ballot_number'])==k['ballot']==j,(i,header,c)
  assert norm(name)==norm(k['name'])==norm(c['candidate_name_official']),(i,header,k,c)
  assert party(partyname)==party(k['party']),(i,header,k)
  assert c['votes']==k['votes'] and c['gender']==k['gender'] and c['elected_official']==k['elected']
  if k['incumbentMarker']=='是':assert c['incumbent_at_election'] is True
  else:assert k['incumbentMarker'] is None
  identity.append([c['candidacy_id'],k['incumbentMarker'],c['incumbent_at_election']])
 total=[0]*(n+7);subtotal=None;acc=None;townfacts=[];stationrows=[];seen=set()
 for ri in range(5,s.nrows):
  r=s.row_values(ri); vals=list(map(num,r[3:-1]));assert len(vals)==n+7 and all(v>=0 for v in vals)
  a,v,cast,notcast,issued,unused,registered=vals[-7:]
  assert sum(vals[:n])==a and a+v==cast and cast+notcast==issued and issued+unused==registered,(i,ri)
  if r[0]:
   if subtotal is not None:
    assert acc==subtotal,(i,town,acc,subtotal)
    townfacts.append([town,subtotal[:n],[subtotal[-1],subtotal[-5],subtotal[-7],subtotal[-6]]])
   subtotal=vals;town=r[0]; acc=[0]*(n+7);total=[a+b for a,b in zip(total,vals)]
   assert r[2]==''
  else:
   assert r[2] and subtotal is not None,(i,ri,r[:3]);station=str(r[2]);assert station not in seen,(i,station);seen.add(station)
   acc=[a+b for a,b in zip(acc,vals)];allstation.append([i,town,station]);stationrows.append([town,r[1],station,vals[:n],[registered,cast,a,v]])
   cells+=n;zero+=vals[:n].count(0)
 assert acc==subtotal,(i,town,acc,subtotal);townfacts.append([town,subtotal[:n],[subtotal[-1],subtotal[-5],subtotal[-7],subtotal[-6]]])
 assert total[:n]==[c['votes'] for c in cc],(i,total,cc)
 stats=[total[-1],total[-5],total[-7],total[-6]]
 assert stats==[cs[id][x] for x in ['registered_voters','ballots_cast','valid_votes','invalid_votes']]
 facts.append({'district':i,'headers':heads,'subtotals':townfacts,'totals':total[:n],'stats':stats,'stationRows':len(stationrows),'stationRowsSHA256':h(json.dumps(stationrows,ensure_ascii=False,separators=(',',':')).encode())})
 print(i,n,len(stationrows),stats)
assert len(allstation)==708 and len({s[2] for s in allstation})==236 and cells==3414
print('station rows/cells/zeros:',len(allstation),cells,zero)
assert len(identity)==56 and sum(x[1]=='是' for x in identity)==23
assert {'districts':facts,'identity':identity,'stationRows':len(allstation),'candidateVoteCells':cells,'explicitZeroCells':zero}==proof['precinctWorkbook']['replay']
for i,names in enumerate(proof['registration']['districtNames'],1):
 rows=sorted(cands[f'council:10014:{i:02d}'],key=lambda c:int(c['ballot_number']))
 assert [norm(n) for n in names]==[norm(c['candidate_name_official']) for c in rows]
winnerids=set()
for i,name,gender,pr,v in proof['winningNotice']['rows']:
 row=next(c for c in cands[f'council:10014:{i:02d}'] if norm(c['candidate_name_official'])==norm(name))
 assert row['elected_official'] and row['gender']==gender and row['votes']==v
 assert row['candidacy_id'] not in winnerids;winnerids.add(row['candidacy_id'])
 assert any(norm(w['name'])==norm(name) and party(w['party'])==party(pr) and w['district']==i for w in workbookrows)
assert winnerids=={c['candidacy_id'] for rows in cands.values() for c in rows if c['elected_official']}
if len(sys.argv)==3:
 for fp,k in zip(sys.argv[1:],['registration','winningNotice']):
  b=pathlib.Path(fp).read_bytes(); assert len(b)==proof[k]['bytes'] and h(b)==proof[k]['sha256']
 print('signed notice byte fingerprints exact')
else: print('signed names manual review stored; pass two signed source PDFs to replay their byte hashes')
print('16 original sheets, 708 station ballot rows, 3414 votes, 56 candidates, 64 statistics, 30 winners, 23 explicit incumbent confirmations; 33 literal blanks held.')
