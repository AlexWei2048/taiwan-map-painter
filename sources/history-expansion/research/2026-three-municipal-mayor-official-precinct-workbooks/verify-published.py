import collections as c,csv,gzip,hashlib,json,re,sys,zipfile
from pathlib import Path
import xlrd
from lxml import html
root=Path(sys.argv[1] if len(sys.argv)>1 else '.')
p=lambda s:root/s
def sha(s):return hashlib.sha256(p(s).read_bytes()).hexdigest()
def rd(s):return json.loads(p(s).read_bytes())
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']
n=lambda x:int(str(x).strip().replace(',',''))
cand=rd('cand/five-mayor-replay.json')
stem='2026-mayor-five-city-'
for f in [stem+'intake.json',stem+'regional.json']:
 assert sha('main/'+f)==sha('live/'+f)
assert sha('all.zip')==cand['officialZip']['sha256']
exception=cand['exception']
ub=html.fromstring(p('0929.html').read_bytes().decode('utf-8-sig'))
assert sha('0929.html')==exception['officialPage']['sha256']
web={n(r[1]):n(r[4]) for tr in ub.xpath('//tbody/tr') if len(r:=[td.text_content().strip() for td in tr.xpath('td')])==7}
assert {str(k):v for k,v in web.items()}==exception['adjudicatedVotes']
snap=rd('main/'+stem+'regional.json')
idx={(r['countyCode'],r['station']):r for r in snap['stations']}
assert len(idx)==len(snap['stations'])==8901
summary={}
with zipfile.ZipFile(p('all.zip')) as z:
 for co,a in cand['cities'].items():
  m=a['originalWorkbook']; b=z.read(m['member']);assert hashlib.sha256(b).hexdigest()==m['sha256']
  s=xlrd.open_workbook(file_contents=b).sheet_by_name(m['sheet'])
  cols={n(g[1]):j for j,v in enumerate(s.row_values(2)) if (g:=re.fullmatch(r'(\d+)\n[^\n]+\n[^\n]+',str(v)))}
  statcols={k:next(j for j,v in enumerate(s.row_values(1)) if str(v).startswith(letter+'\n')) for k,letter in zip(fields,'GCAB')}
  ss=set();town=None
  for i in range(5,s.nrows):
   row=s.row_values(i)
   if row[0] and not row[2]:town=row[0]
   if not re.fullmatch(r'\d+',str(row[2]).strip()):continue
   sid=str(row[2]).strip().zfill(4);assert sid not in ss;ss.add(sid)
   r=idx[co,sid];assert (r['townOfficial'],r['sourceRow'],r['sourceSheet'])==(town,i+1,s.name)
   st={k:n(row[j]) for k,j in statcols.items()};assert st==r['statistics']
   v={k:n(row[j]) for k,j in cols.items()}
   if (co,sid)==('63000','0929'):
    assert {str(k):x for k,x in v.items()}==exception['originalVotes']
    assert {x[1]:(x[2],x[3]) for x in r['adjudicatedVotes']}=={k:(raw,web[k]) for k,raw in v.items() if raw!=web[k]}
    v=web
   assert {k:x for _,k,x,_ in r['votes']}==v
   assert {k:col for _,k,_,col in r['votes']}=={k:xlrd.colname(j) for k,j in cols.items()}
   assert sum(v.values())==st['valid_votes'] and st['valid_votes']+st['invalid_votes']==st['ballots_cast']<=st['registered_voters']
  assert ss=={b for a,b in idx if co==a}
  summary[co]=dict(stations=len(ss),candidateCells=len(ss)*len(cols),statisticsFields=len(ss)*4,sourceWorkbookSha256=m['sha256'])
def rows(f):
 with gzip.open(p('cand/'+f),mode='rt',encoding='utf-8') as io:return list(csv.DictReader(io))
legacy={}
for co in ['64000','66000','67000']:
 v=rows(co+'-candidate-votes.csv.gz');t=rows(co+'-station-controls.csv.gz')
 for a in v:
  r=idx[co,a['station']];assert (a['candidate_id'],n(a['ballot_number']),n(a['votes'])) in [tuple(k[:3]) for k in r['votes']]
 for a in t:
  r=idx[co,a['station']];assert a['baseline_village_unit_id']==r['unitId'] and all(n(a[k])==r['statistics'][k] for k in fields)
 legacy[co]={'candidateCells':len(v),'stations':len(t),'statisticsFields':4*len(t)}
print(json.dumps(dict(summary=summary,legacy817=legacy,stationAssetSha256=sha('main/'+stem+'regional.json'),candidateControlsSha256=sha('main/'+stem+'intake.json'),officialArchiveSha256=sha('all.zip'),exceptionPageSha256=sha('0929.html')),indent=2))
