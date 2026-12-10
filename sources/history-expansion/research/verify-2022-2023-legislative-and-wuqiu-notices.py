import hashlib,json,re,subprocess,sys
from pathlib import Path
def load(f): return json.loads(Path(f).read_text(encoding='utf-8'))
d=load(sys.argv[1]); cs={c['id']:c for c in load(sys.argv[2])['contests']}
normalize=lambda s:s.translate(str.maketrans('鴻中國國進黨','鸿中国国进党'))
for n in d['rows']:
    f=Path(n['file']+'.pdf'); assert hashlib.sha256(f.read_bytes()).hexdigest()==n['sha256']
    t=subprocess.check_output(['pdftotext','-f','1','-l','1','-layout',str(f),'-'],text=True)
    if t.strip():
        y,m,day=map(int,n['date'].split('-'))
        assert re.search(fr'{y-1911}\s*年\s*{m}\s*月\s*{day}\s*日',t)
        assert re.search(r'第\s*(\d{10})\s*號',t)[1] in n['documentNumber']
        assert re.search(n['name']+r' .*'+f"{n['votes']:,}",t)
        if n['gazetteDate']: assert n['gazetteDate'].replace('-','') in t
    c=cs[n['contestId']]; assert not c.get('winnerAnnouncement') and not c.get('winnerAnnouncementEvidence')
    w,=[x for x in c['candidates'] if x['elected']]
    assert normalize(w['name'])==normalize(n['name']) and w['gender']==n['gender'] and w['votes']==n['votes']
    assert normalize(w['party'])==normalize('無黨籍' if n['party_recommendation']=='無' else n['party_recommendation'])
    z=c['turnout']; assert sum(x['votes'] for x in c['candidates'])==z['valid'] and z['valid']+z['invalid']==z['ballots']<=z['electorate']
print('Four original notice fingerprints, four candidate and turnout reconciliations.')
