import csv,json
from collections import Counter
from pathlib import Path
d=Path(__file__).parent
with (d/'cecbulletin-final-3-4-12.tsv').open() as f:
    rows=list(csv.DictReader(f,delimiter='\t'))
e=json.loads((d/'evidence.json').read_text())
a=json.loads(Path('assets/history-national-assembly-2005.json').read_text())
main={x['number']:x for x in a['lists']}
assert len(rows)==54
for n,size in ((3,4),(4,30),(12,20)):
    rr=[r for r in rows if r['list_number']==str(n)]
    assert [int(r['nomination_rank']) for r in rr]==list(range(1,size+1))
    assert len({r['name_official'] for r in rr})==size
    assert Counter(r['gender_as_printed'] for r in rr)['女']=={3:2,4:9,12:5}[n]
    assert [r['name_official'] for r in rr if r['certified_elected_cec_346']=='true']==[r['name'] for r in main[n]['members']]
    assert sum(r['certified_elected_cec_346']=='true' for r in rr)==main[n]['seats']
    for x in e['election_certification_replacements']:
        if x['list_number']==n:
            r0=rr[x['out_nomination_rank']-1]; r1=rr[x['in_nomination_rank']-1]
            assert (r0['name_official'],r0['ordinal_allocation_before_replacement'],r0['certified_elected_cec_346'])==(x['out_name'],'true','false')
            assert (r1['name_official'],r1['ordinal_allocation_before_replacement'],r1['certified_elected_cec_346'])==(x['in_name'],'false','true')
assert '王志豐' not in {r['name_official'] for r in rows}
assert next(r for r in rows if r['list_number']=='4' and r['nomination_rank']=='13')['name_official']=='劉啟志'
assert e['gazette_list_11_observed_rows'][2]['name']=='陳福誠'
assert e['gazette_list_11_observed_rows'][-1]['rank']==150
print('PASS: 54 final registration rows, 6 certified winners, 2 candidate-count discrepancies, 2 replacements')
