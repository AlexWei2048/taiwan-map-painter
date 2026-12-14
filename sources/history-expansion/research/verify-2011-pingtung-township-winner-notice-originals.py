import hashlib,json,re,subprocess,sys,unicodedata
from pathlib import Path
jp,pdf,alt,asset=sys.argv[1:]
def load(p): return json.loads(Path(p).read_text(encoding='utf-8'))
def page(p,n): return unicodedata.normalize('NFKC',subprocess.check_output(['pdftotext','-f',str(n),'-l',str(n),'-layout',p,'-'],text=True))
d=load(jp)
assert hashlib.sha256(Path(pdf).read_bytes()).hexdigest()==d['source']['sha256']
assert hashlib.sha256(Path(alt).read_bytes()).hexdigest()==d['comparisonSource']['sha256']
cs={c['id']:c for c in load(asset)['contests']}
for x in d['contests']:
    c=cs[x['contestId']]; n=x['notice']; p=page(pdf,n['pdfPage']); y,m,day=map(int,n['date'].split('-'))
    assert re.search(fr'{y-1911} 年 {m} 月 {day} 日',p)
    assert re.search(r'第 *(\d+) *號',p)[1] in n['documentNumber']
    line=next(l for l in p.splitlines() if n['name'] in l)
    assert f"{n['votes']:,}" in line and n['gender'] in line
    if n['recommendationAsPrinted']: assert n['recommendationAsPrinted'] in line
    else: assert re.search(r'日 +1,720\s*$',line)
    assert c.get('winnerAnnouncement') is None
    assert [z['votes'] for z in c['candidates']]==x['votes']
    assert next(z['name'] for z in c['candidates'] if z['elected'])==n['name']
    z=c['turnout']; assert (z['electorate'],z['ballots'],z['valid'],z['invalid'])==(x['electors'],x['ballots'],sum(x['votes']),x['ballots']-sum(x['votes']))
    for k in x['votes']: assert f"{k:,}" in page(pdf,x['rollPage'])
    for k in (x['electors'], x['ballots']): assert f"{k:,}" in page(pdf,x['minutesPage'])
assert re.search(r'周巧雲.*無 +1,720',page(alt,1))
print('Verified 2 original notice dates, candidate and turnout reconciliation, and Fangshan blank vs explicit 無.')
