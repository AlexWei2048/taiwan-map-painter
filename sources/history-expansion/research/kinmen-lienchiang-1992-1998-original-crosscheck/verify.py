"""Check newspaper transcriptions, explicitly flagged printing errors, and main rows."""
from pathlib import Path
from collections import defaultdict
import argparse, csv, hashlib, json

here = Path(__file__).resolve().parent
repo = here.parents[3]
p = argparse.ArgumentParser()
p.add_argument('--original-dir', type=Path)
p.add_argument('--write-csv', action='store_true')
arg = p.parse_args()
e = json.loads((here/'evidence.json').read_text())
if arg.original_dir:
    for s in e['sources'].values():
        assert hashlib.sha256((arg.original_dir/s['file']).read_bytes()).hexdigest()==s['sha256']
def main(year,typ=''):
    part='turnout-' if typ=='turnout' else ''
    return json.loads((repo/f'assets/history-legislative-{part}{year}.json').read_text())
totals = {}
csv_rows=[]
for year in [1995,1998]:
    batch=e[f'lienchiang{year}']; county=batch['county']; n=len(batch['candidateOrder'])
    main_rows=main(year)['rows']
    main_turnout=main(year,'turnout')['ballots']['regional']
    observed=defaultdict(lambda: [0]*(n+4))
    c=batch['countyPrinted']
    for a in batch['rows']:
        v=a['regionalCandidateVotes']; valid=sum(v); inv=a['invalidPrinted']
        town=a['town']; sn=a['station']
        if year==1995:
            plains=a['plainsCandidate4VotesPrinted']
            cast=a['mixedBallots']-(plains or 0)
            reg=a['mixedElectorate']-(plains or 0)
            if sn==1:
                assert a['regionalValidPrinted']==1285 and valid==1297
                assert a['mixedValidPrinted']==1297 and a['mixedBallots']-inv==1298
                assert plains==1
            else:
                assert a['regionalValidPrinted']==a['mixedValidPrinted']==valid and plains is None
            assert a['mixedBallots']+a['unused']==a['mixedElectorate']
            csv_rows.append([year,sn,town,*v,a['regionalValidPrinted'],plains,a['mixedValidPrinted'],inv,a['mixedBallots'],a['mixedElectorate'],a['unused']])
        else:
            reg,cast=a['electorate'],a['ballots']
            assert a['issuedNotCast']==0 and cast+a['unused']==reg
            csv_rows.append([year,sn,town,*v,None,None,None,None,None,inv,cast,reg,a['unused']])
        assert valid+inv==cast
        for j,z in enumerate([*v,reg,cast,valid,inv]): observed[town][j]+=z
    totals[year]=[sum(vals[j] for vals in observed.values()) for j in range(n+4)]
    assert totals[year][:n]==c['regionalCandidateVotes']
    assert totals[year][n:]==main_turnout['county'][county]
    assert c['ballots']-totals[year][n+1]==c['electorate']-totals[year][n]==(1 if year==1995 else 0)
    assert [len(batch['rows']),len(observed)]==([7,4] if year==1995 else [8,4])
    for town, vals in observed.items():
        assert vals[n:]==main_turnout['town'][county][town]
        voted=sorted((int(x['number']),x['votes']) for x in main_rows if x['county']==county and x['electorate']=='regional' and x['level']=='town' and x['town']==town)
        assert voted==list(enumerate(vals[:n],1))
    if year==1995:
        plains=main(year,'turnout')['ballots']['plains']
        assert plains['county'][county]==plains['town'][county]['南竿乡']==[1,1,1,0]
        assert any(x['county']==county and x['town']=='南竿乡' and x['electorate']=='plains' and x['number']=='1' and x['votes']==1 for x in main_rows)
for x in e['kinmenCountyCrosschecks']:
    actual={int(r['number']):r for r in main(x['year'])['rows'] if r['county']==x['county'] and r['electorate']=='regional' and r['level']=='county'}
    assert all(actual[v['number']]['votes']==v['votes'] for v in x['candidates'])
    assert len([1 for v in x['candidates'] if actual[v['number']]['elected']])==1
header=['year','station','town','candidate_1','candidate_2','candidate_3','candidate_4','printed_regional_valid','printed_plains_candidate_4','printed_mixed_valid','printed_invalid','printed_ballots','printed_electorate','printed_unused']
f=here/'printed-station-evidence.csv'
if arg.write_csv:
    with f.open('w',newline='',encoding='utf-8') as out: csv.writer(out,lineterminator='\n').writerows([header,*csv_rows])
with f.open(newline='',encoding='utf-8') as src:
    assert list(csv.reader(src))==[header,*[['' if v is None else str(v) for v in row] for row in csv_rows]]
print('15 station transcriptions; 20 town candidate cells and 32 four-statistic cells match main; 1995 station 1 printed subtotals are retained as discrepancies; 5 Kinmen county candidate cells agree.')
