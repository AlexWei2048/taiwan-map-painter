import json,gzip,hashlib,re,csv,collections as C,copy,pathlib
from opencc import OpenCC
P=pathlib.Path(__file__).parent
load=lambda n:json.loads((P/n).read_text());sha=lambda n:hashlib.sha256((P/n).read_bytes()).hexdigest();norm=lambda x:OpenCC('t2s').convert(x).replace('臺','台').strip()
keys=['registered_voters','ballots_cast','valid_votes','invalid_votes'];idx=[15,11,9,10]
assert sha('plains.pdf')=='6e3ec3684c92a170226a5d06bf28c4f33a89855747d2504e0efd37250767071b';assert sha('mountain.pdf')=='e3691d68df36f72a68d5be1f9c6dc95ce995e3dd4124e99416814c3c0b7e8fc9';assert sha('regional.pdf')=='a227bf9c710dc070a9b3e8c15fbffb08a5250e0d69d481bc319194e7afe6fc7b'
# Parse the current official original again, never infer missing numeric fields.
R={};raw={};summary={};reg={}
for page,txt in enumerate((P/'regional.txt').read_text().split('\f'),1):
 for l in txt.splitlines():
  m=re.match(r'^\s*\.?(\d{1,3})[.．\s]+(\S.*?)\s{2,}((?:[0-9,]+\s+){17}[0-9,]+)\s*$',l)
  if m:
   i=int(m[1]);assert i not in reg;reg[i]={'label':m[2].strip(),'page':page}
assert len(reg)==614
for b in ['plains','mountain']:
 rows=[];subs={};top={};town=None
 for page,txt in enumerate((P/(b+'.txt')).read_text().split('\f'),1):
  for l in txt.splitlines():
   if '投開票所開票結果統計表' not in txt:
    z=re.match(r'^\s*(\S+?)\s{2,}((?:[0-9,]+\s+){15}[0-9,]+)\s+[0-9]+\.[0-9]+\s*$',l)
    if z:top[z[1]]=[int(x.replace(',','')) for x in z[2].split()]
    continue
   a=re.match(r'^\s*(\S+?)\s*合\s*[計村]\s{2,}((?:[0-9,]+\s+){15}[0-9,]+)\s*$',l)
   if a:town=a[1];subs[town]=[int(x.replace(',','')) for x in a[2].split()];continue
   m=re.match(r'^\s*\.?(\d{1,3})[.．\s]+(\S.*?)\s{2,}((?:[0-9,]+\s+){15}[0-9,]+)\s*$',l)
   if m:assert town;rows.append(dict(station=int(m[1]),town=town,name=m[2].strip(),raw=[int(x.replace(',','')) for x in m[3].split()],page=page))
 # Preserve prior full row replay and verify identical raw parse.
 old=json.load(gzip.open(P/'replay.json.gz'))[b];assert rows==old['rows'] and subs==old['townTotals'];R[b]={'rows':rows,'subtotals':subs,'top':top}
regsh=load('regional-main.json');ref=regsh['historicalReferenceScope']['unitCodes'];rg=C.defaultdict(dict);allrg=C.defaultdict(list);geo={x['id']:x for x in load('geometry.json')}
for u in regsh['units']:
 allrg[u['townOfficial']].append(u)
 if u['unitType']=='village':assert u['nameOfficial'] not in rg[u['townOfficial']];rg[u['townOfficial']][u['nameOfficial']]=u
