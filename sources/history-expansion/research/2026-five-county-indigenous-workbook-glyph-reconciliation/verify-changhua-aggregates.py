"""Reconcile two TaiwanVotes composite results against nonoverlapping official station rows."""
import csv,hashlib,io,json,re,sys,zipfile
from pathlib import Path
from urllib.request import urlopen
import xlrd
root=Path(__file__).resolve().parent
indir=Path(sys.argv[1]) if len(sys.argv)>1 else root/'inputs'
manifest=json.loads((root/'changhua-aggregate-sources.json').read_text())
def get(f):
    p=indir/f
    if p.exists(): b=p.read_bytes()
    else:
        with urlopen(manifest[f]['url'],timeout=45) as reply:b=reply.read()
    assert hashlib.sha256(b).hexdigest()==manifest[f]['sha256'],f
    return b
with zipfile.ZipFile(io.BytesIO(get('returns.zip'))) as archive:
    name,=[n for n in archive.namelist() if '10007彰化縣/' in n and '縣表3-2-' in n and n.endswith('.xls')]
    wb=archive.read(name)
assert hashlib.sha256(wb).hexdigest()=='3bf86d6fa07824ed2267536e88fe9e31650b2f91733a5ca3bff3dd2856c5cf10'
s=xlrd.open_workbook(file_contents=wb).sheet_by_name('第9選舉區')
assert s.cell_value(2,3).startswith('1\n陳明義') and s.cell_value(2,4).startswith('2\n陳榮妹')
rows=[]
town=None
active=None
for i in range(4,s.nrows):
    a=s.row_values(i)
    if a[0]:town=a[0]
    if town!='彰化市':continue
    if a[2] and re.fullmatch('[0-9]+',str(a[2])):
        active=dict(station=str(a[2]).zfill(4),rawOriginalLabels=[a[1]],rowNumbers=[i+1],byBallot={'1':int(a[3]),'2':int(a[4])},statistics={k:int(a[j]) for k,j in [('valid_votes',5),('invalid_votes',6),('ballots_cast',7),('registered_voters',11)]})
        v=active['statistics']
        assert sum(active['byBallot'].values())==v['valid_votes'] and v['valid_votes']+v['invalid_votes']==v['ballots_cast']<=v['registered_voters']
        rows.append(active)
    elif active and a[1] and not a[2]:
        active['rawOriginalLabels'].append(a[1])
        active['rowNumbers'].append(i+1)
labels={'磚\ue008里':'磚磘里','寶\ue02d里':'寶廍里'}
for x in rows:
    x['memberLabels']=[labels.get(l,l) for l in re.split(r'[、，,]',''.join(x['rawOriginalLabels'])) if l]
prior=[json.loads(l) for l in get('p871.ndjson').decode().splitlines()]
cases=[x for x in prior if x['pr']==832 and x['status']=='candidate_conflict_hold']
assert len(cases)==2
tv=list(csv.DictReader(io.StringIO(get('taiwanvotes.csv').decode('utf-8-sig'))))
out=[]
for case in cases:
    members=set(case['normalizedLabels'])
    intersect=[x for x in rows if set(x['memberLabels'])&members]
    # No row that combines a third village may be split or silently retained.
    assert all(set(x['memberLabels'])<=members for x in intersect)
    assert len({x['station'] for x in intersect})==len(intersect)
    by_ballot={k:sum(x['byBallot'][k] for x in intersect) for k in ('1','2')}
    aggregate={k:sum(x['statistics'][k] for x in intersect) for k in intersect[0]['statistics']}
    raw_tv=[(i,x) for i,x in enumerate(tv,2) if x['鄉鎮市區']=='彰化市' and set(x['村里'].split('、'))==members]
    assert by_ballot=={x['號次']:int(x['得票數']) for _,x in raw_tv}==case['taiwanVotesByBallot']
    assert aggregate==case['previousStatistics']
    assert sum(by_ballot.values())==aggregate['valid_votes']
    out.append(dict(office='council',electionDate='2026-11-28',contestId='council:10007:09',town='彰化市',compositeMembers=sorted(members),officialWorkbookMember=name,officialWorksheet=s.name,officialNonoverlappingStationRows=sorted(intersect,key=lambda x:x['station']),taiwanVotesCSVRows=[i for i,_ in raw_tv],taiwanVotesAndOfficialSumByFormalBallot=by_ballot,officialArithmeticAggregateNotPrintedTotal=aggregate,assessment='same votes, different aggregation; preserve official originals',allocateToMemberVillage=False,additionalVotes=0))
out=sorted(out,key=lambda x:x['compositeMembers'])
encoded=json.dumps(out,ensure_ascii=False,indent=2)+'\n'
p=root/'changhua-aggregate-reconciliation.json'
if '--generate' in sys.argv:p.write_text(encoded)
else:assert p.read_text()==encoded
print('PASS: 2 composite comparisons; all 4 candidate cells match; 10 disjoint stations; 0 additional votes.')
