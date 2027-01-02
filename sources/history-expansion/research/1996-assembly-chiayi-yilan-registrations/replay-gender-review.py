"""Read-only: recheck the conflict before consideration; never edits production."""
import csv, hashlib, json, pathlib, re, subprocess, sys
p=pathlib.Path(__file__).resolve().parent
root=pathlib.Path(sys.argv[1])
originals=pathlib.Path(sys.argv[2])
j=json.loads((p/'gender-review.json').read_text())
def load(rel):
    return json.loads((root/rel).read_text())
for s in j['evidence']:
    f=(p if s['archivedInPackage'] else originals)/s['file']
    assert hashlib.sha256(f.read_bytes()).hexdigest()==s['sha256'],f
r,=[x for x in csv.DictReader((p/'roster.csv').open()) if x['district_code']==j['districtCode'] and x['ballot']=='1']
assert (r['name'],r['gender'],r['printed_party'])==('張慶文','女','新黨')
y=load('sources/history-expansion/national-assembly-1996-regional-raw-reconciled.json')
d,=[x for x in y['districts'] if x['code']==j['districtCode']]
a,=[x for x in d['candidates'] if x['number']==j['ballot']]
assert (a['name'],a['party'],a['gender'],a['votes'],a['elected'])==('張慶文','新黨','女',4768,False)
q=load('sources/history-expansion/national-assembly-yilan-1991-1996-official.json')['audit1996']
assert len(q['differences'])==1 and q['differences'][0]['official']=='男' and q['differences'][0]['existing']=='女'
for e in q['districts']:
    if e['number']==1:
        c,=[x for x in e['candidates'] if x['number']==1]
        assert (c['name'],c['party'],c['gender'],c['votes'],c['elected'])==('張慶文','新黨','男',4768,False)
assert sum(x['votes'] for x in d['candidates'])==d['valid_votes']==109130
assert d['registered_voters']>=d['ballots_cast']==d['valid_votes']+d['invalid_votes']==111560
js=(root/'history-assembly-1996.js').read_text()
assert "corrected=d.code==='03|002|01'&&c.number===1" in js and "gender=corrected?'男':" in js, 'runtime adjudication changed; ask maintainer to re-evaluate'
line=subprocess.check_output(['pdftotext','-f','1','-l','1','-layout',str(p/'yilan-result-original.pdf'),'-'],text=True)
assert re.search(r'1\s+張慶文\s+男\s+新\s*黨\s+4,768\s+否',line)
print('Identity, conflicting values, source hashes, formal adapter and district controls verified. No production write.')
