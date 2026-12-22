# Only accept county/ballots where all overlapping old/current cells agree and old-only original vectors report explicit zeros.
import csv,json,hashlib,collections as C,sys
from pathlib import Path
root,src,older,out=map(Path,sys.argv[1:]);out.mkdir(exist_ok=True)
read=lambda p:json.loads(Path(p).read_text())
base=read(root/'assets/map-base.json');counties={q['id']:q['name'] for q in base['counties']};towns={q['id']:q['name'] for q in base['towns']}
source=read(root/'reports/research-handoffs/20261222-2016-regional-remaining/source-manifest.json')
pins={k:{(b,f):(url,sha,n) for b,f,url,git,sha,n in source[k]} for k in ('regularRegional','stillUnresolvedNativeOld','stillUnresolvedNativeModern')}
def tab(s,b,f):
 p=s/b/(f+'.csv');v=p.read_bytes();k='regularRegional' if b=='regional' else 'stillUnresolvedNativeOld' if s==older and f in ('elbase','elctks') else 'stillUnresolvedNativeModern'
 u,h,n=pins[k][b,f]
 assert hashlib.sha256(v).hexdigest()==h and len(v)==n,(p,h)
 return list(csv.reader(v.decode('utf-8-sig').splitlines())),dict(url=u,sha256=h,archiveMember=f+'.csv',delivery='official_electronic_source_mirror_hash_pinned',access='record')
def keys(rows):
 d={tuple(r[:5]):r[5] for r in rows};q=C.defaultdict(set)
 for (a,b,j,t,v),n in d.items():
  if t!='000' and v!='0000':
   lab=(d[a,b,'00','000','0000'],d.get((a,b,j,t,'0000')) or d[a,b,'00',t,'0000'],n)
   q[lab].add((a,b,t,v))
 return d,q
def vt(rows):
 x=C.defaultdict(dict)
 for r in rows:
  if r[5]=='0' and r[3]!='000' and r[4]!='0000':
   k=tuple(r[:2]+r[3:5]);assert r[6] not in x[k];x[k][r[6]]=int(r[7])
 return x
