import json,re,zipfile,xlrd,openpyxl,hashlib,gzip,pathlib
from pathlib import Path
here=Path(__file__).resolve().parent
root=here.parents[3]
proof=json.loads((here/'evidence.json').read_text())
h=lambda b:hashlib.sha256(b).hexdigest()
p={'schemaVersion':1,'year':2026,'office':'mayor','county':'花莲县','contestId':'mayor:10015','taskId':'082c7fa616b759718ff4d045','candidateBase':'1baad060f6defe4719f6e74c197f6734fbe6308b','pollingDate':'2026-11-28','sourceVerified':True,'geographyVerified':False,'boundaryVerified':False,'candidateExportScope':{"county":"花莲县","contestId":"mayor:10015","candidates":[{"candidacyId":"mayor:10015:004","contestId":"mayor:10015","ballot":1,"name":"魏嘉賢","gender":"男","party":"无党籍","originalParty":"無黨籍及未經政黨推薦","votes":41013,"rate":"24.51%","elected":False,"incumbent":False,"workbookRow":30,"originalTCRow":1},{"candidacyId":"mayor:10015:003","contestId":"mayor:10015","ballot":2,"name":"張峻","gender":"男","party":"无党籍","originalParty":"無黨籍及未經政黨推薦","votes":62656,"rate":"37.45%","elected":False,"incumbent":False,"workbookRow":31,"originalTCRow":2},{"candidacyId":"mayor:10015:001","contestId":"mayor:10015","ballot":3,"name":"游淑貞","gender":"女","party":"中国国民党","originalParty":"中國國民黨","votes":63013,"rate":"37.66%","elected":True,"incumbent":False,"workbookRow":32,"originalTCRow":3},{"candidacyId":"mayor:10015:002","contestId":"mayor:10015","ballot":4,"name":"羅佩秦","gender":"男","party":"台湾工党","originalParty":"台灣工黨","votes":620,"rate":"0.37%","elected":False,"incumbent":False,"workbookRow":33,"originalTCRow":4}],"stats":{"registered_voters":264472,"ballots_cast":169944,"valid_votes":167302,"invalid_votes":2642},"profileWorkbookRow":12,"seats":1,"tc":{"url":"https://vote.cec.gov.tw/2026-local/zh-TW/TC/10015000000000000.html","sha256":"0402289f9359e08d361472065e446d5e4c2ffc834dba2a912166896496be9725","filename":"TC-10015.html"},"sc":{"url":"https://vote.cec.gov.tw/2026-local/zh-TW/SC/10015000000000000.html","sha256":"7dc4569470439c31c1711835dda47782a7eae138238f6320f79040f0b2dba31d","filename":"SC-10015.html"},"townStatsOriginalCount":13,"winnerNoticePhysicalPage":2,"exportGroup":"county","priorTurnoutSource":{"kind":"official_cec_counting_overview","url":"https://vote.cec.gov.tw/2026-local/zh-TW/SC/10015000000000000.html","sourceDate":"2026-12-04","retrievedOn":"2026-12-07","sourceTimeLiteral":"12/04 13:02","pendingOfficialTable":False,"verifiedAgainst":["existing_registered_voters","candidate_valid_votes","valid_plus_invalid"],"sha256":"7dc4569470439c31c1711835dda47782a7eae138238f6320f79040f0b2dba31d"},"sourceVerificationEligible":False}}
# Four archived export rows, explicit official tenure rather than deriving false from blank.
opening=json.loads((root/'assets/history-2026.json').read_text())
cs=sorted([c for c in opening['candidacies'] if c['contest_id']=='mayor:10015'],key=lambda c:int(c['ballot_number']))
d=next(d for d in opening['contests'] if d['contest_id']=='mayor:10015')
norm=lambda v:str(v).replace('縣','县').replace('蓮','莲').replace('鄉','乡').replace('壽','寿').replace('鳳','凤').replace('鎮','镇').replace('豐','丰').replace('萬','万').replace('榮','荣').replace('復','复').replace('濱','滨')
parties={'無黨籍及未經政黨推薦':'无党籍','中國國民黨':'中国国民党','台灣工黨':'台湾工党'}
w=openpyxl.load_workbook(root/proof['candidateExportArchive']['path'],read_only=True,data_only=True);rows=[list(row) for i,row in enumerate(w.active.values,1) if i in range(30,34)]
assert len(rows)==4 and all(r[0]=='花蓮縣' and r[-1] is None for r in rows)
for r,c in zip(rows,cs):
 assert r[1]==c['candidate_name_official'] and r[2]==int(c['ballot_number']) and r[3]==c['gender'] and parties[r[5]]==c['party_name_official'] and int(r[6].replace(',',''))==c['votes'] and (r[8]=='*')==c['elected_official'] and c['incumbent_at_election']==False
# No candidate date/age needed; retain official fields only and blank incumbent audit explicitly.
p['candidateExportRows']=[[r[1],r[2],r[3],r[5],int(r[6].replace(',','')),r[7],r[8],r[-1]] for r in rows]
assert h((root/proof['candidateExportArchive']['path']).read_bytes())=='b7b59e76e623c5215939e389c4d1647a70ee9b28a507ebfa00ffc72bc22937b9'
p['candidateExportArchive']={'path':'sources/history-expansion/research/2026-county-mayor-cec-results-replay/candidate-results-20261227.xlsx','sha256':h(Path(root/proof['candidateExportArchive']['path']).read_bytes()),'rows':[30,31,32,33]}
class T:
 pass
