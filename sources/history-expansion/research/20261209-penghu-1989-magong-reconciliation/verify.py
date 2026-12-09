import hashlib
import json
from pathlib import Path
import sys
here=Path(__file__).resolve().parent
root=here.parents[3]
e=json.loads((here/'evidence.json').read_text(encoding='utf-8'))
x=json.loads((root/'sources/history-expansion/penghu-mayor-1989-and-1993-review.json').read_text(encoding='utf-8'))
record=next(a for a in x['elections'] if a['date']==e['date'])
town_names=[t['name'] for t in record['towns']]
known=dict(zip(town_names,record['candidates'][0]['town_votes']))
assert e['status']=='review_only_nonclosing_do_not_import' and e['importable'] is False
r=e['rawReviewRows']
assert [a[0] for a in r]==list(range(1,42))
assert all(len(a)==6 and all(isinstance(z,int) and z>=0 for z in a) for a in r)
totals=list(map(sum,zip(*(a[1:] for a in r))))
assert totals==e['magongColumnSums']
assert totals[0]-known[e['town']]==-2
ids=[a[0] for a in r]
for t in e['other5TownSums']:
    start,end=t['stations']
    ids+=list(range(start,end+1))
    assert t['sums'][0]==known[t['name']]
    totals=[a+b for a,b in zip(totals,t['sums'])]
assert ids==list(range(1,106))
assert totals==e['sixTownTranscribedSums']
assert [a-b for a,b in zip(totals,e['printedCountyTotals'])]==e['sixTownMinusPrinted']==[-2,-80,-68,-60,2]
assert [a-b for a,b in zip(totals,e['repositoryCountyStagingTotals'])]==e['sixTownMinusRepository']
if len(sys.argv)>1:
    assert hashlib.sha256(Path(sys.argv[1]).read_bytes()).hexdigest()==e['source']['sha256']
print('PASS: provenance, actual 105-station ID span, 41 new review rows, and explicit non-closing totals. Not approved for import.')
