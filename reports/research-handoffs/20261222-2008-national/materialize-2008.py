from pathlib import Path
from opencc import OpenCC
import json,csv,collections as C,hashlib,re,glob
cc=OpenCC('t2s');norm=lambda x:cc.convert(x).replace('臺','台').strip()
src=Path(__file__).parent;root=Path('/tmp/isl2008/main');out=src/'candidate';out.mkdir(exist_ok=True)
def rd(p):return json.loads(Path(p).read_text())
def write(p,x):p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
def rows(t,f):return ([v.strip().lstrip("'") for v in r] for r in csv.reader(open(src/(t+'-'+f+'.csv'),encoding='utf-8-sig')))
geo=rd(src/'geometry-proof-2008.json')
def direct(t,kind,lv):
 x=[]
 for f in src.glob(f'{t}-*-{kind}-{lv}.json'):
  for rr in rd(f).values():x+=rr
 return x
names={tuple(r[:5]):r[5] for r in rows('president','elbase')};cities={k[:2]:n for k,n in names.items() if k[2:]==('00','000','0000') and k[:2]!=('00','000')}
D=direct('president','profiles','D');cityCodes=C.defaultdict(set)
for r in D:cityCodes[r['prv_code'],r['city_code']].add(r['ris_prv_code']+r['ris_city_code'])
assert all(len(v)==1 for v in cityCodes.values());cityCodes={k:next(iter(v)) for k,v in cityCodes.items()}
for c,q in geo['renderFiles'].items():
 f=rd(src/q['file'])
 for x in f:x.update(county=norm(x['countyOfficial']),town=norm(x['townOfficial']),name=norm(x['nameOfficial']))
 fn=out/f'assets/village-history/2011-01-01/{c}-2008-reference.json';write(fn,f);q['file']=str(fn.relative_to(out));q['sha256']=hashlib.sha256(fn.read_bytes()).hexdigest()
