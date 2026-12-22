from pathlib import Path
from opencc import OpenCC
import json,csv,collections as C,hashlib,re,glob
cc=OpenCC('t2s');norm=lambda x:cc.convert(x).replace('臺','台').strip()
src=Path(__file__).parent;root=Path('/tmp/isl1271/main');out=src/'candidate';out.mkdir(exist_ok=True)
def rd(p):return json.loads(Path(p).read_text())
def write(p,x):p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
def rows(t,f):return ([v.strip().lstrip("'") for v in r] for r in csv.reader(open(src/(t+'-'+f+'.csv'),encoding='utf-8-sig')))
geo=rd(src/'geometry-proof-2012.json')
# direct CEC county ID from official D records (not modern map guess)
def direct(t,kind,lv):
 x=[]
 for f in src.glob(f'{t}-*-{kind}-{lv}.json'):
  for rr in rd(f).values():x+=rr
 return x
names={tuple(r[:5]):r[5] for r in rows('president','elbase')}
cities={k[:2]:n for k,n in names.items() if k[2:]==('00','000','0000') and k[:2]!=('00','000')}
directD=direct('president','profiles','D')
cityCodes=C.defaultdict(set);towns={}
for r in directD:
 k=tuple(r[x] for x in ['prv_code','city_code','dept_code']);code=r['ris_prv_code']+r['ris_city_code'];cityCodes[k[:2]].add(code);towns[k]=(code+r['ris_dept_code'],r['area_name'])
assert all(len(x)==1 for x in cityCodes.values())
cityCodes={k:next(iter(v)) for k,v in cityCodes.items()}
# geometry file itself includes official shown county/town context; only accepted raw exact mapping, no invented geometry
for c,q in geo['counties'].items():
 p=src/(c+'-2012-reference.json');features=rd(p)
 for f in features:
  a=f['sourceReportingKey'].split(':');city=cities[tuple(a[:2])];tc,town=towns[tuple(a[:2]+[a[3]])]
  assert tc==f['townId'];f.update(county=norm(city),town=norm(town),name=norm(f['nameOfficial']))
 fn=out/f'assets/village-history/2011-01-01/{c}-2012-reference.json';write(fn,features);q['file']=str(fn.relative_to(out));q['renderSHA256']=hashlib.sha256(fn.read_bytes()).hexdigest()
