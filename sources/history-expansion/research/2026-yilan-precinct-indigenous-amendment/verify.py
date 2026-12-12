"""Check amendment transcription context and official counting links.
python verify.py <pr696-evidence.json> <pr713-turnout.csv.gz> [--write]
Amendment itself is visually transcribed; optional [--signed FILE --plain FILE] validates copies.
"""
from pathlib import Path
import csv,gzip,json,hashlib,sys
R=Path(__file__).resolve().parent
def rows_text(p):return csv.DictReader(p.read_text().splitlines(),delimiter="\t")
def hash_bytes(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def store(file,as_obj):
 f=R/file; v=(json.dumps(as_obj,ensure_ascii=False,indent=2)+"\n").encode()
 if '--write' in sys.argv:f.write_bytes(v)
 else:assert f.read_bytes()==v,file

oldf=Path(sys.argv[1]); tf=Path(sys.argv[2])
assert hash_bytes(oldf)=='b1181936d46f92d58e4d0ec0db8297436a92c8db1eef9734b5a504a8469f7731'
assert hash_bytes(tf)=='03d3d3ca4e1a1d27ba130e6aee656e3b244bdf6a8100dc019af1f91030caf47b'
old=json.loads(oldf.read_bytes())
pdfs={
 "signed":{"url":"https://web.cec.gov.tw/api/file/6f24c1a8-abb0-4c21-89cd-a6594ceec72c.pdf","sha256":"12bbb1b2578cf524e2753892e2a52b1f91ea4ba6ae774af473bfd96186c07f82"},
 "plain":{"url":"https://web.cec.gov.tw/api/file/a0b2a0e6-d808-4278-95b9-e2b55776253a.pdf","sha256":"038a51471067428dccda2a597e349434526b062fad247ff9296531dbcd1c25dd"}
}
for q, src in pdfs.items():
 flag='--'+q
 if flag in sys.argv:assert hash_bytes(Path(sys.argv[sys.argv.index(flag)+1]))==src['sha256']
js=list(rows_text(R/'changes.tsv'))
notes={row['station']:row for row in js}
assert list(notes)==old['amendment']['affectedPrecincts'] and len(js)==5
aug={r[0]:dict(zip(old['columns'],r)) for r in old['precincts']}
d={}
for q in csv.DictReader(gzip.open(tf,'rt',encoding='utf-8')):
 if q['office']!='council' or q['ballot']=='regional':continue
 k=(q['station'],q['ballot'])
 d[k]={j:q[j] if j in ('district_id','source_url') else int(q[j]) for j in ('district_id','registered_voters','ballots_cast','valid_votes','invalid_votes','source_url')}
rows=[]
for r in js:
 s=r['station']; a=aug[s]
 assert (a['townOfficial'],a['generalVillage'],a['generalNeighborhoodAsPrinted'])==(r['town'],r['general_village'],r['general_neighbors'])
 assert (a['indigenousNoteAug31'] or '')==r['old_note']
 assert (r['state']=='cleared')==(r['new_note']=='')
 eligible=r['new_ballots'].split(',') if r['new_ballots'] else []
 rows.append(dict(station=s,town=r['town'],general_village=r['general_village'],general_neighbors_as_printed=r['general_neighbors'],
   previous_amendment_note=r['old_note'] or None,revised_amendment_note=r['new_note'] or None,note_change=r['state'],
   named_ballots=eligible,named_village=r['named_village'] or None,named_neighbors=r['named_neighbors'] or None,
   amendment_page=1,august_notice_page=a['pdfPage'],election_day_station_totals={b:d[s,b] for b in ('plains','mountain')},
   allow_direct_village_allocation=False))
assert [i['station'] for i in rows if i['revised_amendment_note'] is None]==['0018','0348']
assert d['0018','mountain']['registered_voters']>0 and d['0348','plains']['registered_voters']>0
assert aug['0356']['generalVillage']=='大進村' and d['0356','mountain']['registered_voters']==0
assert aug['0349']['generalVillage']=='得安村' and d['0349','mountain']['registered_voters']==9 and d['0349','mountain']['valid_votes']==6
assert aug['0256']['generalVillage']=='美福村' and d['0256','plains']['registered_voters']==0
nearby=[{"station":s,"general_village":aug[s]['generalVillage'],"general_neighbors_as_printed":aug[s]['generalNeighborhoodAsPrinted'],"ballot":b,"turnout":d[s,b]} for s,b in [('0017','mountain'),('0256','plains'),('0347','plains'),('0356','mountain')]]
store('evidence.json',dict(schemaVersion=1,electionDate="2026-11-28", countyCode="10002",
 amendment=dict(date="2026-11-13",reference="宜選一字第1153150201號",article="https://web.cec.gov.tw/ilec/article/65822",physicalPage=1,pdfs=pdfs,
 source_reading="signed visual transcription cross-checked against same authority's unsealed document",not_referendum=True),
 records=rows,nearby_checks=nearby,scope="correction notice only; named groups are not exclusivity or a village vote table"))
print("PASS: 5 amendment rows, 5 unchanged general scope fields, 10 election-day counters and 4 nearby comparisons")
