"""Evidence-stage transcription and read-only verification against effective files."""
import csv
import hashlib
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
ARCHIVE = ROOT / 'sources/history-expansion'
FIELDS = ('registered_voters','ballots_cast','valid_votes','invalid_votes')
PROFILES = {
    1989: (198937,139340,135070,4270),
    1993: (215536,152670,150334,2336),
}
CANDIDATES = {
    1989: [
        ('施性融','施性融','男','民主進步黨推薦','民主進步黨',42897,False),
        ('施姬美','施姬美','女','','',12744,False),
        ('林聖崇','林圣崇','男','','',2973,False),
        ('童勝男','童胜男','男','中國國民黨推薦','中國國民黨',76456,True),
    ],
    1993: [
        ('童勝男','童胜男','男','中國國民黨','中國國民黨',82883,True),
        ('吳秋穀','吴秋谷','男','民主進步黨','民主進步黨',40407,False),
        ('謝啟大','谢启大','女','新黨','新黨',15125,False),
        ('任富勇','任富勇','男','','',11919,False),
    ],
}
def read(p):
    return json.loads(p.read_text())
def emit(file, header, rows):
    file = HERE / file
    expected = [[str(x) if x is not None else '' for x in row] for row in [header,*rows]]
    if '--write' in sys.argv:
        with file.open('w',encoding='utf-8',newline='') as f:
            csv.writer(f,lineterminator='\n').writerows(expected)
    else:
        with file.open(encoding='utf-8',newline='') as f:
            assert list(csv.reader(f)) == expected
rec89 = next(c for c in read(ARCHIVE/'mayor-1989-secondary-staging.json')['contests'] if c['county']=='新竹市')
evidence89 = read(ARCHIVE/'mayor-1989-four-local-winner-evidence.json')
prior89 = next(c for c in evidence89['records'] if c['county']=='新竹市')
base93 = read(ROOT/'assets/history-local-1993.json')
considered93 = {c['candidate_name_official']:c for c in base93['candidacies'] if c['contest_id']=='1993-mayor:新竹市:regional:新竹市'}
assert len(considered93) == 4
districts93 = [c for c in base93['townProfiles'] if c['office']=='mayor' and c['county']=='新竹市']
assert {c['town'] for c in districts93} == {'东区','北区','香山区'}
assert tuple(sum(r[k] for r in districts93) for k in FIELDS) == PROFILES[1993]
assert [prior89['profile'][x] for x in FIELDS] == [198937,139340,None,None]
original89 = {c['name']:c for c in rec89['candidates']}
rows=[]; fields=[]
for year, entries in CANDIDATES.items():
    profile = PROFILES[year]
    assert profile[0] >= profile[1] == sum(profile[2:])
    assert sum(x[5] for x in entries) == profile[2] and sum(x[6] for x in entries) == 1
    for n,(name,display,g,party_print,rec,votes,win) in enumerate(entries,1):
        if year==1989:
            o=original89[name]
            assert (o['votes'],o['number'],o['gender'],o['party']) == (votes,None,None,None)
            baseline = True if name==prior89['name'] else None
        else:
            o=considered93[name]
            assert (int(o['ballot_number']),o['candidate_name'],o['gender'],o['votes'],o['elected_official'])==(n,display,g,votes,win)
            assert sum(r['votes'] for r in base93['rows'] if r['type']=='mayor' and r['county']=='新竹市'
                       and r['level']=='town' and r['name']==display)==votes
            baseline=o['elected_official']
        inc = True if year==1993 and n==1 else None
        before = o['incumbent_at_election'] if year==1993 else o['incumbent']
        if inc:
            assert before is False
        rows.append([year,n,name,display,g,party_print,rec,votes,win,baseline,inc,before,
                     877 if year==1989 else 880,879 if year==1989 else 882])
    for i,(field,val) in enumerate(zip(FIELDS,profile)):
        outcome=('corroborates_existing_partial' if i<2 else 'adds_printed_missing_field') if year==1989 else 'corroborates_sum_of_existing_districts'
        fields.append([year,field,val,878 if year==1989 else 881,outcome])
emit('candidate-evidence.csv',['year','ballot_number','name_printed','name_normalized','gender_printed','recommendation_text_printed','recommended_party_supported','votes_printed','elected_printed','existing_elected','incumbent_positive','existing_incumbent','roster_page','result_page'],rows)
emit('city-statistics.csv',['year','field','value','printed_page','status'],fields)
if len(sys.argv)>1 and sys.argv[-1]!='--write':
    for r in read(HERE/'source-evidence.json')['scans']:
        b=(Path(sys.argv[-1])/r['filename_for_reproduction']).read_bytes()
        assert b[:2]==b'\xff\xd8' and b[-2:]==b'\xff\xd9'
        assert hashlib.sha256(b).hexdigest()==r['sha256']
print('1989 and 1993 votes and turnout reconcile; one positive 1993 incumbency conflict; eight candidacies checked')
