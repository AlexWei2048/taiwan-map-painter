import collections as C,csv,hashlib,json,re,sys
from pathlib import Path
root,src,proofdir,out=map(Path,sys.argv[1:5]);load=lambda p:json.loads((root/p).read_text())
counties={x['id']:x['name'] for x in load('assets/map-base.json')['counties']}
towns={x['id']:x['name'] for x in load('assets/map-base.json')['towns']}
p=load('assets/history-legislative-2016.json');raw=load('assets/history-legislative-turnout-2016.json')['ballots']
scores={(b,c):r for b,c,r in json.load((proofdir/'tv-proof.json').open())}
published=json.load((src/'review.json').open())
srcrows={(b,f):(u,g,h,len_) for b,f,u,g,h,len_ in json.load((src/'source.json').open())}
stats=('registered_voters','ballots_cast','valid_votes','invalid_votes')
review=[]
for b in ('plains','mountain'):
 meta=[]
 def rows(f):
  u,g,h,s=srcrows[b,f];text=(src/b/(f+'.csv')).read_bytes()
  assert len(text)==s and hashlib.sha256(text).hexdigest()==h
  meta.append(dict(url=u,sha256=h,access='record',delivery='official_electronic_source_mirror_hash_pinned',archiveMember=f+'.csv'))
  return csv.reader(text.decode('utf-8-sig').splitlines())
 names={tuple(r[:5]):r[5] for r in rows('elbase')}
 CEC={r[5]:r[6] for r in rows('elcand')}
 pri={r['ballot_number']:r for r in p['candidacies'] if r['contest_id'].startswith(f'legislative:2016:{b}:')}
 assert set(pri)==set(CEC)
 local=load(f'assets/village-elections/2016-legislative-{b}/09007.json')
 cands={u['number']:u for u in local['candidates']}
 assert {k:v['nameOfficial'] for k,v in cands.items()}==CEC and {k:v['id'] for k,v in cands.items()}=={k:v['candidacy_id'] for k,v in pri.items()}
 votes=C.defaultdict(dict); profiles={}
 want={'63000','10014'}
 for r in rows('elctks'):
  if r[0]+r[1] in want and r[5]=='0' and r[3]!='000' and r[4]!='0000':
   key=tuple(r[:5]);assert r[6] not in votes[key];votes[key][r[6]]=int(r[7])
 for r in rows('elprof'):
  if r[0]+r[1] in want and r[5]=='0' and r[3]!='000' and r[4]!='0000':profiles[tuple(r[:5])]=[int(r[i]) for i in (9,8,6,7)]
 assert votes.keys()==profiles.keys()
 for code in sorted(want):
  def key(k):return k[0]+k[1]==code
  ks=sorted(filter(key,profiles));city=counties[code]; label=names[ks[0][:2]+('00','000','0000')]
  tv=scores[b,label];assert not published[b][code]['blocking']
  party=load(f'assets/village-elections/2016-legislative-party/{code}.json')
  byexact={(u['townCode'],u['originalReportingCode'],u['nameOfficial']):u for u in party['units']}
  nomaps=[];matches={};us=[]
  for k in ks:
   nk=k[:2]+('00',)+k[3:]
   assert nk in names
   value=profiles[k];v=votes[k];assert set(v)==set(cands) and sum(v.values())==value[2] and value[2]+value[3]==value[1]<=value[0]
   tc=code+k[3];orig=names[nk];a=byexact.get((tc,k[4],orig)); uid=':'.join(k)
   if a:
    ref=party['historicalReferenceScope']['unitCodes'].get(a['id'])
    if a['unitType']=='village' and ref:matches[uid]=ref
   else:nomaps.append([uid,orig])
   us.append(dict(id=uid,county=city,countyOfficial=label,countyCode=code,town=towns[tc],townOfficial=names[nk[:4]+('0000',)],townCode=tc,name=a['name'] if a else orig,nameOfficial=orig,sourceCode=a['sourceCode'] if a else None,originalReportingCode=k[4],districtCode=k[2],unitType=a['unitType'] if a else 'unresolved',memberSourceCodes=a.get('memberSourceCodes',[a['sourceCode']] if a['unitType']=='village' and a['sourceCode'] else []) if a else [],statistics=dict(zip(stats,value)),votes=[[cands[n]['id'],v[n]] for n in sorted(v,key=int)],verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified'))
  assert len(set(matches.values()))==len(matches)
  result=dict(schemaVersion=1,year=2016,nature='regular',electionDate='2016-01-16',office='legislative',ballot=b,countyCode=code,county=city,mapRenderable=False,candidates=list(cands.values()),units=us,provenance=list(meta),verification={'source':'official_structured_village_as_published','parentControls':'repository official town/county','taiwanvotes':tv,'nccu':'independent_village_original_unavailable_in_this_run'},historicalReferenceScope=dict(version='atlas-10412-local-2016',date='2015-10-01',unitCodes=matches))
  (out/(b+'-'+code+'.json')).write_text(json.dumps(result,ensure_ascii=False,separators=(',',':'))+'\n')
  review.append([b,code,len(us),sum(len(u['votes']) for u in us),len(matches),nomaps])
print(review)
