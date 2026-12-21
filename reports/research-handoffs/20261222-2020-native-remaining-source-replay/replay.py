import collections as C,csv,hashlib,io,json,sys,zipfile
from pathlib import Path
root,zfile,out=map(Path,sys.argv[1:4])
sha=lambda x:hashlib.sha256(x).hexdigest()
D=lambda p:json.loads((root/p).read_text())
def save(p,v):p.write_text(json.dumps(v,ensure_ascii=False,separators=(',',':'))+'\n')
h=sha(zfile.read_bytes());assert h=='84740535b1f4a9a8fec8ebfe8f7577889837b7639cd7f5e40ef8826c6ab2f69a'
archive=zipfile.ZipFile(zfile)
parent=D('assets/history-legislative-2020.json')
profiles=D('assets/history-legislative-turnout-2020.json')['ballots']
m=D('assets/village-elections/manifest.json')
counties={r['id']:r['name'] for r in D('assets/map-base.json')['counties']}
towns={r['id']:r['name'] for r in D('assets/map-base.json')['towns']}
cols=['registered_voters','ballots_cast','valid_votes','invalid_votes']
result={}
for ballot,label in [('plains','平地立委'),('mountain','山地立委')]:
 member=lambda key:f'votedata/votedata/voteData/2020總統立委/{label}/{key}.csv'
 buf={k:archive.read(member(k)) for k in ('elbase','elcand','elctks','elprof')}
 R=lambda k:list(csv.reader(io.StringIO(buf[k].decode('utf-8-sig'))))
 manifest=next(d for d in m['datasets'] if d['id']==f'2020-legislative-{ballot}')
 present={d['name'] for d in manifest['counties']}; assert len(present)==5
 meta={'url':'https://data.cec.gov.tw/%E9%81%B8%E8%88%89%E8%B3%87%E6%96%99%E5%BA%AB/votedata.zip','sha256':h,'access':'record','delivery':'official_structured_village_as_published','members':[{'path':member(k),'sha256':sha(v)} for k,v in buf.items()]}
 tmpl=D(f'assets/village-elections/2020-legislative-{ballot}/10002.json')
 cands=tmpl['candidates']; ids={c['number']:c['id'] for c in cands}
 assert {c['number']:c['nameOfficial'] for c in cands}=={r[5]:r[6] for r in R('elcand')}
 names={tuple(r[:5]):r[5] for r in R('elbase')};V=C.defaultdict(dict)
 for r in R('elctks'):
  k=tuple(r[:6]); assert r[6] not in V[k]; V[k][r[6]]=int(r[7])
 S={tuple(r[:6]):[int(r[i]) for i in (9,8,6,7)] for r in R('elprof')};assert set(S)==set(V)
 ordered=sorted(ids,key=int)
 def v(k):
  row=[V[k][n] for n in ordered]+S[k]
  assert set(V[k])==set(ids) and sum(row[:-4])==row[-2] and row[-2]+row[-1]==row[-3]<=row[-4],k
  return row
 aggr=lambda rows:[sum(a) for a in zip(*rows)]
 proof={}
 for code,county in sorted(counties.items()):
  if county in present:continue
  pref=(code[:2],code[2:],'01'); keys=[k for k in S if k[:3]==pref]
  officialName=names[pref[:2]+('00','000','0000')]
  reg=D(f'assets/village-elections/2020-legislative-regional/{code}.json')
  alias={(u['townCode'],u['originalReportingCode'],u['nameOfficial']):u['name'] for u in reg['units'] if u['unitType']=='village'}
  staging=[];block=[];checks=0
  stationIdx=C.defaultdict(list)
  for k in keys:
   if k[-1]!='0000':stationIdx[k[:5]].append(k)
  for k in sorted(keys):
   if k[-1]!='0000' or k[-2]=='0000' or k[-3]=='000':continue
   try:
    orig=names[pref[:2]+('00',)+k[3:5]]; tid=code+k[3]; row=v(k)
    related=stationIdx[k[:5]]
    assert (related and aggr([v(x) for x in related])==row),('unreconciled_children',k)
    group=any(t in orig for t in ('、','各里','各村','平地、山地'))
    kind='combined' if k[-2].startswith('A') else 'unresolved' if group else 'village'
    assert kind!='combined' or group,('group_label',k,orig)
    unit=dict(id=':'.join(k[:5]),county=county,countyOfficial=officialName,countyCode=code,town=towns[tid],townOfficial=names[pref[:2]+('00',k[3],'0000')],townCode=tid,name=alias.get((tid,k[4],orig),orig),nameOfficial=orig,sourceCode=tid+k[4] if kind=='village' else None,originalReportingCode=k[4],districtCode='01',unitType=kind,statistics=dict(zip(cols,row[-4:])),votes=[[ids[n],row[i]] for i,n in enumerate(ordered)],sourceGrain='official_aggregate_village_record',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified')
    staging.append((k,unit,row))
   except (KeyError,AssertionError) as e:block.append(str(e))
  if not block:
   try:
    for k in sorted(k for k in keys if k[-2:]==('0000','0000')):
     town=towns[code+k[3]] if k[3]!='000' else None; row=v(k)
     loc=profiles[ballot]['town'][county][town] if town else profiles[ballot]['county'][county]
     children=[q for i,u,q in staging if town is None or q is not None and i[3]==k[3]]
     if not children:
      assert not any(row),('parent_missing_children',k)
     else:
      assert aggr(children)==row,('same_source_vote_or_stats_not_equal',k)
     assert loc==row[-4:],('formal_stats_difference',k,loc,row[-4:])
     fr={x['number']:x['votes'] for x in parent['rows'] if x['electorate']==ballot and x['county']==county and x['level']==('town' if town else 'county') and (town is None or x['town']==town)}
     assert [fr[n] for n in ordered]==row[:-4],('formal_vote_difference',k)
     checks+=len(row)
   except (KeyError,AssertionError) as e:block.append(str(e))
  proof[code]=dict(county=county,units=len(staging),votes=len(staging)*len(ids),statistics=len(staging)*4,checks=checks,byType=C.Counter(u['unitType'] for _,u,_ in staging),block=block,villagesWithZeroRegistered=sum(u['statistics']['registered_voters']==0 for _,u,_ in staging))
  if not block:save(out/f'{ballot}-{code}.json',{**{k:tmpl[k] for k in ['schemaVersion','year','nature','electionDate','office','ballot','mapRenderable','candidates']},'countyCode':code,'county':county,'units':[u for _,u,_ in staging],'provenance':[meta],'verification':{'cec':{'status':'record','delivery':'electronic_original_archive'},'nccu':{'status':'not_verified_at_village'},'taiwanvotes':{'status':'not_verified_at_village'},'decision':'按原票种和原始统计单元保存；与同场全部候选人票数和正式乡镇、县市四项统计对账，不拆合报。'}})
  print(ballot,code,len(staging),checks,proof[code]['byType'],len(block),block[:1],flush=True)
 result[ballot]={'source':meta,'counties':proof}
save(out/'proof.json',result)
