import sys,json,hashlib,subprocess,re
from pathlib import Path
jf,dbf=sys.argv[1:]; d=json.loads(Path(jf).read_text()); db={c['id']:c for c in json.loads(Path(dbf).read_text())['contests']}
def verify_src(s):
    f=Path(s['file']+'.pdf')
    assert hashlib.sha256(f.read_bytes()).hexdigest()==s['sha256']
    return subprocess.check_output(['pdftotext','-f','1','-l','1','-layout',str(f),'-'],text=True)
for n in d['winnerNotices']:
    c=db[n['contestId']]; assert not c.get('winnerAnnouncement')
    w,=[p for p in c['candidates'] if p['elected']]
    for k in ['name','gender','votes']: assert w[k]==n[k]
    assert w['party']==('無黨籍' if n['party_recommendation']=='無' else n['party_recommendation'])
    s=verify_src(n['source'])
    if 'accessibleCopy' in n: s=verify_src(n['accessibleCopy'])
    if s.strip(): assert n['name'] in s and f"{n['votes']:,}" in s and re.search(r'第 *(\d+) *號',s)[1] in n['documentNumber']
    assert sum(w['votes'] for w in c['candidates'])==c['turnout']['valid']
    assert c['turnout']['valid']+c['turnout']['invalid']==c['turnout']['ballots']
l=d['lanyu']; assert '2 月 20 日發布當選人名單公告' in verify_src(l['minutes'])
assert l['actualPublicationDate'] is None and l['documentNumber'] is None
verify_src(l['source']); rows=l['precinctRows']; c=db[l['contestId']]
assert not c.get('winnerAnnouncement') and not c.get('precinct_results')
assert [r['precinct'] for r in rows]==[1,2,3,4]
for r in rows:
    assert sum(r['candidateVotes'])==r['valid'] and r['valid']+r['invalid']==r['ballots']
    assert r['ballots']+r['issuedNotCast']==r['issued'] and r['issued']+r['unused']==r['electorate']
for k,v in c['turnout'].items(): assert sum(r[k] for r in rows)==v
for w in c['candidates']: assert sum(r['candidateVotes'][w['number']-1] for r in rows)==w['votes']
print('Verified 3 announcement source fingerprints, unchanged totals, and 4 precincts.')
