"""Verify Yunlin's ballot-specific public scope and the two visually reviewed PDF records."""
import csv,io,json,hashlib,re,subprocess,sys,zipfile
from pathlib import Path
from collections import defaultdict,Counter
from xml.etree import ElementTree as ET
import xlrd
here=Path(__file__).resolve().parent
p=Path(sys.argv[1]) if len(sys.argv)>1 else here
s=json.loads((here/'sources.json').read_text())
def get(f):
 q=p/f
 b=q.read_bytes() if q.exists() else subprocess.check_output(['curl','-fsSL','--max-time','90',s[f]['url']])
 assert hashlib.sha256(b).hexdigest()==s[f]['sha256'],f
 return b
def rows(f,sep=','):return csv.DictReader(io.StringIO(get(f).decode('utf-8-sig')),delimiter=sep)
def tx(t):
 out=defaultdict(list)
 for d in json.loads(get(t+'.json'))['depts']:
  for l in d['lis']:
   for x in l['tboxs']:
    out[x['tboxNo']].append((d['deptCode'],l['liCode'],l['liName'],re.sub('<[^>]+>','',x['ScopeLiName']),re.sub('<[^>]+>','',x['neighbor'])))
 return out
def vals(s):
 if not re.fullmatch('[0-9]+(-[0-9]+)?(,[0-9]+(-[0-9]+)?)*',s):return None
 return {n for v in s.split(',') for a in [list(map(int,v.split('-')))] for n in range(a[0],a[-1]+1)}
paper={}
xml=ET.fromstring(zipfile.ZipFile(io.BytesIO(get('general.ods'))).read('content.xml'))
for row in xml.findall('.//{*}table-row'):
 a=[''.join(x.itertext()) for x in list(row)[:5]]
 if a and (m:=re.fullmatch(r'雲林縣(.+?)第(\d{4})投開票所',a[0])):
  assert m[2] not in paper
  paper[m[2]]=(m[1],a[3])
ref={r['precinct']:(r['town_original'],r['village_original']) for r in rows('prior-general-village-reference.csv')}
assert paper==ref and len(paper)==638
own=tx('01'); assert len(own)==637 and set(paper)-set(own)=={'0475'} and not set(own)-set(paper)
d={c['deptCode']:c['deptName'] for c in json.loads(get('directory.json'))['depts']}
am={r['precinct']:r for r in rows('prior-amended-0001-0063.tsv','\t')}
for name in ('taixi.pdf','county-bulletin.pdf'):
 t=subprocess.check_output(['pdfinfo','-'],input=get(name)).decode()
 assert re.search(r'^Pages:\s+2$',t,re.M)
# These exact strings were visually transcribed from PDF physical page 2;
# the hash above pins the source. Do not infer neighbors absent from the scan.
visible={'0061':{'document':'taixi.pdf','page':2,'village':'和豐村','neighbors':'21-27,32-37'},
         '0475':{'document':'county-bulletin.pdf','page':2,'village':'文化里','neighbors':'1-12'},
         '0476':{'document':'county-bulletin.pdf','page':2,'village':'文化里','neighbors':'13-21'}}
assert vals(visible['0475']['neighbors']).isdisjoint(vals(visible['0476']['neighbors']))
assert set.union(vals(visible['0475']['neighbors']),vals(visible['0476']['neighbors']))==set(range(1,22))
checks=Counter(); TSV=[]
for k,(t,v) in sorted(paper.items()):
 w=own.get(k,[]); r={n[-1] for n in w}
 ids={(n[0],n[1]) for n in w}
 if w:
  assert len(ids)==1 and {n[2] for n in w}=={v} and all(d[n[0]]==t for n in w)
 else:
  assert k=='0475' and v==visible[k]['village']
 prev=am.get(k,{}).get('general_neighbors_original','')
 status='village_agrees'
 if prev:
  a=vals(prev); b=[vals(n) for n in r]
  if a is not None and all(x is not None for x in b) and a==set.union(*b):
   status='amendment_numeric_agrees'
  elif prev=='全村' and r=={v}:status='amendment_whole_village_agrees'
  else:
   assert k=='0061' and prev=='21-27,32-' and r=={visible[k]['neighbors']}
   status='truncation_resolved_by_bulletin'
 else:
  if k=='0475':status='missing_online_confirmed_in_county_bulletin'
 checks[status]+=1
 dept,vc=next(iter(ids),('',''))
 TSV.append([k,t,v,dept,vc,prev,';'.join(sorted(r)),visible.get(k,{}).get('neighbors',''),status])
