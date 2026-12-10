import hashlib,json,sys,re,subprocess
from pathlib import Path
d=json.loads(Path(sys.argv[1]).read_text()); db={c['id']:c for c in json.loads(Path(sys.argv[2]).read_text())['contests']}
for s in d['sources'].values():
    f=Path(s['file']+'.pdf')
    assert hashlib.sha256(f.read_bytes()).hexdigest()==s['sha256']
t=subprocess.check_output(['pdftotext','-layout','council.pdf','-'],text=True)
assert '中選務字第1133150297號' in t and '113年6月7日' in t and '20240611' in t
assert len({r['contestId'] for r in d['rows']})==5
for row in d['rows']:
    c=db[row['contestId']]
    assert not c.get('winnerAnnouncement') and not c.get('winnerAnnouncementEvidence')
    w,=[z for z in c['candidates'] if z['elected']]
    for k in ('name','gender','votes'): assert w[k]==row[k],(w,row,k)
    assert w['party']==('無黨籍' if row['party_recommendation']=='無' else row['party_recommendation'])
    if row['sourceId']=='council':
        assert re.search(row['name']+r'.*'+f"{row['votes']:,}",t)
    tot=c['turnout']
    assert sum(z['votes'] for z in c['candidates'])==tot['valid']
    assert tot['valid']+tot['invalid']==tot['ballots']<=tot['electorate']
print('Verified five by-election winners, four PDF fingerprints, and five result reconciliations.')
