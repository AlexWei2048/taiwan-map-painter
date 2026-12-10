import hashlib,json,re,sys,subprocess
from pathlib import Path
data,pdf,asset=sys.argv[1:]
d=json.loads(Path(data).read_text()); n=d['notice']
assert hashlib.sha256(Path(pdf).read_bytes()).hexdigest()==n['sha256']
s=subprocess.check_output(['pdftotext','-f','1','-l','1','-layout',pdf,'-'],text=True)
assert re.search(r'105 年 1 月 22 日',s) and '1053150022' in s
assert re.search(r'張全馨嵐 +女 .*無 +774',s)
c=next(c for c in json.loads(Path(asset).read_text())['contests'] if c['id']==d['contestId'])
assert not c.get('winnerAnnouncement')
w,= [w for w in c['candidates'] if w['elected']]
assert all(w[k]==n['winnerAsPrinted'][k] for k in ['name','gender','votes'])
assert w['party']=='無黨籍'
assert len(c['town_results'])==4 and len(c['candidates'])==4
for k in c['turnout']:
    assert sum(t['turnout'][k] for t in c['town_results'])==c['turnout'][k]==d['existingTownTotals'][k]
for w in c['candidates']:
    assert sum(next(a['votes'] for a in t['candidates'] if a['number']==w['number']) for t in c['town_results'])==w['votes']
assert c['turnout']['ballots']==c['turnout']['valid']+c['turnout']['invalid']
print('One original notice checked; all four existing township returns reconcile.')