meta=rd(src/'candidate-preflight.json');pin=rd(src/'mirror-pins.json');tv=rd(src/'tv-pins.json');cec=rd(src/'cec-direct-pins.json');nccu=rd(src/'nccu-pins.json')
g_source=rd(src/'adjudication-preflight.json')
pre=rd(root/'assets/history-president-2012.json');leg=rd(root/'assets/history-legislative-2012.json');datasets=[];summary={};scope={}
for t in ('president','regional','party','plains','mountain'):
 office='president' if t=='president' else 'legislative';ballot='regional' if t=='president' else t;ds=office+'-'+ballot
 form=pre if t=='president' else leg;byid={x['candidacy_id']:x for x in form['candidacies']};con={x['contest_id']:x for x in form['contests']}
 roster={}
 for key,cid,info in meta[t]['good']:
  a=byid[cid];c=con[a['contest_id']];k=(norm(c['county_name']),'',key[2]) if t=='president' else tuple(key)
  roster[k]=(cid,a,info)
 # direct CEC profile label authoritative (preserve electronic printed original aliases)
 prof=direct(t,'profiles','L');ticket=direct(t,'tickets','L');V=C.defaultdict(dict)
 for r in ticket:
  if t=='president' and r.get('is_vice')=='Y':continue
  k=tuple(r[x] for x in ['prv_code','city_code','area_code','dept_code','li_code']);n=str(r['cand_no']);assert n not in V[k];V[k][n]=r
 data=C.defaultdict(list);cand=C.defaultdict(dict);mapcodes=C.defaultdict(dict)
 for r in prof:
  k=tuple(r[x] for x in ['prv_code','city_code','area_code','dept_code','li_code']);orig=':'.join(k);gkey=':'.join(k[:2]+('00',)+k[3:]);countyO=cities[k[:2]];county=norm(countyO);code=cityCodes[k[:2]];tc,townO=towns[k[:2]+(k[3],)];town=norm(townO)
  original=r['area_name'];kind='combined' if '、' in original else 'village'
  if t=='regional' and gkey in ('06:011:00:001:0012','06:011:00:001:0013'):kind='unresolved'
  m=geo['mapped'].get(gkey);id=orig;votes=[]
  stats={'registered_voters':r['votable_population'],'ballots_cast':r['vote_ticket'],'valid_votes':r['valid_ticket'],'invalid_votes':r['invalid_ticket']}
  for n,z in sorted(V[k].items(), key=lambda x:int(x[0])):
   rk=(county,k[2],n) if t=='regional' else (county,'',n) if t=='president' else ('','',n)
   cid,a,info=roster[rk];cid2=('00:000:01:'+n) if t in ('president','party') else cid
   c=dict(id=cid2,number=n,name=a['candidate_name'],nameOfficial=z.get('cand_name',z['party_name']),party=a['party_name'],candidacyRef=cid,officialElected=None if ballot=='party' else a['elected_official'],listBallot=ballot=='party')
   if t=='regional':c['districtCode']=k[2];c['contestId']=a['contest_id']
   if t!='party':c.update(gender={'1':'男','2':'女'}.get(z.get('cand_sex')),incumbent={'Y':True,'N':False}.get(z.get('is_current')))
   if t=='president':
    # preserve running mate, identical vote number not double counted
    c['candidacyRef']=None
   elif t=='party':c['candidacyRef']=cid
   if cid2 in cand[code]:
    assert cand[code][cid2]==c,(t,code,cid2)
   else:cand[code][cid2]=c
   votes.append([cid2,z['ticket_num']])
  assert sum(v for _,v in votes)==stats['valid_votes'] and stats['valid_votes']+stats['invalid_votes']==stats['ballots_cast'] and stats['ballots_cast']<=stats['registered_voters']
  u=dict(id=id,county=county,countyOfficial=countyO,countyCode=code,town=town,townOfficial=townO,townCode=tc,name=norm(original),nameOfficial=original,sourceCode=None,originalReportingCode=k[4],originalReportingKey=orig,referenceReportingKey=gkey,districtCode=k[2],unitType=kind,memberSourceCodes=[],statistics=stats,votes=votes,sourceGrain='official_aggregate_village_record',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified')
  if t=='regional':u['contestId']=next(cand[code][i]['contestId'] for i,_ in votes)
  if kind=='unresolved':u['scopeNote']='同日全国票别原表明确合报；区域原表仅列简写，保持原票表、原范围待证。'
  if m and kind=='village':
   assert m[0]==code and m[2]==tc and m[3]==original,(t,k,m,tc,original)
   mapcodes[code][id]=m[1]
  data[code].append(u)
 d=dict(id=f'2012-{ds}',year=2012,office=office,ballot=ballot,counties=[],boundaryVersion=None,verification='source_and_parent_reconciled',independentVerification='pending',expectedVillageCount=None,comparability='unverified',unitCount=0,candidateVoteCells=0,coverage={'status':'partial','expectedCounties':22,'includedCounties':22,'scope':'当届官方原始统计单位；合报保留；历史参考非选举日法定边界。'})
 for co,units in sorted(data.items()):
  cnt=units[0]['county'];countyO=units[0]['countyOfficial'];sub=''.join(next(k for k,v in cityCodes.items() if v==co))
  p=[dict(url=x[4],sha256=x[5],access='record',delivery='official_direct_village_and_town_scope') for x in cec if x[0]==t and x[1]==sub]
  p += [dict(url=x[2],sha256=x[3],access='record',delivery='TaiwanVotes_same_source_crosscheck') for x in tv if x[0]==t and x[1]==countyO]
  p += [dict(url=x[2],sha256=x[3],access='record',delivery='official_electronic_source_mirror_hash_pinned') for x in pin if x[0]==t]
  p += [dict(url=x[1],sha256=x[2],access='record',delivery='NCCU_county_totals_corroboration_with_recorded_discrepancies') for x in nccu if x[0]==('A2012005' if t=='president' else 'B2012005')]
  if t=='party' and co=='66000':p.append(dict(url=g_source['recount']['url'],sha256=g_source['recount']['sha256'],access='record',delivery='official_recount_adjudication'))
  if t=='regional' and co=='10003':p.append(dict(url=g_source['nomination']['url'],sha256=g_source['nomination']['sha256'],access='record',delivery='official_candidate_register'))
  # source TV county name exceptions are not silently accepted; raw source replay is in proof.
  assert len(p)>=9
  fn=f'assets/village-elections/2012-{ds}/{co}.json';m=mapcodes[co];cs=list(cand[co].values())
  s=dict(schemaVersion=1,year=2012,nature='regular',electionDate='2012-01-14',office=office,ballot=ballot,countyCode=co,county=cnt,mapRenderable=False,boundaryVersion=None,historicalReferenceScope=dict(version='atlas-segis-201101-2012-national-corroborated',date='2011-01-01',unitCodes=m),candidates=cs,units=units,provenance=p,verification={'cec':{'status':'record','directArchiveVoteCellsExact':sum(len(u['votes']) for u in units),'directArchiveStatisticsRowsExact':len(units)},'taiwanvotes':{'status':'record','sameSourceFamilyAsCEC':True},'nccu':{'status':'county_totals_corroborated_with_documented_conflicts'},'decision':'直接中选会原始村里统计及固定电子档、TV逐格对账；政大县级印表冲突保留原值并以官方验票及登记原件裁定；2011-01历史参考图严格按当届镇码、原名匹配，不声称当届法定边界。'})
  write(out/fn,s);c= C.Counter(u['unitType'] for u in units);n=sum(len(u['votes']) for u in units)
  d['counties'].append(dict(code=co,name=cnt,file=fn,units=len(units),villages=c['village'],combined=c['combined'],unresolved=c['unresolved'],towns=len({u['townCode'] for u in units})))
  d['unitCount']+=len(units);d['candidateVoteCells']+=n
  scope[f'{ds}-{co}']={'county':cnt,'rows':len(units),'n':len(m),'file':geo['counties'][co]['file'],'hash':geo['counties'][co]['renderSHA256']}
  summary[f'{ds}-{co}']={'units':len(units),'votes':n,'statistics':4*len(units),'maps':len(m),'combined':c['combined'],'unresolved':c['unresolved']}
 datasets.append(d)
write(out/'manifest-additions.json',datasets);write(out/'scope-summary.json',summary);write(out/'registry-pins.json',scope);write(out/'geometry-registry-proof.json',geo)
print({k:sum(x[k] for x in summary.values()) for k in ['units','votes','statistics','maps','combined','unresolved']})
