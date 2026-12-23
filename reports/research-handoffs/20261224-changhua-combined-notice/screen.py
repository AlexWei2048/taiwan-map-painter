import json, gzip, zipfile, re, xml.etree.ElementTree as E, hashlib, collections
from pathlib import Path
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
assert sha('changhua.ods')=='4e567864a79e25b04e7861a673e72dc106d3d33bb845298651a7536271f8a8f7'
assert sha('changhua.pdf')=='4b9454fe0eedeae3fa14c6a2534b86031ea3f75ba699230542ef43efe0decaf5'
n={'t':'urn:oasis:names:tc:opendocument:xmlns:table:1.0','x':'urn:oasis:names:tc:opendocument:xmlns:text:1.0'}
t=E.fromstring(zipfile.ZipFile('changhua.ods').read('content.xml'))
scope={};last=None; prev=None
for i,r in enumerate(t.findall('.//t:table-row',n),1):
 cells=list(r);cs=['\n'.join(''.join(p.itertext()) for p in x.findall('.//x:p',n)) for x in cells][:7]
 if len(cs)<7:continue
 m=re.fullmatch(r'彰化縣(.+)第(\d{4})投開票所',cs[0])
 if m:
  town,st=m.groups();assert st not in scope;scope[st]={'town':town,'plains':[],'mountain':[],'records':[]};last=st;prev=None
 elif not last or not all(cells[x].tag.endswith('covered-table-cell') for x in (0,1,2)):continue
 if cs[5]:prev=cs[5]
 elif not cells[5].tag.endswith('covered-table-cell'):prev=None
 ballot={'平地原住民':'plains','山地原住民':'mountain'}.get(cs[6])
 if ballot and prev:
  scope[last][ballot].append(prev);scope[last]['records'].append({'row':i,'ballot':ballot,'village':prev,'mergedVillageCell':not bool(cs[5])})
assert len(scope)==1087
Path("notice-scope-all.json").write_text(json.dumps(scope,ensure_ascii=False,separators=(",",":"))+"\n")
F=['registered_voters','ballots_cast','valid_votes','invalid_votes']
proof={}
for b,d in [('plains','09'),('mountain','10')]:
 a=json.load(open('archive-'+b+'.json'))['units'];s=json.load(open('formal-'+b+'.json'))['units'];raw=json.load(gzip.open('raw-'+d+'.json.gz'));by={z['station']:z for z in raw};assert len(by)==1087
 names={(u['townOfficial'],u['nameOfficial']) for u in s};used={st for u in s for st in u['stationIds'] or []}
 cands=[];reject=collections.Counter()
 for u in a:
  town=u['townOfficial'];members=set(u['originalMembers']);stations=[e['station'] for e in u['stationEvidence']]
  if any((town,name) in names for name in members) or set(stations)&used:reject['formal_overlap']+=1;continue
  if u['statisticsAfter']['registered_voters']==0:reject['zero_hold']+=1;continue
  if any(by[st]['townOriginal']!=town or set(re.split('[、，,]',''.join(by[st]['villageOriginalLines']).strip('、')))!=members for st in stations):reject['label_conflict']+=1;continue
  if any(by[st]['statistics']['registered_voters']>0 and (scope[st]['town']!=town or set(scope[st][b])!=members) for st in stations):reject['scope_conflict']+=1;continue
  if any(set(sc[b])&members and by[st]['statistics']['registered_voters']>0 and st not in stations for st,sc in scope.items() if sc['town']==town):reject['positive_scope_not_closed']+=1;continue
  if any(v is not u and v['townOfficial']==town and set(v['originalMembers'])&members and v['statisticsAfter']['registered_voters']>0 for v in a):reject['archive_overlap']+=1;continue
  stats={k:sum(by[st]['statistics'][k] for st in stations) for k in F}
  votes={k:sum(by[st]['candidateVotes'][k] for st in stations) for k in by[stations[0]]['candidateVotes']}
  assert stats==u['statisticsAfter'] and votes==u['candidateVotesControlOnly']
  assert sum(votes.values())==stats['valid_votes'] and stats['ballots_cast']==stats['valid_votes']+stats['invalid_votes']
  cands.append({'town':town,'members':u['originalMembers'],'stations':stations,'scope':[scope[st] for st in stations],'statistics':stats,'votes':votes,'sourceRows':[by[st]['originalExcelRows'] for st in stations]})
 print(b,len(cands),collections.Counter(len(x['members'])>1 for x in cands),dict(reject));print([(x['town'],x['members'],x['stations'],x['statistics']['valid_votes']) for x in cands])
 proof[b]=cands
Path('scope-candidate.json').write_text(json.dumps({'noticePdf':sha('changhua.pdf'),'noticeOds':sha('changhua.ods'),'candidate':proof},ensure_ascii=False,indent=2)+'\n')
