from pathlib import Path
import csv,json,hashlib
p=Path(__file__).parent
def chk(n,h):
 f=p/n;assert hashlib.sha256(f.read_bytes()).hexdigest()==h;return f
g=json.loads((p/'corrected-groups.json').read_text());geo=json.loads((p/'geometry-proof.json').read_text())
n=[r for r in csv.DictReader(chk('2001-nccu-votes.csv','b3869a6433d2bb77ab626623477cde8bc66381a7ab6cead1d25c276b82103eff').open(encoding='utf-8-sig')) if r['選區']=='連江縣' and r['地區別']=='區域']
s=[r for r in csv.DictReader(chk('2001-nccu-stats.csv','127f7be54004cbadca493c31be32b3382dc4696294078ce126b4489592f6fd9b').open(encoding='utf-8-sig')) if r['縣市選區']=='連江縣' and r['選舉別']=='區域']
t=list(csv.DictReader(chk('tv-lienchiang.csv','bb78ed4139e290f9047d5b876dfdbf6b2261f0f01d2bd2382979ba898ad7a934').open(encoding='utf-8-sig')))
nccu=[];tv=[]
for u in g:
 names=geo['groupScopes'][str(u['station'])]['nameOfficial'].split('、');labels=['連江縣'+u['townOfficial']+k for k in names]
 a=[r for r in n if r['鄉鎮區']=='連江縣'+u['townOfficial'] and r['里'] in labels]
 b=[r for r in s if r['鄉鎮']=='連江縣'+u['townOfficial'] and r['里'] in labels]
 assert len(a)==2 and len(b)==1
 votes={str(int(r['號次'])):int(r['里_得票數']) for r in a}
 stats={k:int(b[0][v]) for k,v in [('registered_voters','里_選舉人數'),('ballots_cast','里_投票數'),('valid_votes','里_有效票數'),('invalid_votes','里_無效票數')]}
 assert votes==u['votes'] and stats==u['statistics']
 nccu.append({'station':u['station'],'nccuLabel':b[0]['里'],'votes':votes,'stats':stats})
 a=[r for r in t if r['鄉鎮市區']==u['townOfficial'] and set(r['村里'].replace('板里村','坂里村').split('、')).issubset(set(names))]
 assert len(a)==2 and {r['號次']:int(r['得票數']) for r in a}==votes
 got=set(a[0]['村里'].replace('板里村','坂里村').split('、'))
 assert got==set(names) or u['station']==9 and got=={'中柳村'}
 tv.append({'station':u['station'],'label':a[0]['村里'],'votes':votes,'fullScopeMatch':got==set(names)})
assert nccu==json.loads((p/'nccu-lienchiang-extract.json').read_text())
assert tv==json.loads((p/'tv-lienchiang-extract.json').read_text())
print('NCCU 18票/36統計；TV 18票/8全組名與1組標示缺漏，全部復放相符')
