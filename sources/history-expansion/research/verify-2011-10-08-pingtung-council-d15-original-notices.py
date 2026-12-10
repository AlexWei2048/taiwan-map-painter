import collections,hashlib,json,re,subprocess,sys,unicodedata
from pathlib import Path
d,pdf,db,queue=sys.argv[1:]
load=lambda p:json.loads(Path(p).read_text(encoding='utf-8'))
x=load(d)
assert hashlib.sha256(Path(pdf).read_bytes()).hexdigest()==x['source']['sha256']
def page(n):
    return unicodedata.normalize('NFKC',subprocess.check_output(['pdftotext','-f',str(n),'-l',str(n),'-layout',pdf,'-'],text=True))
s=page(512)
assert '10031501561' in s
for row in x['precincts']:
    assigned=row['assigned'].replace('–','-')
    assert re.search(r'^ *'+str(row['number'])+r' +'+row['venue']+r' +'+row['town']+r'.*'+re.escape(assigned).replace('村','村 *').replace('鄰',' *鄰'),s,re.M),row
assert collections.Counter(r['town'] for r in x['precincts'])=={'恆春鎮':1,'車城鄉':1,'滿州鄉':1,'牡丹鄉':7}
assert [r['number'] for r in x['precincts']]==list(range(1,11))
w=page(515)
assert '1003150345' in w and re.search(r'100 年 10 月 14 日',w) and re.search(r'許天賜 +男 .* 無 +1,658',w)
assert '4,424' in page(514) and re.search(r'4,424 +2,648',page(204))
c=next(c for c in load(db)['contests'] if c['id']==x['contestId'])
assert not c.get('town_results') and not c.get('partial_town_results')
assert any(t['taskId']==x['taskId'] and t['field']=='town' for t in load(queue)['records'])
for a,b in zip(x['resultRoll']['rows'], c['candidates'],strict=True):
    assert all(a[k]==b[k] for k in ('name','number','gender','votes','elected'))
    assert re.search(a['name']+r' +'+a['gender']+r' .* '+f"{a['votes']:,}"+r' +'+('是' if a['elected'] else '否'),page(564))
t=c['turnout']
assert t==x['existingTurnout']
assert sum(r['votes'] for r in c['candidates'])==t['valid'] and t['valid']+t['invalid']==t['ballots']
print('Verified original notice, 10 precinct assignments, 2 candidate returns, and unchanged district totals.')
