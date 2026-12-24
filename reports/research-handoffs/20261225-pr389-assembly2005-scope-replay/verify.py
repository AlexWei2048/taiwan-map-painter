#!/usr/bin/env python3
"""Recheck PR #389 original output without promoting any unresolved fields."""
import hashlib,json,re,html,subprocess,sys
from concurrent.futures import ThreadPoolExecutor
BASE='https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/'
PAGE='https://alexwei2048.github.io/taiwan-map-painter/'
REVIEW_MAIN='4e2a18e884a795454a848053d08074710bbd757a'
ORIGINAL='d2e480b2eb5d5662a0889c3e6e1a8928e1c368bf'
PATH='reports/research-handoffs/20261207-national-assembly-2005-quota-returns.json'
def get(url):
    return subprocess.check_output(['curl','-fsSL','--max-time','90',url])
def digest(b):return hashlib.sha256(b).hexdigest()
def text(b):
    if b.startswith(b'%PDF'): return subprocess.check_output(['pdftotext','-layout','-','-'],input=b).decode()
    return re.sub(r'\s+',' ',html.unescape(re.sub('<[^>]+>',' ',b.decode('utf8',errors='replace'))))
from pathlib import Path
# Exact original archive is part of this candidate; archived blob was read back.
e=json.loads(Path(PATH).read_text())
files=['assets/history-national-assembly-2005.json','history-national-assembly.js','history-coverage.js']
main=sys.argv[1] if len(sys.argv)>1 else REVIEW_MAIN
with ThreadPoolExecutor() as pool:
    dep=list(pool.map(lambda f:(f,get(BASE+main+'/'+f),get(PAGE+f)),files))
for f,a,b in dep:
    assert a==b,f
    print(f,digest(a))
a=json.loads(dep[0][1])
sources=[e['quota']['source']]+[r['url'] for r in e['returns']['countyRows']]
with ThreadPoolExecutor() as pool: raw=list(pool.map(get,sources))
for url,b in zip(sources,raw):print(url,len(b),digest(b))
rule=text(raw[0])
for needle in ['每滿四人，應有婦女當選名額一人','每滿三十人，應有原住民當選名額一人','兼具婦女、原住民身分者，以原住民當選名額計算之']:
    assert needle in rule,needle
for q,l in zip(e['quota']['rows'],a['lists']):
    assert q['number']==l['number'] and q['seats']==l['seats']
    assert q['womenMinimum']==l['reserved_seats']==l['seats']//4
    assert q['minorityMinimum']==l['minority_reserved_seats']==l['seats']//30
assert sum(x['reserved_seats'] for x in a['lists'])==70
assert sum(x['minority_reserved_seats'] for x in a['lists'])==7
pdf=text(raw[1]); t=[int(x.replace(',','')) for x in re.findall(r'^\s*\d{1,2}\s+[^\n]*?([\d,]+)\s*$',pdf,re.M)]
assert t==e['returns']['countyRows'][0]['votes'],t
pdf=text(raw[2]); s=re.sub(r'\s+',' ',pdf); start=s.index('經投票結果'); end=s.index('投票率為',start)
t=[int(x) for x in re.findall(r'得\s*(\d+)\s*票',s[start:end])]
assert t==e['returns']['countyRows'][1]['votes'],t
assert '20.54%' in s[end:end+50]
p1,p2,p3,*rest=text(raw[3]).split('\f')
r1=[re.findall(r'\d+',l) for l in p1.splitlines() if re.match(r'^\S+\s+\d+',l) and len(re.findall(r'\d+',l))==8]
r2=[re.findall(r'\d+',l) for l in p2.splitlines() if re.match(r'^\s*\d+\s+\d+',l) and len(re.findall(r'\d+',l))==9]
r3=[re.findall(r'\d+',l) for l in p3.splitlines() if re.match(r'^\s*\d+\s+\d+',l) and len(re.findall(r'\d+',l))==5]
assert len(r1)==len(r2)==len(r3)==19,(len(r1),len(r2),len(r3))
for i,row in enumerate(e['returns']['chiayiTownRows']):
    n,v,valid,invalid,cast,eligible,issued=row
    orig=list(map(int,r1[i]+r2[i][:4])); assert v==orig,(n,v,orig)
    assert [valid,invalid,cast,issued]==list(map(int,r2[i][4:8]))
    assert eligible==int(r3[i][1])==int(r3[i][-1])
    formal=next(x for x in a['towns'] if x['county']=='嘉義縣' and x['town']==n)
    assert [v,valid,invalid,cast,eligible]==[[x['votes'] for x in formal['votes']],formal['valid_votes'],formal['invalid_votes'],formal['ballots_cast'],formal['registered_voters']]
    assert sum(v)==valid and valid+invalid==cast
assert '本表僅供參考' in p1.replace(' ','')
m=text(raw[4]); start=m.index('結聯盟8票'); end=m.index('有效票數為2257',start); vals=[int(i) for i in re.findall(r'(\d+)票',m[start:end])]
assert vals==e['returns']['countyRows'][3]['votes']
assert '廢票33張' in m and '總投票率為29.97%' in m
for r in e['returns']['countyRows']:
    formal=next(x for x in a['counties'] if x['county']==r['county'])
    assert r['votes']==[x['votes'] for x in formal['votes']]
    for k in ('valid_votes','invalid_votes','ballots_cast','eligible_voters'):
        if k in r:assert r[k]==formal['registered_voters' if k=='eligible_voters' else k]
print('PASS #389: 24 legal minima, 48 county votes, 216 town votes, 72 core town statistics and 18 internal issued-not-cast source fields; publication is existing data, not increment. Scope partial; no closure or task removed.')