tc=(root/proof['openingTCSource']['sourceFile']).read_text();sc=(root/proof['openingSCSource']['sourceFile']).read_text()
from html.parser import HTMLParser
class Rows(HTMLParser):
 def __init__(self):super().__init__();self.rows=[];self.row=None;self.cell=None
 def handle_starttag(self,tag,attrs):
  if tag=='tr':self.row=[]
  if tag=='td' and self.row is not None:self.cell=[]
 def handle_data(self,data):
  if self.cell is not None:self.cell.append(data)
 def handle_endtag(self,tag):
  if tag=='td' and self.cell is not None:self.row.append(' '.join(''.join(self.cell).split()));self.cell=None
  if tag=='tr' and self.row is not None:self.rows.append(self.row);self.row=None
t=Rows();t.feed(tc);trows=[r for r in t.rows if len(r)==7 and r[1].isdigit()];assert len(trows)==4
for r,c in zip(trows,cs):assert int(r[1])==int(c['ballot_number']) and r[2]==c['candidate_name_official'] and r[3]==c['gender'] and int(r[4].replace(',',''))==c['votes'] and parties[r[6]]==c['party_name_official'] and bool(r[0])==c['elected_official']
p['openingTC']=trows
s=Rows();s.feed(sc);srows=[r for r in s.rows if '264,472' in r];assert len(srows)==1
assert all(v in srows[0] for v in ['264,472','169,944','167,302','2,642'])
p['openingSC']=srows[0]
g=(root/proof['workbook']['gzipPath']).read_bytes();assert h(g)==proof['workbook']['gzipSha256'];b=gzip.decompress(g);assert h(b)==proof['workbook']['memberSha256'];s=xlrd.open_workbook(file_contents=b).sheet_by_index(0)
num=lambda x:int(str(x).replace(',',''));subs=[];station=[];labels=[];ac=None;total=[0]*11
for i in range(5,s.nrows):
 x=s.row_values(i)
 if not x[0] and x[1] and not x[2] and all(k=='' for k in x[3:]):labels.append([i,x[1]]);continue
 vals=list(map(num,x[3:-1]));assert len(vals)==11
 a0,b0,c0,d0,e0,f0,g0=vals[-7:];assert sum(vals[:4])==a0 and a0+b0==c0 and c0+d0==e0 and e0+f0==g0
 if x[0]:
  if ac is not None:assert ac==sub;subs.append([name,sub[:4],[sub[-1],sub[-5],sub[-7],sub[-6]]])
  name=x[0];sub=vals;ac=[0]*11;total=[a+b for a,b in zip(total,vals)]
 else:
  assert x[2];ac=[a+b for a,b in zip(ac,vals)];station.append([name,x[1],str(x[2]),vals[:4],[g0,c0,a0,b0]])
assert ac==sub;subs.append([name,sub[:4],[sub[-1],sub[-5],sub[-7],sub[-6]]])
assert len(station)==344 and len(set(x[2] for x in station))==344 and not labels
assert total==[41013,62656,63013,620,167302,2642,169944,20,169964,94508,264472]
towns=['花莲市','新城乡','秀林乡','吉安乡','寿丰乡','凤林镇','光复乡','丰滨乡','万荣乡','瑞穗乡','玉里镇','富里乡','卓溪乡']
r=[x for x in opening['rows'] if x['type']=='mayor' and x['county']=='花莲县' and x['level']=='town'];ps=[x for x in opening['townProfiles'] if x['office']=='mayor' and x['county']=='花莲县']
assert len(r)==52 and len(ps)==13
for (n,v,st),k in zip(subs,towns):
 assert norm(n)==k
 rr=sorted([x for x in r if x['town']==k],key=lambda x:int(x['number']));pr=next(x for x in ps if x['town']==k)
 assert [x['votes'] for x in rr]==v and [pr[f] for f in ['registered_voters','ballots_cast','valid_votes','invalid_votes']]==st
assert p['candidateExportRows']==proof['candidateExportRows']
assert p['openingTC']==proof['openingTC'] and p['openingSC']==proof['openingSC']
assert subs==proof['workbook']['districtSubtotals'] and towns==proof['workbook']['townNames'] and total==proof['workbook']['totals']
assert h(json.dumps(station,ensure_ascii=False,separators=(',',':')).encode())==proof['workbook']['stationRowsSHA256']
for k in ['openingTCSource','openingSCSource','court']:
 q=proof[k];bb=(root/q['sourceFile']).read_bytes();assert h(bb)==q['sha256'] and len(bb)==q['bytes']
q=proof['readjudication'];bb=(root/q['sourceFile']).read_bytes();assert h(bb)==q['gzipSha256'] and h(gzip.decompress(bb))==q['sha256']
assert proof['court']['votes']==proof['readjudication']['votes']==[41006,62548,62786,621] and proof['court']['invalidVotes']==2993 and proof['finalStats']['ballots_cast'] is None
print('Four candidates, 344 original stations, 13 opening towns, exact court/CEC official source objects; no lower-level allocation')