meta=rd(src/'candidate-preflight.json');pin=rd(src/'mirror-pins.json');tv=rd(src/'tv-pins.json');cec=rd(src/'cec-direct-pins.json');nccu=rd(src/'nccu-pins.json')
glyph=rd(src/'hunei-president-glyph-adjudication.json');hsinchu=rd(src/'hsinchu-president-nccu-adjudication.json')
pre=rd(root/'assets/history-president-2008.json');leg=rd(root/'assets/history-legislative-2008.json');datasets=[];summary={};scope={}
for t in ['president','regional','party','plains','mountain']:
 office='president' if t=='president' else 'legislative';ballot='regional' if t=='president' else t;ds=office+'-'+ballot;date='2008-03-22' if t=='president' else '2008-01-12'
 form=pre if t=='president' else leg;byid={x['candidacy_id']:x for x in form['candidacies']};con={x['contest_id']:x for x in form['contests']};roster={}
 for key,cid,info in meta[t]['good']:
  a=byid[cid];c=con[a['contest_id']];k=(norm(c['county_name']),'',key[2]) if t=='president' else tuple(key);roster[k]=(cid,a,info)
 # raw electronic code/name is authoritative scope; direct D old town code can be defective (preserve original).
 rawNames={tuple(r[:5]):r[5] for r in rows(t,'elbase')};towns={}
 for r in direct(t,'profiles','D'):
  k=tuple(r[x] for x in ['prv_code','city_code','area_code','dept_code']);tc=r['ris_prv_code']+r['ris_city_code']+r['ris_dept_code'];towns[k]=(tc,r['area_name'])
 prof=direct(t,'profiles','L');ticket=direct(t,'tickets','L');V=C.defaultdict(dict)
 for r in ticket:
  if t=='president' and r.get('is_vice')=='Y':continue
  k=tuple(r[x] for x in ['prv_code','city_code','area_code','dept_code','li_code']);n=str(r['cand_no']);assert n not in V[k];V[k][n]=r
 # the March direct API omits one old-glyph row; printed original village+2 stations, raw original and same-year official key close it.
 special=('03','012','00','016','0182')
 if t=='president':
  for key in rawNames:
   if key==special:
    r=next(r for r in rows(t,'elprof') if tuple(r[:5])==special and r[5]=='0');prof.append(dict(zip(['prv_code','city_code','area_code','dept_code','li_code'],key),area_name=glyph['adoptedHistoricalDisplayName'],votable_population=int(r[9]),vote_ticket=int(r[8]),valid_ticket=int(r[6]),invalid_ticket=int(r[7]),originalDirectAPIAbsent=True));break
  # reuse exact national roster record only for metadata; values from verified printed and mirror row.
  for n,num in [('1',733),('2',638)]:
   z=next(r for r in ticket if r.get('is_vice')!='Y' and str(r['cand_no'])==n);V[special][n]=dict(z,ticket_num=num)
 data=C.defaultdict(list);cand=C.defaultdict(dict);mapcodes=C.defaultdict(dict)
 for r in prof:
  k=tuple(r[x] for x in ['prv_code','city_code','area_code','dept_code','li_code']);orig=':'.join(k);countyO=cities[k[:2]];county=norm(countyO);code=cityCodes[k[:2]]
  tc,dTown=towns[k[:4]];townO=rawNames[k[:4]+('0000',)] if k[:4]+('0000',) in rawNames else rawNames[k[:2]+('00',)+k[3:4]+('0000',)];town=norm(townO);oldtc=tc
  if tc.endswith('000'):tc='source:'+':'.join(k[:2]+(k[3],))
  original=r['area_name'];kind='combined' if '、' in original else 'village'
  if t in ('party','plains','mountain') and countyO=='桃園縣' and townO=='中壢市' and original in ['2龍德里','龍德里','6內定里','內定里','7舊明里','舊明里']:kind='unresolved'
  m=geo['ballots'][t]['matches'].get(orig);votes=[]
  stats={'registered_voters':r['votable_population'],'ballots_cast':r['vote_ticket'],'valid_votes':r['valid_ticket'],'invalid_votes':r['invalid_ticket']}
  for n,z in sorted(V[k].items(), key=lambda x:int(x[0])):
   rk=(county,k[2],n) if t=='regional' else (county,'',n) if t=='president' else ('','',n)
   cid,a,info=roster[rk];cid2=('00:000:01:'+n) if t in ('president','party') else cid
   c=dict(id=cid2,number=n,name=a['candidate_name'],nameOfficial=z.get('cand_name',z['party_name']),party=a['party_name'],candidacyRef=cid,officialElected=None if ballot=='party' else a['elected_official'],listBallot=ballot=='party')
   if t=='regional':c.update(districtCode=k[2],contestId=a['contest_id'])
   if t!='party':c.update(gender={'1':'男','2':'女'}.get(z.get('cand_sex')),incumbent={'Y':True,'N':False}.get(z.get('is_current')))
   if t=='president':c['candidacyRef']=None
   if cid2 in cand[code]:assert cand[code][cid2]==c,(t,code,cid2,c,cand[code][cid2])
   else:cand[code][cid2]=c
   votes.append([cid2,z['ticket_num']])
  assert sum(v for _,v in votes)==stats['valid_votes'] and stats['valid_votes']+stats['invalid_votes']==stats['ballots_cast'] and stats['ballots_cast']<=stats['registered_voters']
  u=dict(id=orig,county=county,countyOfficial=countyO,countyCode=code,town=town,townOfficial=townO,townCode=tc,name=norm(original),nameOfficial=original,sourceCode=None,originalReportingCode=k[4],originalReportingKey=orig,districtCode=k[2],unitType=kind,memberSourceCodes=[],statistics=stats,votes=votes,sourceGrain='official_aggregate_village_record',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified')
  if dTown!=townO:u['sourceTownOfficial']=dTown
  if tc!=oldtc:u['originalCECRISTownCode']=oldtc
  if t=='regional':u['contestId']=next(cand[code][i]['contestId'] for i,_ in votes)
  if kind=='unresolved':u['scopeNote']='原表保留同名及前置数码分列；TV按同名合并，分列真实票值不拆、不单独着色。'
  if t=='president' and k==special:u.update(nameOriginalElectronic='',nameOriginalPrinted=glyph['printedNameRaw'],nameEvidence=glyph['source'],originalDirectAPIAbsent=True)
  if m and kind=='village':
   assert m[2]==tc and m[3]==countyO and m[4]==townO and m[5]==original,(t,k,m,tc,original)
   mapcodes[code][orig]=m[1]
  data[code].append(u)
 d=dict(id=f'2008-{ds}',year=2008,office=office,ballot=ballot,counties=[],boundaryVersion=None,verification='source_and_parent_reconciled',independentVerification='pending',expectedVillageCount=None,comparability='unverified',unitCount=0,candidateVoteCells=0,coverage={'status':'partial','expectedCounties':25,'includedCounties':25,'scope':'原25县市当届原统计单位；2011-01历史参考，不是当届法定范围。'})
 for co,units in sorted(data.items()):
  cnt=units[0]['county'];countyO=units[0]['countyOfficial'];sub=''.join(next(k for k,v in cityCodes.items() if v==co))
  p=[dict(url=x[4],sha256=x[5],access='record',delivery='official_direct_village_and_town_scope') for x in cec if x[0]==t and x[1]==sub]
  p += [dict(url=x[2],sha256=x[3],access='record',delivery='TaiwanVotes_same_source_crosscheck') for x in tv if x[0]==t and x[1]==countyO]
  p += [dict(url=x[2],sha256=x[3],access='record',delivery='official_electronic_source_mirror_hash_pinned') for x in pin if x[0]==t]
  p += [dict(url=x[1],sha256=x[2],access='record',delivery='NCCU_county_totals_and_candidate_context') for x in nccu if x[0]==('A2008005' if t=='president' else 'B2008005')]
  if t=='president' and co in ('10012','10004'):p.append(dict(url=glyph['source'],sha256=glyph['sha256'],access='record',delivery='official_published_original_village_and_station_returns'))
  assert len(p)>=9
  fn=f'assets/village-elections/2008-{ds}/{co}.json';m=mapcodes[co];cs=list(cand[co].values())
  s=dict(schemaVersion=1,year=2008,nature='regular',electionDate=date,office=office,ballot=ballot,countyCode=co,county=cnt,mapRenderable=False,boundaryVersion=None,historicalReferenceScope=dict(version='atlas-segis-201101-2008-national-corroborated',date='2011-01-01',unitCodes=m),candidates=cs,units=units,provenance=p,verification={'cec':{'status':'record','directOriginalCrosschecked':True,'printedMissingGlyphAdjudication':int(t=='president' and co=='10012')},'taiwanvotes':{'status':'record','sameSourceFamilyAsCEC':True,'documentedMergedOriginalRows':int(co=='10003' and t in ('party','plains','mountain'))},'nccu':{'status':'county_totals_corroborated_with_documented_conflicts' if t in ('president','regional','party') else 'candidate_context_only_village_source_unavailable'},'decision':'原CEC统计/票表直接JSON与固定原件和TV逐项对账；桃园中坜三个同名分列保留，不按TV合并覆写；湖内公舘村乱码由官方纸本票表、两所统计和同年明确旧键佐证；NCCU新竹总统印值错位由官方原县表裁定。2011-01历史参考严格排除目录公告变更乡镇，改制逐村官方对照，不声称法定边界。'})
  write(out/fn,s);c= C.Counter(u['unitType'] for u in units);n=sum(len(u['votes']) for u in units)
  d['counties'].append(dict(code=co,name=cnt,file=fn,units=len(units),villages=c['village'],combined=c['combined'],unresolved=c['unresolved'],towns=len({u['townCode'] for u in units})))
  d['unitCount']+=len(units);d['candidateVoteCells']+=n
  rf=geo['renderFiles'].get(co,{})
  scope[f'{ds}-{co}']={'county':cnt,'rows':len(units),'n':len(m),'file':rf.get('file'),'hash':rf.get('sha256')}
  summary[f'{ds}-{co}']={'units':len(units),'votes':n,'statistics':4*len(units),'maps':len(m),'combined':c['combined'],'unresolved':c['unresolved']}
 datasets.append(d)
write(out/'manifest-additions.json',datasets);write(out/'scope-summary.json',summary);write(out/'registry-pins.json',scope);write(out/'geometry-registry-proof.json',geo)
print({k:sum(x[k] for x in summary.values()) for k in ['units','votes','statistics','maps','combined','unresolved']})
