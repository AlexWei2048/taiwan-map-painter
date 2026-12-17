"""Recover two precisely scoped private-use label variants without touching the original."""
import csv,gzip,hashlib,io,json,re,sys,zipfile
from pathlib import Path
from urllib.request import urlopen
import xlrd
root=Path(__file__).resolve().parent
indir=Path(sys.argv[1]) if len(sys.argv)>1 else root/'inputs'
sources=json.loads((root/'label-sources.json').read_text())
def get(n):
    f=indir/n
    if f.exists(): resolved=f.read_bytes()
    else:
        with urlopen(sources[n]['url'],timeout=45) as r:resolved=r.read()
    assert hashlib.sha256(resolved).hexdigest()==sources[n]['sha256'],n
    return resolved
table=xlrd.open_workbook(file_contents=get('official.xls')).sheet_by_index(0)
assert '115年10月12日' in table.cell_value(2,0)
rules={
 ('名間鄉','\ue02d下村'):('廍下村',440,'0353'),
 ('竹山鎮','硘\ue008里'):('硘磘里',533,'0425'),
}
for (town,_),(label,physical,station) in rules.items():
    assert f'{town}第{station}投開票所' in table.cell_value(physical-1,0)
    assert table.cell_value(physical-1,3)==label
csv_data={}
for suffix,f in [('06','plains.csv'),('07','mountain.csv')]:
    csv_data[suffix]=list(csv.DictReader(io.StringIO(get(f).decode('utf-8-sig'))))
metrics=json.loads(get('metrics.json'))
with zipfile.ZipFile(io.BytesIO(get('returns.zip'))) as z:
    raw_book=z.read(metrics['member'])
assert hashlib.sha256(raw_book).hexdigest()==metrics['memberSha256']
official=xlrd.open_workbook(file_contents=raw_book)
held=json.loads(gzip.decompress(get('held-scope-and-group-differences.json.gz')))
out=[]
for record in held:
    town=record['town']; original=record['originalMemberLabels']
    if not any((town,v) in rules for v in original): continue
    suffix=record['contestId'][-2:]
    label=[rules[(town,v)][0] if (town,v) in rules else v for v in original]
    relevant=[(i,r) for i,r in enumerate(csv_data[suffix],2) if r['縣市']=='南投縣' and r['鄉鎮市區']==town and set(re.split('[、，,]',r['村里']))==set(label)]
    vote_names={r['號次'].zfill(3):int(r['得票數']) for _,r in relevant}
    sheet='第'+str(int(suffix))+'選舉區'
    candidates=metrics['ballotSheets'][sheet]['candidates']
    headers=' '.join(str(v) for v in official.sheet_by_name(sheet).row_values(2))
    assert all(e['nameOriginal'] in headers for e in candidates.values())
    totals={n.zfill(3):record['candidateVotes'][e['candidateId']] for n,e in candidates.items()}
    state='candidate_reconciled_original_unit_review' if relevant and vote_names==totals and len(relevant)==len(totals) else ('candidate_conflict_hold' if relevant else 'normalized_label_only_do_not_import')
    assert not relevant or state=='candidate_reconciled_original_unit_review',record
    v=record['statistics']
    assert sum(totals.values())==v['valid_votes'] and v['valid_votes']+v['invalid_votes']==v['ballots_cast']<=v['registered_voters']
    out.append(dict(
        contestId=record['contestId'],town=town,rawMemberLabels=original,normalizedMemberLabels=label,
        originalOffice='council',electionDate='2026-11-28',officialReportLocators=record['worksheetRows'],
        officialSetupNameLocators=[dict(sheet=table.name,xlsRow=rules[(town,x)][1],station=rules[(town,x)][2],column='D') for x in original if (town,x) in rules],
        taiwanVotesCSVPhysicalRows=[i for i,r in relevant],taiwanVotesVotesByBallot=vote_names,candidateVotes=record['candidateVotes'],statistics=v,
        auditStatus=state,legalBoundaryOrStationElectorateVerified=False))
matched=[x for x in out if x['auditStatus']=='candidate_reconciled_original_unit_review']
assert len(out)==6 and len(matched)==4
assert sum(x['statistics']['valid_votes'] for x in matched)==8
assert all(x['statistics']==dict(registered_voters=0,ballots_cast=0,valid_votes=0,invalid_votes=0) for x in out if x['auditStatus']=='normalized_label_only_do_not_import')
encoded=json.dumps(out,ensure_ascii=False,indent=2)+'\n'
f=root/'village-label-reconciliation.json'
if '--generate' in sys.argv:f.write_text(encoded)
else:assert f.read_text()==encoded
print('PASS: 2 location-scoped glyphs, 4 units and 16 statistics for review, 2 label-only zero units withheld.')