def stat(rows):return {tuple(r[:2]+r[3:5]):[int(r[i]) for i in [9,8,6,7]] for r in rows if r[5]=='0' and r[3]!='000' and r[4]!='0000'}
formal=read(root/'assets/history-legislative-2016.json');parent=read(root/'assets/history-legislative-turnout-2016.json')['ballots']
_,modern=keys(tab(src,'regional','elbase')[0])
targets={'plains':{'10002','10005','10013'},'mountain':{'10002','10005','10013','10017'}}
summary=[]
for ballot,code_set in targets.items():
 _,old=keys(tab(older,ballot,'elbase')[0])
 newest_labels,_=keys(tab(src,ballot,'elbase')[0])
 srcmeta=[tab(older,ballot,f)[1] for f in ['elctks','elbase']]+[tab(src,ballot,f)[1] for f in ['elprof','elcand']]
 oldVotes=vt(tab(older,ballot,'elctks')[0]);votes=vt(tab(src,ballot,'elctks')[0]);ps=stat(tab(src,ballot,'elprof')[0])
 cross={}
 labels={}
 for lab,ks in old.items():
  nk=modern.get(lab,set())
  assert len(nk)==len(ks)==1
  ko=next(iter(ks));kn=next(iter(nk));assert kn not in cross
  cross[kn]=ko;labels[kn]=lab
 cands=read(root/f'assets/village-elections/2016-legislative-{ballot}/09007.json')['candidates']
 cm={c['number']:c for c in cands}
 assert {r[5]:r[6] for r in tab(src,ballot,'elcand')[0]}=={r[5]:r[6] for r in tab(older,ballot,'elcand')[0]}=={n:c['nameOfficial'] for n,c in cm.items()}
 for code in sorted(code_set):
  city=counties[code];k0=lambda k:k[0]+k[1]==code
  ks=[k for k in sorted(ps) if k0(k)];assert set(ks)=={k for k in cross if k0(k)}
  fparty=read(root/f'assets/village-elections/2016-legislative-regional/{code}.json')
  official={(a['townCode'],a['id'].split(':')[-1],a['nameOfficial']):a for a in fparty['units']}
  lines=[];matched={};uncolored=[];explicit=0
  for k in ks:
   s=ps[k]; j=cross[k];v=oldVotes[j]
   assert set(v)==set(cm) and sum(v.values())==s[2] and s[2]+s[3]==s[1]<=s[0]
   alias=None
   if k in votes:assert v==votes[k]
   elif k==('10','005','070','A011'):
    alias=k[:3]+('A005',)
    assert labels[k][2]=='坪林里、西坪里' and newest_labels[k[:2]+('00',)+alias[2:]]=='西坪里、坪林里'
    assert v==votes[alias] and not any(v.values()) and s[2]==0
   else:
    assert s[2]==0 and not any(v.values())
    explicit+=1
   src_county,src_town,name=labels[k];town=code+k[2]
   u=official.get((town,k[3],name));id=':'.join(k[:2]+('01',)+k[2:])
   if u and u['unitType']=='village' and (f:=fparty['historicalReferenceScope']['unitCodes'].get(u['id'])):matched[id]=f
   else:uncolored.append([id,name])
   lines.append(dict(id=id,county=city,countyOfficial=src_county,countyCode=code,town=towns[town],townOfficial=src_town,townCode=town,name=u['name'] if u else name,nameOfficial=name,sourceCode=u['sourceCode'] if u else None,originalReportingCode=k[3],districtCode='01',unitType=u['unitType'] if u else 'unresolved',memberSourceCodes=u.get('memberSourceCodes',[]) if u else [],statistics=dict(zip(('registered_voters','ballots_cast','valid_votes','invalid_votes'),s)),votes=[[cm[n]['id'],v[n]] for n in sorted(v,key=int)],verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified',
   returnObservation='same_value_two_cec_releases' if k in votes else 'same_value_combined_member_order_alias' if alias else 'explicit_zero_old_cec_original'))
   if alias:lines[-1]['officialVoteReportingAlias']={'code':'A005','name':'西坪里、坪林里','sameMembers':['坪林里','西坪里'],'notSplit':True}
  assert len(set(matched.values()))==len(matched)
  ct=C.Counter();cv={}
  for t,rr in C.defaultdict(list,{x:[u for u in lines if u['town']==x] for x in {u['town'] for u in lines}}).items():
   stats=[sum(u['statistics'][k] for u in rr) for k in rr[0]['statistics']]
   assert stats==parent[ballot]['town'][city][t]
   p0={a['number']:a['votes'] for a in formal['rows'] if a['level']=='town' and a['town']==t and a['county']==city and a['electorate']==ballot}
   v0={n:sum(dict(u['votes'])[c['id']] for u in rr) for n,c in cm.items()}
   assert p0==v0;(ct.update(v0));cv[t]=stats
  assert set(cv)==set(parent[ballot]['town'][city])
  assert dict(ct)=={a['number']:a['votes'] for a in formal['rows'] if a['level']=='county' and a['county']==city and a['electorate']==ballot}
  assert [sum(v[i] for v in cv.values()) for i in range(4)]==parent[ballot]['county'][city]
  result=dict(schemaVersion=1,year=2016,nature='regular',electionDate='2016-01-16',office='legislative',ballot=ballot,countyCode=code,county=city,mapRenderable=False,candidates=cands,units=lines,provenance=srcmeta,
    verification={'source':'two_versions_same_official_archive','parentChecks':(len(cv)+1)*(len(cm)+4),'sourceComparison':{'sharedRowsIdentical':len(lines)-explicit,'explicitOldZeroReturnedInNewStatistics':explicit,'newPositiveOnly':0,'sameKeyDifferences':0},'nccu':'independent_village_original_unavailable_in_this_run'},historicalReferenceScope=dict(version='atlas-10412-local-2016',date='2015-10-01',unitCodes=matched))
  (out/f'{ballot}-{code}.json').write_text(json.dumps(result,ensure_ascii=False,separators=(',',':'))+'\n')
  summary.append(dict(code=code,ballot=ballot,units=len(lines),votes=len(lines)*len(cm),stats=len(lines)*4,controls=result['verification']['parentChecks'],maps=len(matched),explicitOldOnlyZeros=explicit,uncolored=uncolored))
(out/'scope.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(summary,ensure_ascii=False))
