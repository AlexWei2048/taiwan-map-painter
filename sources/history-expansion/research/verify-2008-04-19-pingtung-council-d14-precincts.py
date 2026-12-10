import hashlib,json,re,subprocess,sys,unicodedata
from pathlib import Path

def load(p): return json.loads(Path(p).read_text())
data=load(sys.argv[1]); pdf=Path(sys.argv[2]); db=load(sys.argv[3]); queue=load(sys.argv[4])
assert hashlib.sha256(pdf.read_bytes()).hexdigest()==data['source']['sha256']
def page(n):
    return unicodedata.normalize('NFKC', subprocess.check_output(['pdftotext','-f',str(n),'-l',str(n),'-layout',str(pdf),'-'],text=True))
s=page(231); pos=0
for p in data['precincts']:
    m=re.search(r'^ *'+str(p['number'])+r' +'+p['venue']+r' +屏東縣'+p['town'],s[pos:],re.M)
    assert m, p
    pos+=m.end()
    for village in p['assignedVillages']: assert village in s
assert [p['number'] for p in data['precincts']]==list(range(1,10))
assert len({v for p in data['precincts'] for v in p['assignedVillages']})==12
assert data['source']['document'].split('第')[1].replace('號','') in s
assert '0973100151' in page(235) and re.search(r'97 年 4 月 25 日',page(235))
assert [len([p for p in data['precincts'] if p['town']==t]) for t in ['獅子鄉','枋山鄉']]==[8,1]
c=next(c for c in db['contests'] if c['id']==data['contestId'])
assert not c.get('town_results') and not c.get('partial_town_results')
assert any(q['taskId']==data['taskId'] and q['field']=='town' for q in queue['records'])
t={**c['turnout'],'candidateVotes':sum(p['votes'] for p in c['candidates'])}
assert t==data['existingDistrictTotals'] and t['ballots']==t['valid']+t['invalid'] and t['valid']==t['candidateVotes']
assert all(k not in p for p in data['precincts'] for k in data['openFields'])
print('Verified: 9 precincts, 12 villages, 2 townships, notice date and existing district totals; no invented returns')
