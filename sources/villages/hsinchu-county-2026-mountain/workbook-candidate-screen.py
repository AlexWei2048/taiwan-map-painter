import gzip,json,xlrd,re,unicodedata as U,hashlib
from pathlib import Path
from collections import defaultdict,Counter
import sys
root=Path(sys.argv[1]); E=lambda f:json.loads((root/f).read_bytes())
R=lambda f:json.load(gzip.open(f))
K=('registered_voters','ballots_cast','valid_votes','invalid_votes')
num=lambda x:int(str(x).replace(',','').strip())
name=lambda x:U.normalize('NFC',x).strip().replace('･','．')
def key(t,ls):return (t,tuple(sorted({name(q) for a in ls for q in re.split(r'[、，,\n]+',a) if q.strip()})))
def sumRows(rr,ids):
 return ({k:sum(r['statistics'][k] for r in rr) for k in K},{c:sum(r['votes'][c] for r in rr) for c in ids})
w=xlrd.open_workbook('hsinchu.xls')
p=E('assets/history-2026.json'); out={'source':'https://vote.cec.gov.tw/home/assets/all.zip','memberSHA256':hashlib.sha256(Path('hsinchu.xls').read_bytes()).hexdigest(),'result':{},'scope':'original printed values only, not legal station assignment or dated boundaries; archive overlaps must not count as net additions'}
for code,f,b in [(12,'plains','plains'),(13,'d13','mountain'),(14,'d14','mountain')]:
 cid=f'council:10004:{code}'; sheet=f'第{code}選舉區';s=w.sheet_by_name(sheet);Roster={x['ballot_number']:x for x in p['candidacies'] if x['contest_id']==cid}
 j=next(i for i,x in enumerate(s.row_values(1)) if '有效票數' in str(x));ids=[]
 for x in s.row_values(2)[3:j]:
  n,q,_=x.split('\n');assert ''.join(name(Roster[n]['candidate_name_official']).split())==''.join(name(q).split()),(Roster[n]['candidate_name_official'],q);ids.append(Roster[n]['candidacy_id'])
 a=R(f+'/station-evidence.json.gz')
 prior={z['station']:z for z in a['stations']}
 official={};town='';subs={}
 def value(x):
  a=x[j:j+7];st,v,all_,_,_,_,reg=map(num,a);assert st+v==all_<=reg;return dict(zip(K,[reg,all_,st,v])),dict(zip(ids,map(num,x[3:j]),strict=True))
 for i in range(5,s.nrows):
  x=s.row_values(i);t,v,n=x[:3]
  if not any(x):continue
  if t:town=t;subs[t]=value(x);continue
  if not n and v and not any(x[3:]):last['labels'].append(v);last['worksheetRows'].append(i+1);continue
  n=n.zfill(4);assert n not in official and town and n.isdecimal()
  stats,vs=value(x);assert stats['valid_votes']==sum(vs.values());assert list(stats.values())==prior[n]['statistics'] and town==prior[n]['town'],(town,n)
  last={'town':town,'labels':[v],'worksheetRows':[i+1],'statistics':stats,'votes':vs,'legalScopeStatus':prior[n]['status']};official[n]=last
 assert len(official)==len(prior)
 for t,so in subs.items():assert sumRows([x for x in official.values() if x['town']==t],ids)==so
 for r in Roster.values():assert sum(x['votes'][r['candidacy_id']] for x in official.values())==r['votes']
 bucket=defaultdict(list)
 for n,z in official.items():bucket[key(z['town'],z['labels'])].append((n,z))
 archive=defaultdict(list)
 for path in sorted((root/'assets/village-precincts').glob('2026-council-reporting-10004-'+b+'*.json')):
  for u in json.loads(path.read_bytes())['units']:
   if u['contestId']==cid:archive[key(u['townOfficial'],u['originalMembers'])].append((path.name,u['statisticsAfter']))
 categories=Counter();ready=[];hold=[]
 for old in R(f+'/taiwanvotes-original-village-units.json.gz'):
  g=key(old['town'],old['villages']); ob={v['candidateId']:v['votes'] for v in old['votes']}; batch=bucket.get(g)
  if not batch:
   hold.append({'town':g[0],'members':g[1],'reason':'no_exact_original_label','votes':ob});categories['no_exact_original_label']+=1;continue
  stats,votes=sumRows([v for _,v in batch],ids)
  if votes!=ob:
   hold.append({'town':g[0],'members':g[1],'reason':'vote_scope_conflict','originalWorkbookVotes':votes,'researchVotes':ob});categories['vote_scope_conflict']+=1;continue
  olds=archive.get(g,[]); same=sorted({f for f,a in olds if stats==a}); differences=sorted({f for f,a in olds if stats!=a});typ='exact_archive_already_published' if same else 'existing_archive_scope_differs' if differences else 'exact_workbook_without_archived_duplicate'
  categories[typ]+=1
  ready.append({'town':g[0],'members':g[1],'votes':votes,'statistics':stats,'stationRows':{n:z['worksheetRows'] for n,z in batch},'archiveSameRows':same,'archiveDifferences':differences,'allScopesAgree':all('unresolved' not in r['legalScopeStatus'] for _,r in batch)})
 out['result'][cid]={'sameBallotStationRows':len(official),'wholeTownControls':len(subs),'candidateControls':len(ids),'typeCounts':categories,'ready':ready,'held':hold,'counts':{k:sum(1 for r in ready if (bool(r['archiveSameRows']) if k=='linked' else not r['archiveSameRows'] and not r['archiveDifferences'] if k=='new' else r['allScopesAgree'])) for k in ['linked','new','withoutUnresolvedStation']}}
 print(cid,len(official),dict(categories),'held valid',sum(sum(z.get('researchVotes',z.get('votes',{})).values()) for z in hold))
Path('hsinchu-776-777-workbook-screen.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
