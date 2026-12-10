import json,sys,hashlib,re,subprocess
from pathlib import Path
from decimal import Decimal, ROUND_HALF_UP
j,p,m,a,db=sys.argv[1:]
load=lambda f:json.loads(Path(f).read_text(encoding='utf-8'))
d=load(j); q=d['precinctReturns2012']; n=d['notice2020']
for f,h in [(p,q['sha256']),(m,n['sha256']),(a,n['winnerSourceSha256'])]: assert hashlib.sha256(Path(f).read_bytes()).hexdigest()==h
def first(f): return subprocess.check_output(['pdftotext','-f','1','-l','1','-layout',f,'-'],text=True)
pat=r'^\s*(?:壽豐鄉\s+)?(\d+)\s+(\S.*?)\s{2,}'+r'\s+'.join([r'([\d,]+)']*8)+r'\s+([\d.]+)%'
parsed=[[int(i),v,*[int(x.replace(',','')) for x in cols[:-1]],cols[-1]] for i,v,*cols in re.findall(pat,first(p),re.M)]
rows=q['rows']; assert parsed==[list(r.values()) for r in rows]
assert [r['precinct'] for r in rows]==list(range(1,22))
for r in rows:
    assert r['valid']==r['candidateVotes'] and r['ballots']==r['valid']+r['invalid']
    assert r['issued']==r['ballots']+r['issuedNotCast'] and r['electorate']==r['issued']+r['unused']
    assert (Decimal(r['ballots'])*100/r['electorate']).quantize(Decimal('.01'),rounding=ROUND_HALF_UP)==Decimal(r['turnoutPercent'])
db={x['id']:x for x in load(db)['contests']}; c,t=[db[k] for k in d['contestIds']]
for k,v in c['turnout'].items(): assert sum(r[k] for r in rows)==v
assert not t.get('winnerAnnouncement')
w,=[c for c in t['candidates'] if c['elected']]
assert (w['name'],w['votes'])==(n['winner'],n['votes'])
assert '業於109年4月21日公告鄉長當選人名冊' in first(m)
assert n['noticeDocumentNumber'] is None and n['originalNotice'] is None
print('Verified 21 precinct rows, eight integer columns plus turnout rate, and the executed April 21 publication record.')