basecore=load('core.json');turnout=load('turnout.json')['ballots'];manifest=load('manifest.json');scope={};proof={};baseproof=json.load(gzip.open(P/'scope-index.json.gz'))
select={'plains':['滿州鄉'],'mountain':['屏東市','萬丹鄉','長治鄉','枋寮鄉','滿州鄉','牡丹鄉']}
# Exact, narrow adjudications. Printed values remain in raw evidence.
subchanges={('mountain','長治鄉'): {0:[14,10]},('mountain','滿州鄉'):{9:[385,285]},('mountain','牡丹鄉'):{14:[16000,1600]}}
stationAlias={('mountain','屏東市',37,'崇蘭里(四)'):77,('mountain','枋寮鄉',235,'天時村(二)'):435}
nameConflict={('mountain','屏東市',111):['明正禮、太平里','明正里、太平里']}
for b,ts in select.items():
 s=load(b+'-main.json');old=copy.deepcopy(s);existing={u['id'] for u in s['units']};origproof=copy.deepcopy(baseproof[b]);assert origproof['coverage']==s['coverage'] and origproof['maps']==s['historicalReferenceScope']['unitCodes'];p=next(iter(load(b+'-03013-profiles-D.json').values()));profiles={r['area_name']:r for r in p};v=C.defaultdict(dict)
 for a in next(iter(load(b+'-03013-tickets-D.json').values())):v[a['area_name']][int(a['cand_no'])]=a['ticket_num']
 tv=C.defaultdict(dict)
 for a in csv.DictReader(open(P/(b+'-tv.csv'),encoding='utf-8-sig')):assert not a['村里'];tv[a['鄉鎮市區']][int(a['號次'])]=int(a['得票數'])
 can={int(a['number']):a for a in s['candidates']};rows=[];units=[];maps={};townProof={};unresolved=[];stationNotes=[]
 for t in ts:
  selected=[r for r in R[b]['rows'] if r['town']==t];rs=R[b];assert selected and R[b]['top'].get(t),(b,t)
  total=[sum(r['raw'][i] for r in selected) for i in range(16)];target=rs['top'][t];pr=profiles[t];official=[pr['votable_population'],pr['vote_ticket'],pr['valid_ticket'],pr['invalid_ticket']];vsum={i:total[i-1] for i in range(1,10)}
  assert [total[i] for i in idx]==official==[target[i] for i in idx]==turnout[b]['town']['屏东县'][norm(t)]
  assert vsum==v[t]==tv[t]=={i:target[i-1] for i in range(1,10)}=={int(a['number']):a['votes'] for a in basecore['rows'] if a['electorate']==b and a['county']=='屏东县' and a['town']==norm(t) and a['level']=='town'}
  rawSub=rs['subtotals'][t];delta={i:[rawSub[i],total[i]] for i in range(16) if rawSub[i]!=total[i]};change=subchanges.get((b,t),{}).copy()
  if (b,t)==('plains','滿州鄉'):change[14]=[475,465]
  assert delta==change,(b,t,delta,change)
  if (b,t) in subchanges:assert all(target[i]==total[i] for i in subchanges[(b,t)])
  group=C.defaultdict(list);checkedStation=[]
  for row in selected:
   a=row['raw'];assert sum(a[:9])==a[9] and a[9]+a[10]==a[11] and 0<=a[11]<=a[15],row
   ticketIssue=(a[11]+a[12]!=a[13] or a[13]+a[14]!=a[15]);assert not ticketIssue or (b,t,row['station'])==('plains','滿州鄉',541)
   key=(b,t,row['station'],row['name']);corrected=stationAlias.get(key,row['station']);regrow=reg.get(corrected);assert regrow, row
   if regrow['label']!=row['name']:assert nameConflict.get((b,t,corrected))==[row['name'],regrow['label']],(row,regrow)
   note={'printedStation':row['station'],'regionalStation':corrected,'name':row['name'],'regionalLabel':regrow['label'],'page':row['page'],'regionalPage':regrow['page'],'raw':a}
   if ticketIssue:note['ticketControlConflict']='F原印57，G原印123；F与E不闭合。四项原印和候选票逐级对账一致，不改F或推估。'
   if corrected!=row['station']:note['stationPrintedAlias']='同届区域原表对应编号；原印重复值留存，票数不改。'
   if regrow['label']!=row['name']:note['labelConflict']='原印明正禮／区域明正里；整组只保留原统计，暂不配图。'
   stationNotes.append(note);checkedStation.append(corrected);group[re.sub(r'\([一二三四五六七八九十]+\)','',row['name']).strip('.、 ')].append(row)
  assert len(set(checkedStation))==len(checkedStation);rows+=selected
  townCode=next(iter(rg[t].values()))['townCode'];town=norm(t)
  for name,rr in group.items():
   # Only single-village exact same original label in same township and no overlap with any printed group.
   same=[z for z in group if z!=name and (name in re.split('[、.．，,]+',z) or (name in rg[t] and name in z))];members=[k for k in re.split('[、.．，,]+',name) if k]
   one=name in rg[t] and not same;kind='village' if one else 'combined' if len(members)>1 and all(vv in rg[t] for vv in members) and all(len([z for z in group if vv in re.split('[、.．，,]+',z)])==1 for vv in members) else 'unresolved'
   # Keep legacy combined map rule (no group maps without separately reviewed union).
   uid='pt2004:'+b+':'+townCode+':'+hashlib.sha256(name.encode()).hexdigest()[:12];assert uid not in existing;existing.add(uid)
   tot=[sum(r['raw'][i] for r in rr) for i in range(16)];st=dict(zip(keys,[tot[i] for i in idx]));rv=[tot[i] for i in range(9)];assert sum(rv)==st['valid_votes'] and st['valid_votes']+st['invalid_votes']==st['ballots_cast']<=st['registered_voters']
   regional=rg[t][name] if one else None;rid=ref.get(regional['id']) if regional else None
   if rid:assert geo[rid]['townId']==townCode and geo[rid]['nameOfficial']==name;maps[uid]=rid
   if not one:unresolved.append({'unit':uid,'rawName':name,'state':kind,'members':members,'overlaps':same})
   u={'id':uid,'county':'屏东县','countyOfficial':'屏東縣','countyCode':'10013','town':town,'townOfficial':t,'townCode':townCode,'name':norm(name),'nameOfficial':name,'sourceCode':None,'originalReportingCode':None,'originalReportingKey':None,'districtCode':'01','contestId':can[1]['contestId'],'unitType':kind,'memberSourceCodes':[],'statistics':st,'votes':[[can[i]['id'],rv[i-1]] for i in range(1,10)],'sourceGrain':'official_printed_aggregate_from_explicit_village_labels','sourceId':'printed-return','verification':'source_and_parent_reconciled','boundaryStatus':'missing','comparability':'unverified','sourceRows':[[r['station'],r['name'],r['page']] for r in rr],'regionalOriginalUnit':regional['id'] if regional else None}
   if rid:u['historicalHouseholdVillageCode']=rid;u['historicalHouseholdVillageCodeEvidence']='同届区域原印村里唯一原名及历史代码确认；2011参考非当届法定界'
   if any((b,t,r['station'],r['name']) in stationAlias for r in rr):u['sourceStationNote']='原表重复编号及同届区域对应在独立复验记录保留；不推断辖邻范围'
   if b=='plains' and t=='滿州鄉' and any(r['station']==541 for r in rr):u['sourceStatisticNote']='原印用余票数57与其他原印统计矛盾；仅采用逐乡核实的四项统计与票数，附原值证据。'
   units.append(u);origproof['units'][uid]=[name,town,townCode,kind,[st[k] for k in keys],rv,u['sourceRows'],u['regionalOriginalUnit'],rid]
  assert len({u['id'] for u in units if u['town']==town})==len(group)
  a=[u for u in units if u['town']==town];assert [sum(u['statistics'][k] for u in a) for k in keys]==official;assert [sum(u['votes'][i][1] for u in a) for i in range(9)]==list(vsum.values())
  townProof[t]={'originalPrintedTownSubtotal':rawSub,'sourcePage2TownTotals':target,'sumPrintedRows':total,'officialStatistics':official,'officialVotes':vsum,'taiwanVotesTownVotes':tv[t],'stationCount':len(selected),'villageGroups':len(a),'subtotalDiscrepancies':delta,'mapReferenceCount':sum(u['id'] in maps for u in a)}
 s['units'].extend(units);s['historicalReferenceScope']['unitCodes'].update(maps);s['coverage']['includedTowns']+=len(ts);s['coverage']['remainingTowns']=[x for x in s['coverage']['remainingTowns'] if x not in {norm(t) for t in ts}];s['coverage']['unresolvedUnits']=sum(u['unitType']=='unresolved' for u in s['units'])
 s['verification']['decision']+=' 2026-12-24续验：原印乡小计/编号个别异文由同页总表、当届区域表及中选会直接乡表交叉处理；仅核心四项与原列得票，不修改冲突附属统计。其余乡镇保持待核。'
 s['provenance'].append({'id':'printed-regional-station-corroboration','url':'https://web.cec.gov.tw/api/file/d1703e9d-7e06-4eb2-af70-b618fa3869e7.pdf','sha256':sha('regional.pdf'),'delivery':'official_same_election_regional_original_label_control','access':'record'})
 s['verification']['taiwanvotes']['matches']+=len(ts)*9
 assert s['units'][:len(old['units'])]==old['units'];assert all(s['historicalReferenceScope']['unitCodes'][k]==v for k,v in old['historicalReferenceScope']['unitCodes'].items());origproof['coverage']=s['coverage'];origproof['maps']=s['historicalReferenceScope']['unitCodes'];scope[b]=origproof
 d=next(x for x in manifest['datasets'] if x['id']=='2004-legislative-'+b);county=next(x for x in d['counties'] if x['code']=='10013');county.update({'units':len(s['units']),'villages':sum(u['unitType']=='village' for u in s['units']),'combined':sum(u['unitType']=='combined' for u in s['units']),'unresolved':sum(u['unitType']=='unresolved' for u in s['units']),'towns':len(set(u['town'] for u in s['units']))});d['unitCount']=sum(x['units'] for x in d['counties']);d['candidateVoteCells']+=len(units)*9
 summary[b]={'newGroups':len(units),'newVotes':len(units)*9,'newStatistics':len(units)*4,'newMaps':len(maps),'includedTowns':s['coverage']['includedTowns'],'remainingTowns':s['coverage']['remainingTowns'],'unresolved':s['coverage']['unresolvedUnits'],'allGroups':len(s['units']),'allMaps':len(s['historicalReferenceScope']['unitCodes']),'newUnitKinds':dict(C.Counter(u['unitType'] for u in units))};proof[b]={'summary':summary[b],'townProof':townProof,'rawStationEvidence':stationNotes,'unresolvedUnits':unresolved,'ids':[u['id'] for u in units],'newMaps':maps}
 (P/(b+'-candidate.json')).write_text(json.dumps(s,ensure_ascii=False,separators=(',',':'))+'\n')
(P/'manifest-candidate.json').write_text(json.dumps(manifest,ensure_ascii=False,separators=(',',':'))+'\n');(P/'scope-index-candidate.json.gz').write_bytes(gzip.compress((json.dumps(scope,ensure_ascii=False,separators=(',',':'))+'\n').encode(),mtime=0))
p={'baselineMain':'8040ffa2865db047062ac0774940b13baac68d0f','sourceFingerprints':{f:sha(f) for f in ['plains.pdf','mountain.pdf','regional.pdf','plains-03013-tickets-D.json','plains-03013-profiles-D.json','mountain-03013-tickets-D.json','mountain-03013-profiles-D.json','plains-tv.csv','mountain-tv.csv']},'ballots':proof,'held':['平地屏東市長春里27原印候选票与有效票不闭合','山地內埔富田村376原印G空，不能补零；379原印D不闭合','山地獅子609前的608南世村候选第1列缺7票，保持原冲突，不推票'],'noElectionDayBoundaryCertified':True};(P/'next-proof.json').write_text(json.dumps(p,ensure_ascii=False,indent=2)+'\n');print(json.dumps(summary,ensure_ascii=False,indent=2))
