import json,re,unicodedata as U,collections as C
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');n=lambda x:cc.convert(U.normalize('NFKC',x)).replace('臺','台')
form=json.load(open('/tmp/islnext/main/assets/history-legislative-2004.json'));d=C.defaultdict(C.Counter)
for a in form['rows']:
 if a['electorate']=='regional' and a['level']=='county':d[a['county']][a['party']]+=a['votes']
p=['中国国民党','民主进步党','新党','建国党','亲民党','台湾团结联盟','台湾慧行志工党','无党团结联盟','工教联盟','无党籍'];out={};diff=[]
for l in open('B2004005.txt'):
 x=l.split()
 if not x or n(x[0]) not in d:continue
 c=n(x[0]);v=[int(t.replace(',','')) for t in [x[1],*x[2::2]]];a=[sum(d[c].values()),*[d[c][k] for k in p]]
 if v!=a:diff.append([c,v,a])
 out[c]=v
assert len(out)==25 and len(diff)==2 and {x[0] for x in diff}=={'桃园县','台中县'}
assert all(x[1][0]==x[2][0] for x in diff)
assert '桃園縣           王學慧' in Path('roster.txt').read_text()
Path('nccu-preflight.json').write_text(json.dumps({'countyCount':25,'countyValidMatch':25,'partyRows':25,'exactPartyRows':23,'differences':diff,'decision':'NCCU B2004005 places 820 votes of Taiwan Hui-Hsing Volunteers Party in Taichung County; official candidate roster explicitly lists 王學慧 in 桃園縣, direct CEC 26 and all formal parent totals support 820 Taoyuan; retain source discrepancy, no changes to formal parent totals.'},ensure_ascii=False,indent=2))
