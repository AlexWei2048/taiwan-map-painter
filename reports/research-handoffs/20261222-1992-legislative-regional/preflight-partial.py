import csv,json,re,html,collections as C,glob
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda x:cc.convert(x).replace('臺','台').strip()
R=Path('/tmp/islnext/main');H=json.load(open(R/'assets/history-legislative-1992.json'));D=json.load(open(R/'assets/history-legislative-1992-local.json'))['ballots']['regional']['districts'];Q=json.load(open(R/'assets/history-legislative-turnout-1992.json'))['ballots']['regional']
cs=C.defaultdict(dict);dist={}
for c in H['contests']:
 if c['electorate']=='regional':dist[(c['county_name'],c['district_name'])]=c
for a in H['candidacies']:
 if ':regional:' in a['contest_id']:cs[a['contest_id']][str(int(a['ballot_number']))]=a
def district(c,d):
 c=norm(c);d=norm(d);h=re.search(r'第0*(\d+)选区',d);n=int(h.group(1))if h else 1
 return (c,c+'第'+['','一','二','三','四','五'][n]+'选区')if (c,c+'第'+['','一','二','三','四','五'][n]+'选区') in dist else(c,c)
def rows(s):
 for r in re.split(r'<tr\b[^>]*>',s,flags=re.I)[1:]:
  cells=re.split(r'<td\b[^>]*>',r,flags=re.I)[1:]
  yield [html.unescape(re.sub(r'<[^>]+>','',re.split(r'</td>|</table>',x,1,flags=re.I)[0])).strip()for x in cells]
votes=C.defaultdict(lambda:C.defaultdict(dict));issues=C.defaultdict(list);names={};variants=set()
for f in glob.glob('區域立委_1992_*.csv'):
 for x in csv.DictReader(open(f,encoding='utf-8-sig')):
  if not x['村里']:continue
  k=district(x['縣市'],x['選區']);c=dist.get(k)
  if not c:continue
  t=norm(x['鄉鎮市區']);n=x['村里'];no=str(int(x['號次']));a=cs[c['contest_id']].get(no);key=(*k,t)
  if not a or norm(x['候選人'])!=norm(a['candidate_name']):issues[key].append(('name',no,x['候選人'],a['candidate_name']if a else None))
  if no in votes[key][n]:issues[key].append(('duplicate',n,no))
  votes[key][n][no]=int(x['得票數']);names[key]=x['鄉鎮市區']
stats=C.defaultdict(dict);statSource=C.defaultdict(set);badSource=[];derived=set()
for f in sorted(glob.glob('village-profile-*-*.html')):
 i,j=map(int,Path(f).stem.split('-')[-2:]);q=D[i];k=(q['county'],q['district']);p=Path(f).read_bytes().decode('utf8','replace')
 if '81&#24180;12&#26376;19&#26085;' not in p:badSource.append((f,'date'));continue
 for r in rows(p):
  if len(r)!=6 or not r[3].strip().isdigit():continue
  label=r[0];nl=norm(label);prefix=q['district']
  if not nl.startswith(prefix):badSource.append((f,'district',label,prefix));continue
  rest=nl[len(prefix):];tm=[x[0]for x in q['towns']if rest.startswith(x[0])]
  if len(tm)!=1:badSource.append((f,'town',label,tm));continue
  t=tm[0];key=(*k,t)
  # extract name by original prefix length; CJK conversion keeps character count
  name=label[len(prefix)+len(t):]
  z=r[1:5]
  if z[-1]=='--' and all(x.isdigit()for x in z[:3]) and z[1]==z[2]:z[-1]='0';derived.add((key,name))
  z=[int(x)if x.isdigit()else None for x in z]
  if name in stats[key]:issues[key].append(('duplicate_stat',name))
  stats[key][name]=z;statSource[key].add(f)
good=[];bad=[]
for q in D:
 k=(q['county'],q['district']);c=dist.get(k)
 if not c:continue
 roster=cs[c['contest_id']]
 for town,parentVotes,parentStats in q['towns']:
  key=(*k,town);v=votes[key];s=stats[key];reason=issues[key][:]
  if not v or not s:reason.append(('source_missing',len(v),len(s)))
  if set(v)!=set(s):reason.append(('village_names',len(v),len(s),list(set(v)-set(s))[:4],list(set(s)-set(v))[:4]))
  out=[]
  if not reason:
   for n,z in s.items():
    w=v[n];missing=set(roster)-set(w)
    if missing and all(parentVotes[int(x)-1]==0 for x in missing)and all(x is not None for x in z)and sum(w.values())==z[2]:
     for no in missing:w[no]=0
    if set(w)!=set(roster)or z[2] is None or sum(w.values())!=z[2]or (z[1] is not None and z[3] is not None and z[1]!=z[2]+z[3]) or (z[1] is not None and z[0] is not None and z[1]>z[0]):reason.append(('unit_conflict',n,z,set(roster)-set(w)));break
    out.append(dict(name=n,stats=z,votes=w,derivedInvalidZero=(key,n)in derived,derivedVoteZeros=sorted(missing)))
  if not reason:
   actual=[sum(x['stats'][i]for x in out) if all(x['stats'][i] is not None for x in out)else None for i in range(4)];vv=[sum(x['votes'][str(i+1)]for x in out)for i in range(len(parentVotes))]
   if vv!=parentVotes or any(b is not None and a is not None and b!=a for a,b in zip(actual,parentStats)):reason.append(('parent_diff',actual,parentStats,vv,parentVotes))
  if not reason and not any(y is None for x in out for y in x['stats']):continue
  if reason:bad.append(dict(county=k[0],district=k[1],town=town,reasons=reason[:4],n=len(v)));continue
  good.append(dict(county=k[0],district=k[1],town=town,townOfficial=names[key],contestId=c['contest_id'],sources=sorted(statSource[key]),units=out))
counts=dict(towns=len(good),groups=sum(len(x['units'])for x in good),votes=sum(len(y['votes'])for x in good for y in x['units']),statistics=sum(v is not None for t in good for u in t['units'] for v in u['stats']))
print(counts,'held',len(bad),C.Counter(x['reasons'][0][0]for x in bad),'bad pages',len(badSource),flush=True)
json.dump({'good':good,'bad':bad,'badSources':badSource,'counts':counts},open('partial-preflight.json','w'),ensure_ascii=False,default=list)