assert checks==dict(village_agrees=574,amendment_numeric_agrees=61,amendment_whole_village_agrees=1,truncation_resolved_by_bulletin=1,missing_online_confirmed_in_county_bulletin=1)
inputs={t:tx(t).get('0475',[]) for t in ('02','03')}
assert {q[2] for q in inputs['02']}=={'鎮東里','文化里'} and {q[2] for q in inputs['03']}=={'文化里'}
assert any(q[2]=='鎮東里' and '異動至本所' in q[-1] for q in inputs['02'])
archive=zipfile.ZipFile(io.BytesIO(get('returns.zip')))
result=[]
for title,t,sheet in [('mayor',1,'雲林縣'),('council',2,'第1選舉區'),('township',3,'斗六市'),('plains',2,'第7選舉區'),('mountain',2,'第8選舉區')]:
 member=next(f for f in archive.namelist() if f'縣表3-{t}-10009' in f)
 b=archive.read(member); w=xlrd.open_workbook(file_contents=b).sheet_by_name(sheet)
 ns=[(re.match(r'^(\d+)\n',v)[1],j) for j,v in enumerate(w.row_values(2)) if isinstance(v,str) and re.match(r'^(\d+)\n',v)];N=len(ns)
 i,x=next((i,w.row_values(i)) for i in range(4,w.nrows) if str(w.cell_value(i,2)).lstrip('0')=='475')
 n=lambda z:int(str(z).replace(',',''))
 nums={k:n(x[j]) for k,j in ns}
 stats={k:n(x[N+j]) for k,j in [('valid_votes',3),('invalid_votes',4),('ballots_cast',5),('registered_voters',9)]}
 assert sum(nums.values())==stats['valid_votes'] and stats['valid_votes']+stats['invalid_votes']==stats['ballots_cast']<=stats['registered_voters']
 label=x[1]
 if title=='mountain':
  assert label=='鎮東里、' and w.cell_value(i+1,1)=='文化里'
  label+='文化里'
 else:assert label=='文化里'
 record=dict(ballot=title,sheet=sheet,physicalRow=i+1,printedScope=label,stats=stats,officialBallotNumberVotes=nums,member=member,memberSha=hashlib.sha256(b).hexdigest())
 if title in ('mayor','council','township'):
  j=json.loads(get('2026-'+title+'-regional.json'))
  idrow=next(u for u in j['units'] if u['townOfficial']=='斗六市' and u['nameOfficial']=='文化里')
  assert sorted(idrow['stationIds'])==['0475','0476']
  u=w.row_values(i+1);assert str(u[2]).lstrip('0')=='476'
  assert {k:stats[k]+n(u[N+k2]) for k,k2 in [('valid_votes',3),('invalid_votes',4),('ballots_cast',5),('registered_voters',9)]}==idrow['statistics']
  cand={c['id']:str(c['number']) for c in j['candidates']}
  assert {k:nums[k]+n(u[m]) for k,m in ns}=={cand[k]:v for k,v in idrow['votes']}
  record['currentVillageUnit']=idrow['id']
 result.append(record)
assert [r['stats']['valid_votes'] for r in result][-2:]==[0,5] and result[0]['stats']['valid_votes']==699
for f,out in [('county-scope.tsv','station\ttown\tvillage\tonlineDeptCode\tonlineVillageCode\tamendmentRaw\tonlineRange\tprintedSupplement\tstatus\n'+''.join('\t'.join(q)+'\n' for q in TSV)),
 ('exceptions.json',json.dumps({'date':'2026-11-28','counts':dict(checks),'scopedBulletinTranscription':visible,'douliu0475DistinctBallotScope':inputs,'douliu0475ReturnEvidence':result,'doesNotSplitVillageVotes':True},ensure_ascii=False,indent=2)+'\n')]:
 q=here/f
 if '--generate' in sys.argv:q.write_text(out)
 else:assert q.read_text()==out
print('638 stations, 637 online matches; 63 amended ranges checked; 0061 and 0475 paper evidence retained; five 0475 vote vectors close.')
