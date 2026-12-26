from pathlib import Path
import csv,html,hashlib,gzip,re,io,json,sys,tarfile
from collections import defaultdict
if not __debug__:raise RuntimeError('Run without -O')
def sha(b):return hashlib.sha256(b).hexdigest()
def unique(d,k,v):
 assert k not in d,k
 d[k]=v
def clean(s):return ' '.join(html.unescape(re.sub('<[^>]*>',' ',s)).split())
root=Path(__file__).parent
def raw(name):return archive.extractfile(name).read()
path=root/'nccu.tar.gz'
assert sha(path.read_bytes())=='8d1c4c9f65d5878282328c038d5a441983adc96f92a35ba192b951442db605b0'
archive=tarfile.open(path)
urls=json.loads(raw('urls.json'))
def table(name):
 s=raw(name).decode()
 assert '113年01月13日' in clean(s) and '總統(副總統)選舉' in clean(s)
 return [[clean(x) for x in re.split('<td[^>]*>',r,flags=re.I)[1:]]for r in re.split('<tr[^>]*>',s,flags=re.I)[2:]]
aliases={'南投縣名間鄉部下村':'南投縣名間鄉廍下村','嘉義市東區東區原住民':'嘉義市東區各里平地、山地原住民','嘉義市西區西區原住民':'嘉義市西區各里平地、山地原住民','嘉義市西區磚窯里':'嘉義市西區磚磘里','連江縣北竿鄉橋仔村、芹壁村、板里村、白沙村':'連江縣北竿鄉橋仔村、芹壁村、坂里村、白沙村'}
people={1:'柯文哲',2:'賴清德',3:'侯友宜'}
def group(place):
 rows=defaultdict(dict)
 for tag in ['s','r01','r02','r03']:
  f=tag+place
  assert urls[f].startswith('https://vote.nccu.edu.tw/cec/vote')
  pages[f]=dict(url=urls[f],sha256=sha(raw(f)))
  for r in table(f):
   k=aliases.get(r[0],r[0])
   if tag=='s':
    v=list(map(int,r[1:4]))
    if r[4]=='--':
     assert v[1]==v[2]
     inferred.append(k)
     v.append(v[1]-v[2])
    else:v.append(int(r[4]))
    unique(rows[k],0,v)
   else:
    n=int(tag[-1]);assert int(r[2])==n and r[1]==people[n]
    unique(rows[k],n,int(r[3]))
 return {k:[v[1],v[2],v[3]]+v[0] for k,v in rows.items()}
def total(rows):return [sum(x) for x in zip(*rows,strict=True)]
def cec(f):return csv.reader(gzip.open('sources/villages/raw/2024/president/'+f+'.csv.gz','rt',encoding='utf-8-sig'))
votes=defaultdict(dict);stats={}
for r in cec('elctks'):
 if r[4]!='0000' and r[5]=='0000':unique(votes[':'.join(r[:5])],int(r[6]),int(r[7]))
for r in cec('elprof'):
 if r[4]!='0000' and r[5]=='0000':unique(stats,':'.join(r[:5]),[int(r[i])for i in (9,8,6,7)])
changes={}
for code in ['10017','10018','10020','09020','09007','10008']:
 p=Path('assets/village-elections/2024-president-regional')/(code+'.json')
 s=json.loads(p.read_text());ver=s['verification'];county=s['units'][0]['countyOfficial']
 assert s['countyCode']==code and s['electionDate']=='2024-01-13' and s['office']=='president'
 pages={};inferred=[];towns=defaultdict(dict);tv={}
 buf=gzip.open('sources/villages/taiwanvotes/2024/'+code+'.csv.gz','rb').read()
 assert sha(buf)==ver['taiwanvotes']['sha256']
 for r in csv.DictReader(io.StringIO(buf.decode('utf-8-sig'))):
  n=int(r['號次']);assert r['屆期']=='2024' and r['縣市']==county and r['候選人']==people[n]
  unique(tv,(county+r['鄉鎮市區']+r['村里'],n),int(r['得票數']))
 for u in s['units']:
  town=county+u['townOfficial'];key=town+u['nameOfficial'];uid=u['id']
  a={int(k.split(':')[-1]):v for k,v in u['votes']}
  assert len(a)==3 and a==votes[uid]=={n:tv.pop((key,n))for n in people}
  fields=[u['statistics'][k]for k in ('registered_voters','ballots_cast','valid_votes','invalid_votes')]
  assert fields==stats[uid] and fields[0]>=fields[1]==fields[2]+fields[3] and fields[2]==sum(a.values())
  unique(towns[town],key,[a[n]for n in people]+fields)
 assert not tv
 parents=group(county)
 for town,expected in towns.items():
  actual=group(town)
  assert actual==expected,(town,set(actual)^set(expected),[(k,actual[k],expected[k])for k in actual.keys()&expected.keys() if actual[k]!=expected[k]][:2])
  assert parents.pop(town)==total(expected.values())
 assert not parents
 agg=total([total(x.values())for x in towns.values()])
 assert agg==[int(r[3])for r in table('result') if r[0]==county]+[int(x)for r in table('stats')if r[0]==county for x in r[1:5]]
 proof=dict(status='record',matchingCells=len(s['units'])*3,statisticCells=len(s['units'])*4,towns=len(towns),invalidBySubtraction=inferred,pages=pages)
 assert ver['nccu'] in ({'status':'unchecked'},proof)
 ver['nccu']=proof
 ver['decision']='政大、中选会原表及 TaiwanVotes 逐原统计单元得票一致。四项统计与政大及中选会逐乡、县市对账。政大无效票双横线按投票数减有效票复算并核中选会明列值。合报不拆分，渠道可能同源，不推定当届边界。'
 print(code,len(towns),len(s['units']),len(inferred),agg)
 changes[p]=s
if '--apply' in sys.argv:
 for p,s in changes.items():p.write_text(json.dumps(s,ensure_ascii=False,separators=(',',':'))+'\n')
