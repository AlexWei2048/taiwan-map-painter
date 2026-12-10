import hashlib,json,subprocess,sys,re
from pathlib import Path
from decimal import Decimal, ROUND_HALF_UP
def load(path): return json.loads(Path(path).read_text(encoding='utf-8'))
d=load(sys.argv[1]); cs={c['id']:c for c in load(sys.argv[2])['contests']}
def pdf(file,sha):
    assert hashlib.sha256(Path(file).read_bytes()).hexdigest()==sha
    return subprocess.check_output(['pdftotext','-f','1','-l','1','-layout',file,'-'],text=True)
k=d['kanding']; s=pdf('k.pdf',k['sha256']); c=cs[k['contestId']]; rr=k['rows']
pat=r'^ *(\d+)  +([\d,]+) +(\d+) +([\d,]+) +(\d+) +([\d,]+) +([\d,]+) +([\d,]+) +([\d.]+)\s*\n +(\d+) +(\d+) +(\d+)\s*$'
assert [[int(i),*[int(x) for x in v[-3:]],*[int(x.replace(',','')) for x in v[:-4]],v[-4]] for i,*v in re.findall(pat,s,re.M)]==[list(x.values()) for x in rr]
assert [r['precinct'] for r in rr]==list(range(1,13))
assert not c.get('precinct_results')
for r in rr:
    assert r['vote1']+r['vote2']+r['vote3']==r['valid']
    assert r['valid']+r['invalid']==r['ballots'] and r['ballots']+r['issuedNotCast']==r['issued'] and r['issued']+r['unused']==r['electorate']
    assert (100*Decimal(r['ballots'])/r['electorate']).quantize(Decimal('.01'),rounding=ROUND_HALF_UP)==Decimal(r['turnoutPercent'])
for k,v in c['turnout'].items(): assert sum(r[k] for r in rr)==v
for x in c['candidates']: assert sum(r['vote'+str(x['number'])] for r in rr)==x['votes']
for n in d['notices']:
    c=cs[n['contestId']]; assert not c.get('winnerAnnouncement') and not c.get('winnerAnnouncementEvidence')
    w,=[x for x in c['candidates'] if x['elected']]
    assert all(w[k]==n[k] for k in ('name','gender','votes'))
    assert w['party']==('無黨籍' if n['party_recommendation']=='無' else n['party_recommendation'])
    a=pdf(n['file']+'.pdf',n['sha256']); y,m,day=map(int,n['date'].split('-'))
    assert re.search(fr'{y-1911} 年 {m} 月 {day} 日',a)
    assert re.search(r'第 *(\d+) *號',a)[1] in n['documentNumber']
    assert re.search(n['name']+r'.*'+f"{n['votes']:,}",a)
print('12 original precincts reconciled; 2 dated winner notices verified.')
