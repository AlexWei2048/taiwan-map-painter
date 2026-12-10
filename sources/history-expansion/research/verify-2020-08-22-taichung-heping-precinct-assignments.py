import json,re,subprocess,sys,hashlib
from pathlib import Path
def load(f): return json.loads(Path(f).read_text(encoding='utf-8'))
d=load(sys.argv[1]); cs={x['id']:x for x in load(sys.argv[2])['contests']}
def pdf(f, n):
    f=Path(f+'.pdf')
    assert hashlib.sha256(f.read_bytes()).hexdigest()==n['sha256']
    return subprocess.check_output(['pdftotext','-layout',str(f),'-'],text=True)
a=pdf('a',d['winnerNotice']); s1=pdf('s1',d['precinctNotice']); s=pdf('s3',d['precinctAssignment']); n=d['winnerNotice']
assert '109年8月28日' in a and '1093150348' in a and all(x in a for x in ('吳萬福','2,240','無'))
assert '109年7月6日' in s1 and '1093150260' in s1
r=d['precinctAssignment']['rows']; pages=s.split('\f')
assert len(r)==17 and len({x['village'] for x in r})==8
for i,x in enumerate(r,1):
    nr=x['precinct']; assert int(nr)==i and x['pdfPage']==(1 if i<15 else 2)
    z=pages[x['pdfPage']-1]
    line=next(i for i,l in enumerate(z.splitlines()) if f'第{nr}投開票所' in l)
    block=' '.join(z.splitlines()[max(0,line-2):line+1])
    assert x['village'] in block and all(part in block for part in x['neighborhoods'].replace('，',',').split(',')),x
c=cs[d['contestId']]; assert not c.get('winnerAnnouncement') and not c.get('precinctScopeEvidence')
w,=[z for z in c['candidates'] if z['elected']]
assert all(w[k]==n[k] for k in ('name','gender','votes')) and w['party']=='無黨籍'
assert sum(z['votes'] for z in c['candidates'])==c['turnout']['valid']
assert c['turnout']['valid']+c['turnout']['invalid']==c['turnout']['ballots']
print('Verified 17 precinct assignments and the original winner notice; no precinct votes inferred.')
