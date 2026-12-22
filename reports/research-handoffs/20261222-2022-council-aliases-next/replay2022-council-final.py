import csv,collections as C,hashlib,json,re,sys,zipfile
from pathlib import Path
root,src,out=map(Path,sys.argv[1:4]);out.mkdir(exist_ok=True)
load=lambda p:json.loads((root/p).read_text())
archiveSHA=hashlib.sha256(src.read_bytes()).hexdigest()
assert archiveSHA=='84740535b1f4a9a8fec8ebfe8f7577889837b7639cd7f5e40ef8826c6ab2f69a'
z=zipfile.ZipFile(src); folder='votedata/votedata/voteData/2022-111年地方公職人員選舉/'
data=load('assets/history-2022.json');formal_town={k['contest_id']:k for k in load('assets/history-council-town-2022.json')['contests']}
base=load('assets/map-base.json');counties={x['id']:x['name'] for x in base['counties']};towns={x['id']:x['name'] for x in base['towns']}
st=['registered_voters','ballots_cast','valid_votes','invalid_votes']
formal=C.defaultdict(dict); candidate=C.defaultdict(dict)
for c in data['contests']:
 if c['election_id']!='2022-council':continue
 n=re.search(r'第(\d+)選舉區$',c['district_name_official']); assert n,c
 formal[c['county_id'],c['electorate']][n[1].zfill(2)]=c
for a in data['candidacies']:candidate[a['contest_id']][a['ballot_number']]=a
diff={}
aliases={}
if len(sys.argv)==5:
 ap=Path(sys.argv[4])
 bundle=json.loads(ap.read_text());assert bundle['electionDate']=='2022-11-26' and bundle['ballot']=='regional'
 for e in bundle['officialProof']:
  g=(ap.parent/e['file']).read_bytes();assert hashlib.sha256(g).hexdigest()==e['sha256']
  aliases[e['countyCode'],e['district'],e['number'],e['archiveName']]=e['canonicalName']

def sumrows(keys):
 rv=C.Counter();rs=[0,0,0,0]
 for k in keys:rv.update(V[k]);rs=[a+b for a,b in zip(rs,P[k])]
 return dict(rv),rs
