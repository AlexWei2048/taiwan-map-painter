#!/usr/bin/env python3
"""Read only: python audit-absorption.py <directory containing 819/, 821/, main/, live/ and all.zip>."""
from pathlib import Path
from collections import Counter
import gzip, hashlib, json, re, sys, zipfile
import xlrd
d=Path(sys.argv[1])
def read(p): return json.loads(p.read_bytes())
def sh(b):return hashlib.sha256(b).hexdigest()
def sha(p):return sh(p.read_bytes())
def iv(x):
 s=str(x).strip().replace(',','')
 if not s:raise ValueError('blank worksheet cell')
 return int(float(s))
def key(r):return r['contestId'],r['station']
cts=['63000','64000','66000','67000','68000','10007']
checks={}
formal={}
m=read(d/'main/2026-council-intake.json')
for b in ['intake','regional','plains','mountain']:
 f=f'2026-council-{b}.json'; p=d/'main'/f
 checks[f]=sha(p);assert checks[f]==sha(d/'live'/f)
 if b=='intake': continue
 assert next(x for x in m['files'] if x['ballot']==b)['sha256']==checks[f]
 for r in read(p)['stations']:
  if r['countyCode'] not in cts: continue
  assert key(r) not in formal
  formal[key(r)]=(b,r)
assert sha(d/'all.zip')==m['sourceArchive']['sha256']
z=zipfile.ZipFile(d/'all.zip')
stats={'A':'valid_votes','B':'invalid_votes','C':'ballots_cast','D':'issued_not_cast','E':'ballots_issued','F':'unused_ballots','G':'registered_voters'}
core={stats[c] for c in 'ABCG'}
seen=set(); held=[]; counties={}
for county in cts:
 group=d/('821' if county=='10007' else '819')
 rec=read(group/(county+'-reconciliation.json'))
 blob=z.read(rec['member'])
 assert sh(blob)==rec['memberSha256']
 w=xlrd.open_workbook(file_contents=blob)
 files=sorted(group.glob(county+'-??-precinct.json.gz'))
 assert len(files)==len(w.sheet_names())
 numbers=Counter(); optional={x:0 for x in ('issued_not_cast','ballots_issued','unused_ballots')}
 missingrows=[]
 for file in files:
  rows=json.loads(gzip.decompress(file.read_bytes()))
  source={r['originalSheet'] for r in rows}; sheet,=source
  ws=w.sheet_by_name(sheet)
  sdef=rec['ballotSheets'][sheet]
  ids={int(n):row['candidateId'] for n,row in sdef['candidates'].items()}
  cols={}
  for j,c in enumerate(ws.row_values(sdef['candidateHeaderExcelRow']-1)):
   line=str(c).split('\n',1)[0].strip()
   if re.fullmatch(r'\d+',line):
    no=int(line); assert no not in cols and no in ids
    cols[no]=j
  assert cols.keys()==ids.keys()
  statcols={stats[str(c)[0]]:j for j,c in enumerate(ws.row_values(1)) if str(c)[:2] in {k+'\n' for k in stats}}
  assert set(statcols)==set(stats.values()), (county,sheet,statcols)
  raw_stations={i+1 for i in range(3,ws.nrows) if re.fullmatch(r'\d+',str(ws.cell_value(i,2)).strip())}
  matched=set()
  for r in rows:
   k=key(r); assert k not in seen;seen.add(k)
   i,*rest=r['originalExcelRows']; assert i not in matched;matched.add(i)
   raw=ws.row_values(i-1)
   assert iv(raw[2])==int(r['station'])
   assert {ids[n]:iv(raw[j]) for n,j in cols.items()}==r['candidateVotes'], k
   st=r['statistics']
   assert {s:iv(raw[j]) for s,j in statcols.items()}==st,k
   assert sum(r['candidateVotes'].values())==st['valid_votes']
   assert st['registered_voters']>=st['ballots_cast']==st['valid_votes']+st['invalid_votes']
   for s in optional: optional[s]+=int(st[s]>0)
   numbers['originalRows']+=1;numbers['originalVoteCells']+=len(ids);numbers['originalContinuationRows']+=len(rest)
   if county=='66000' and r['contestId']=='council:66000:04':
    assert k not in formal
    held.append([r['station'],len(ids),st['valid_votes'],st['invalid_votes']])
    continue
   assert k in formal, k
   b,f=formal[k];assert b==r['electorate']
   assert {c:v for c,n,v,col in f['votes']}==r['candidateVotes'],k
   assert f['statistics']=={s:st[s] for s in core},k
   assert f['sourceSheet']==sheet and f['sourceRow']==i and f['continuationRows']==rest,k
   numbers['acceptedRows']+=1; numbers['acceptedVoteCells']+=len(ids)
   numbers['acceptedStatisticsCells']+=4
   numbers[b+'Rows']+=1;numbers[b+'VoteCells']+=len(ids)
  assert matched==raw_stations,(county,sheet,len(matched),len(raw_stations),sorted(raw_stations-matched)[:5])
 assert rec['zipSha256']==sha(d/'all.zip')
 counties[county]={'counts':dict(numbers),'workbookMember':rec['member'],'workbookSha256':sh(blob),'originalAncillaryNonzeroRows':optional}
assert set(formal)==seen-{('council:66000:04',s[0]) for s in held}
assert len(held)==160 and sum(s[1] for s in held)==1440
print(json.dumps({'mainAndPagesSha256':checks,'officialZipSha256':sha(d/'all.zip'),'counties':counties,
    'taichungD4HeldOpeningOnly':{'rows':len(held),'votes':sum(s[1] for s in held),'valid':sum(s[2] for s in held),'invalid':sum(s[3] for s in held)},
    'method':'Official XLS to fixed study extraction to current deployed structured data; no inferred mapping; no data increment.'},ensure_ascii=False,indent=2,sort_keys=True))
