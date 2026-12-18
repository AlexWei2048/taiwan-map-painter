# Reproduce in an empty directory with the fixed #786 GZip inputs and CEC archive/workbook named as in the replay receipt.
import collections,gzip,hashlib,json,pathlib,re,unicodedata,xlrd
sha=lambda p:hashlib.sha256(pathlib.Path(p).read_bytes()).hexdigest()
expected='d65ca9113e6ad4af2e9ac13091ab77d6ace36f7de522c280db08483bd1345612'
assert sha('taipei-original.xls')==expected
assert sha('all-home.zip')=='29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d'
W=xlrd.open_workbook('taipei-original.xls')
mapping={7:{'1':'council:63000:07:002','2':'council:63000:07:001'},8:{'1':'council:63000:08:003','2':'council:63000:08:002','3':'council:63000:08:001'}}
expectedNames={7:['林筱薇 Icyang Tamana','李芳儒'],8:['孔垂崢 Haisul Islituan','林家豪','李傅鈺婷']}
F=['registered_voters','ballots_cast','valid_votes','invalid_votes']
H=json.load(gzip.open('held-review-candidate.json.gz'))
S=json.load(gzip.open('station-ballot-statistics.json.gz'))
allstats={(x['contestId'],x['station']):x['statistics'] for x in S}
def normal(s):return unicodedata.normalize('NFC',s).replace('糖\ue02d里','糖廍里').strip()
def grp(xs):return tuple(sorted({normal(y) for x in xs for y in re.split('[、,，\n]+',x) if normal(y)}))
def integer(x):return int(str(x).replace(',','').strip())
def stats(v):return dict(zip(F,[integer(v[6]),integer(v[2]),integer(v[0]),integer(v[1])]))
def agg(values):
 out=collections.Counter()
 for z in values:out.update(z)
 return dict(out)
official={}; grouped=collections.defaultdict(list); checks={}
for n in [7,8]:
 sh=W.sheet_by_name(f'第{n}選舉區')
 col=[i for i,x in enumerate(sh.row_values(1)) if '有效票數' in x];assert len(col)==1
 split=col[0]
 head=[x.split('\n') for x in sh.row_values(2)[3:split]]
 assert [x[0] for x in head]==list(mapping[n]) and [x[1] for x in head]==expectedNames[n]
 cur=None; latest=None; subt={};byTown=collections.defaultdict(list); ct=f'council:63000:{n:02}'
 for i in range(5,sh.nrows):
  a,b,s,*v=sh.row_values(i)
  if not any([a,b,s,*v]):continue
  if b and not(any([a,s,*v])):assert latest and latest['town']==cur;latest['labels'].append(b);latest['rows'].append(i+1);continue
  sv=stats(v[split-3:]);votes={mapping[n][x[0]]:integer(y) for x,y in zip(head,v[:split-3])}
  assert sum(votes.values())==sv['valid_votes'] and sv['valid_votes']+sv['invalid_votes']==sv['ballots_cast'] and sv['registered_voters']>=sv['ballots_cast']
  if a:
   assert a not in subt and not(b or s);cur=a;subt[a]=(sv,votes);continue
  assert cur and b and s.isdecimal(),(n,i)
  sid=s.zfill(4);key=(ct,sid);assert key not in official and allstats[key]==sv
  latest=dict(town=cur,labels=[b],rows=[i+1],statistics=sv,candidateVotes=votes,station=sid,workbookSheet=sh.name)
  official[key]=latest;byTown[cur].append(latest)
 assert len(byTown)==12 and set(byTown)==set(subt)
 for town,rows in byTown.items():
  assert agg(z['statistics'] for z in rows)==subt[town][0] and agg(z['candidateVotes'] for z in rows)==subt[town][1]
  for row in rows:
   if row['statistics']['registered_voters']>0:grouped[(ct,normal(town),grp(row['labels']))].append(row)
 checks[ct]={'stationRows':sum(map(len,byTown.values())),'candidateTotals':agg(x[1] for x in subt.values()),'statistics':agg(x[0] for x in subt.values()),'districtSubtotals':len(byTown)}
assert len(official)==len(allstats)==3580
accepted=[];held=[]; bins=collections.Counter()
for x in H:
 c=x['contestId']; rows=[official[(c,i)] for i in x['stationReferences']]
 assert all(normal(r['town'])==normal(x['town']) for r in rows)
 assert agg(y['statistics'] for y in rows)==x['statistics']
 voteMatch=agg(y['candidateVotes'] for y in rows)==x['candidateVotesControlOnly']
 k=c,normal(x['town']),grp(x['members'])
 other=grouped.get(k,[])
 scopeMatch={r['station'] for r in other}==set(x['stationReferences']) and len(other)==len(rows)
 classification='same_workbook_printed_scope_and_votes' if scopeMatch and voteMatch else 'hold_candidate_vote_difference' if scopeMatch else 'hold_different_or_absent_printed_scope'
 bins[(c,classification)]+=1
 if scopeMatch and voteMatch:
  accepted.append({**x,'scope':'original_workbook_reported_unit_not_legal_village_mapping','requiresOfficialWorkbookReadback':False,'sourceRows':[{'station':z['station'],'sheet':z['workbookSheet'],'excelRows':z['rows']} for z in rows]})
 else:held.append({'contestId':c,'town':x['town'],'members':x['members'],'candidateStationCount':len(rows),'officialSamePrintedGroupStationCount':len(other),'numericVoteControlMatches':voteMatch,'classification':classification})
assert len(accepted)+len(held)==864
assert len({(r['contestId'],s) for r in accepted for s in r['stationReferences']})==sum(len(r['stationReferences']) for r in accepted)
with gzip.GzipFile(filename='workbook-matched-786.json.gz',mode='wb',mtime=0) as fp:fp.write((json.dumps(accepted,ensure_ascii=False,separators=(',',':'))+'\n').encode())
source='https://vote.cec.gov.tw/home/assets/all.zip'
report=dict(workbook=source,zipSha256=sha('all-home.zip'),memberSha256=expected,stationStatisticsMatch=3580,stationFieldsMatch=14320,groupClassification=[{'contest':c,'reason':r,'count':n} for (c,r),n in sorted(bins.items())],districtControls=checks,matchedGroups=len(accepted),matchedStatisticsFields=len(accepted)*4,unresolvedGroups=len(held),held=held,acceptedCandidateSha256=sha('workbook-matched-786.json.gz'),productionNet=0,noLegalMapping=True,noBoundaryChange=True)
print(json.dumps(report,ensure_ascii=False,indent=2))
