"""Read-only. python replay-ballot-accounting.py CURRENT_REGIONAL_JSON [SOURCE_PDF].
Keeps three explicit ballot-accounting columns and printed rate separate from core.
"""
import csv,hashlib,json,sys
from decimal import Decimal
from pathlib import Path
p=Path(__file__).resolve().parent
s=json.loads((p/'source.json').read_text())
original=Path(sys.argv[2]) if len(sys.argv)>2 else p/'original-taipei-county.pdf'
assert hashlib.sha256(original.read_bytes()).hexdigest()==s['source']['sha256'],'wrong official original'
d=json.loads(Path(sys.argv[1]).read_text())
assert d['date']==s['electionDate']=='1996-03-23' and d['office']=='national-assembly' and d['ballot']=='regional'
rows=list(csv.DictReader((p/'regional-rows.tsv').open(),delimiter='\t'))
core=('registered_voters','ballots_cast','valid_votes','invalid_votes')
extra=('issued_not_cast','issued_ballots','unused_ballots')
aliases={(x['district'],x['townAsPrinted']):x['laterMirrorName'] for x in s['electionDayNames']}
counts={'districtVoteCells':0,'townVoteCells':0,'alreadyPresentOptional':0,'explicitZerosInNewOptional':0}
out=[]; county_sums={k:0 for k in (*core,*extra)}
ds=[(idx,g) for idx,g in enumerate(d['districts']) if g['countyCode']==s['countyCode']]
assert len(ds)==7
for n,(ix,g) in enumerate(ds,1):
 assert g['code']==f'03|001|{n:02d}' and g['seats']==s['districtSeatsAsPrinted'][n-1]
 group=[r for r in rows if int(r['district'])==n]
 assert len(group)==len(g['towns'])+1
 towns={t['town']:(j,t) for j,t in enumerate(g['towns'])}
 ct={}
 for row in group:
  loc=row['town']; total=loc=='合計'
  later=aliases.get((n,loc),loc)
  if total:
   a=g;pointer=f'/districts/{ix}'; code=g['code']; targetVotes=a['candidates']
  else:
   j,a=towns.pop(later);pointer=f'/districts/{ix}/towns/{j}';code=a['code'];targetVotes=a['votes']
  vals={k:int(row[k]) for k in (*core,*extra)}
  assert vals['valid_votes']+vals['invalid_votes']==vals['ballots_cast']
  assert vals['ballots_cast']+vals['issued_not_cast']==vals['issued_ballots']
  assert vals['issued_ballots']+vals['unused_ballots']==vals['registered_voters']
  assert all(a[k]==vals[k] for k in core)
  assert [v['number'] for v in targetVotes]==list(range(1,len(targetVotes)+1))
  v=list(map(int,row['votes_by_ballot_number'].split()))
  assert [a['votes'] for a in targetVotes]==v
  assert sum(v)==vals['valid_votes']
  counts['districtVoteCells' if total else 'townVoteCells']+=len(v)
  rate=Decimal(row['turnout_pct'])
  assert abs(rate-Decimal(100)*vals['ballots_cast']/vals['registered_voters'])<=Decimal('0.005')
  deltas={}
  for k in extra:
   if k in a:
    assert a[k]==vals[k],(code,k,'an existing value differs; stop')
    counts['alreadyPresentOptional']+=1
   else:
    deltas[k]={'operation':'add_only_if_absent','value':vals[k]}
    counts['explicitZerosInNewOptional']+=int(vals[k]==0)
  ct[loc]=(vals,v)
  out.append(dict(code=code,districtCode=g['code'],level='district' if total else 'town',nameAsPrinted=loc,baselineTownName=None if total else later,pointer=pointer,
                  printedPage=int(row['printed_page']),pdfPage=int(row['pdf_page']),tableName='原臺北縣區域代表開票統計',evidenceId='tp-vote-accounting',unchangedCore={k:vals[k] for k in core},
                  optionalDeltas=deltas,printedTurnoutPercent=row['turnout_pct'],printedRateArchiveOnly=True))
 assert not towns
 tr,vr=ct.pop('合計')
 assert all(sum(vals[k] for vals,v in ct.values())==tr[k] for k in (*core,*extra))
 assert [sum(x) for x in zip(*(v for vals,v in ct.values()),strict=True)]==vr
 for k in (*core,*extra): county_sums[k]+=tr[k]
county=next(x for x in d['counties'] if x['code']=='03|001')
assert all(county[k]==county_sums[k] for k in core)
assert counts['districtVoteCells']==59 and counts['townVoteCells']==227
assert len(out)==36 and len({r['code'] for r in out})==36 and sum(len(r['optionalDeltas']) for r in out)==108
print(json.dumps(dict(taskKey='regular:3e07c72dcc96322d399ed8b3',date=d['date'],office=d['office'],ballot=d['ballot'],countyAsPrinted='臺北縣',sourceTarget=s['comparisonFile'],dataScope='optional ballot accounting only; no edits to candidate votes, labels or boundary geometry',sourceDigest=s['source']['sha256'],newOptionalCells=108,printedRateArchiveOnlyCells=36,unchangedCoreCells=144,counter=counts,countyControlOnly=county_sums,rows=out),ensure_ascii=False,indent=2))