for kind,ballot in (('T1','regional'),('T2','plains'),('T3','mountain')):
 for site in ('city','prv'):
  raw={f:z.read(folder+kind+'/'+site+'/'+f+'.csv') for f in ('elbase','elcand','elprof','elctks')}
  R=lambda f:csv.reader(raw[f].decode('utf-8-sig').splitlines())
  N={tuple(r[:5]):r[5] for r in R('elbase')}; A=C.defaultdict(dict)
  for r in R('elcand'): A[tuple(r[:3])][r[5]]=r
  P={k:[int(r[i]) for i in [9,8,6,7]] for r in R('elprof') if r[5]=='0000' and (k:=tuple(r[:5]))}
  V=C.defaultdict(dict)
  for r in R('elctks'):
   if r[5]!='0000':continue
   k=tuple(r[:5]);assert r[6] not in V[k];V[k][r[6]]=int(r[7])
  for code,county in counties.items():
   idx=(code[:2],code[2:]);local={k for k in P if k[:2]==idx and k[3]!='000' and k[4]!='0000'}
   if not local:continue
   key=(ballot,code);assert key not in diff
   P_d=sorted({k[2] for k in local});official=formal[code,ballot]
   hold=[];issues=[];heads=[];rows=[];counter=0;groups=C.defaultdict(list)
   if set(P_d)!=set(official):hold.append(('district-scope',P_d,sorted(official)))
   for k in sorted(local):
    g=k[:3]; v=V[k]; S=P[k]; n=N.get(k) or N.get(k[:2]+('00',)+k[3:])
    if not n:hold.append(('unlabeled-official-scope',k));continue
    if set(v)!=set(A[g]) or sum(v.values())!=S[2] or S[2]+S[3]!=S[1] or S[1]>S[0]:
     hold.append(('village-control',k,len(v),len(A[g]),sum(v.values()),S));continue
    t=towns.get(code+k[3]);tn=N.get(k[:4]+('0000',)) or N.get(k[:2]+('00',k[3],'0000'))
    if t is None or not tn:hold.append(('missing-town-identity',k,t,tn));continue
    groups[k[:4]].append(k)
    rows.append({'id':':'.join(k),'countyCode':code,'townCode':code+k[3],'town':t,'townOfficial':tn,'nameOfficial':n,'reportingCode':k[4],'district':k[2],'votes':v,'statistics':dict(zip(st,S))})
   for d in P_d:
    fc=official.get(d)
    if not fc:continue
    roster=candidate[fc['contest_id']];keyD=idx+(d,'000','0000')
    ids=set(A[idx+(d,)])
    if ids!=set(roster):hold.append(('candidate-numbers',d,sorted(ids),sorted(roster)));continue
    for n in ids:
     v=A[idx+(d,)][n];a=roster[n]
     if v[6]!=a['candidate_name_official'] and not (ballot=='regional' and aliases.get((code,d,n,v[6]))==a['candidate_name_official']):hold.append(('candidate-identity',d,n,v[6],a['candidate_name_official']))
    m=sumrows([k for k in local if k[2]==d]); ref=({n:r['votes'] for n,r in roster.items()},[fc[k] for k in st])
    if m!=(V[keyD],P.get(keyD)) or m!=ref:hold.append(('district-control',d,m,ref,P.get(keyD)))
    heads.append([d,fc['contest_id'],len(ids),[u['candidacy_id'] for u in roster.values()]])
    counter+=len(ids)+4
    for tk,units in groups.items():
     if tk[2]!=d:continue
     computed=sumrows(units);k=tuple(tk)+('0000',);t=towns[code+tk[3]]
     if computed!=(V[k],P.get(k)):hold.append(('town-and-district-control',tk,computed,P.get(k)))
     # 2022 Kinmen district 1 township code 09020060: published display spelling 烏丘 normalization differs.
     # Match only the fixed code, contest and identical official glyph; all 16 values still require numerical parity.
     independent_rows=formal_town.get(fc['contest_id'],{}).get('rows',[])
     if ballot=='regional' and code=='09020' and tk[2:] == ('01','060'):
      assert t=='乌坵乡' and {x['townOfficial'] for x in rows if x['townCode']=='09020060'}=={'烏坵鄉'}
      matches=[u for u in independent_rows if u.get('town_official')=='烏坵鄉']
      assert len(matches)==16 and {u['town'] for u in matches}=={'乌丘乡'}
     else:
      matches=[u for u in independent_rows if u['town']==t]
     sf={u['ballot_number']:u['votes'] for u in matches}
     if not sf:issues.append(('town-no-independent-formal-vote-rows',tk,t))
     elif sf!=computed[0]:hold.append(('formal-town-votes',tk,t,computed[0],sf))
     else:counter+=len(sf)
     if t not in fc['scope_names']:hold.append(('formal-town-scope',tk,t,fc['scope_names']))
   y={'county':county,'ballot':ballot,'sourceFolder':kind+'/'+site,'units':len(rows),'votes':sum(len(u['votes']) for u in rows),'statistics':4*len(rows),'controls':counter,'districts':heads,'hold':hold,'otherLimits':issues,'sourceHashes':{folder+kind+'/'+site+'/'+k+'.csv':hashlib.sha256(v).hexdigest() for k,v in raw.items()}}
   diff[key]=y
   if not hold: (out/f'{ballot}-{code}.json').write_text(json.dumps(rows,ensure_ascii=False,separators=(',',':'))+'\n')
(out/'summary.json').write_text(json.dumps({b:{code:v for (ballot,code),v in diff.items() if ballot==b} for b in ('regional','plains','mountain')},ensure_ascii=False,separators=(',',':'))+'\n')
for b in ['regional','plains','mountain']:
 q=[(c,v) for (b0,c),v in diff.items() if b0==b]
 print(b,'clean',[(c,v['units'],v['votes']) for c,v in q if not v['hold']],'held',[(c,len(v['hold']),v['hold'][0][0]) for c,v in q if v['hold']])
