import gzip, hashlib, json, re, sys
from pathlib import Path
from urllib.request import urlopen
import pdfplumber

root=Path(__file__).resolve().parent
sources=json.loads((root/'unresolved-sources.json').read_text())
indir=Path(sys.argv[1]) if len(sys.argv)>1 else root/'inputs'
def get(f):
    p=indir/f
    if p.exists(): b=p.read_bytes()
    else:
        with urlopen(sources[f]['url'],timeout=45) as r: b=r.read()
    assert hashlib.sha256(b).hexdigest()==sources[f]['sha256'], f
    return b

def j(f):return json.loads(gzip.decompress(get(f)))
prior=j('station-ballot-statistics.json.gz')
pending={(r['station'],r['contestId']):r for r in prior if r['scopeStatus']=='unresolved_ballot_scope' and r['statistics']['registered_voters']}
assert len(pending)==12 and sum(r['statistics']['valid_votes'] for r in pending.values())==21
keys={st for st,_ in pending}
lookup={}
with pdfplumber.open(__import__('io').BytesIO(get('place.pdf'))) as pdf:
    assert len(pdf.pages)==95
    for page in [2,19,43,48,67,68,74,76,82]:
        for table in pdf.pages[page-1].extract_tables():
            station=None
            for rr,r in enumerate(table,1):
                if r[0] and (m:=re.search(r'(\d{4})投開票所',r[0])): station=m[1]
                if station in keys:
                    lookup.setdefault(station,[]).append([page,rr,r[-2] or None,r[-1] or None])
assert lookup.keys()==keys
stats={}
for group in j('new.gz'):
    for record in group['originalWorksheetSources']:
        key=record['station'],group['contestId']
        if key in pending:stats[key]=group['originalMembers']
assert len(stats)==11 and sum(pending[k]['statistics']['valid_votes'] for k in stats)==19
held=j('diff.gz')['held']
a,=[x for x in held if x['contestId']=='council:10007:10' and any(s['station']=='0875' for s in x['originalWorksheetSources'])]
b,=[x for x in held if x['contestId']=='council:10007:10' and any(s['station']=='0876' for s in x['originalWorksheetSources'])]
assert a['originalMembers']==['西德里'] and b['originalMembers']==['西德里','重慶里']
assert set(a['candidateVotes'])==set(b['candidateVotes'])==set(b['priorCandidateVotes'])
assert all(a['candidateVotes'][k]+b['candidateVotes'][k]==b['priorCandidateVotes'][k] for k in a['candidateVotes'])
combined={k:a['statistics'][k]+b['statistics'][k] for k in a['statistics']}
assert combined==dict(registered_voters=13,ballots_cast=7,valid_votes=7,invalid_votes=0)
assert lookup['0875'][0][-2:]==[None,'無']
out=dict(
    station_review=[dict(station=k[0],contest_id=k[1],town=r['town'],valid_votes=r['statistics']['valid_votes'],printed_scope_cells=lookup[k[0]],already_in_832_statistical_candidates=k in stats,reporting_unit_in_832=stats.get(k)) for k,r in sorted(pending.items())],
    beidou=dict(taiwanvotes_composite_members=b['originalMembers'],official_reporting_units=[{k:x[k] for k in ('originalMembers','originalWorksheetSources','candidateVotes','statistics')} for x in (a,b)],candidate_totals_match_all_8=True,combined_calculation_not_a_printed_total=combined,legal_precinct_assignment_confirmed=False,recommendation='Keep official reporting units unchanged. Only record differing aggregation; no assignment or duplication.'))
text=json.dumps(out,ensure_ascii=False,indent=2)+'\n'
p=root/'unresolved-stations.json'
if '--generate' in sys.argv:p.write_text(text)
else:assert p.read_text()==text
print('PASS: 12 targeted rows; 11 already present in #832; 8 Beidou candidate totals reconcile across different aggregation; legal scope unresolved.')
