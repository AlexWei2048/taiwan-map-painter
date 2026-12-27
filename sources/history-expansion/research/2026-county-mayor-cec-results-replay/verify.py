import json,zipfile,xml.etree.ElementTree as E,re,hashlib,collections,pathlib
from html.parser import HTMLParser
from decimal import Decimal,ROUND_HALF_UP
BASE='https://vote.cec.gov.tw/2026-local/zh-TW/'
s=json.load(open('history-2026.json'));ds={x['contest_id']:x for x in s['contests'] if x['election_id']=='2026-mayor'};cs={k:[c for c in s['candidacies'] if c['contest_id']==k] for k in ds}
ns={'a':'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
def rows(file):
 x=zipfile.ZipFile(file).read('xl/worksheets/sheet1.xml');return [[c.findtext('a:v',namespaces=ns) for c in r] for r in E.fromstring(x).findall('.//a:row',ns)],hashlib.sha256(x).hexdigest()
def sha(file):return hashlib.sha256(open(file,'rb').read()).hexdigest()
class Parser(HTMLParser):
 def __init__(self):super().__init__();self.rows=[];self.body=False;self.tr=None;self.cell=None
 def handle_starttag(self,tag,attrs):
  if tag=='tbody':self.body=True
  if self.body and tag=='tr':self.tr=[]
  if self.tr is not None and tag=='td':self.cell=[]
 def handle_data(self,t):
  if self.cell is not None:self.cell.append(t)
 def handle_endtag(self,tag):
  if tag=='td' and self.cell is not None:self.tr.append(''.join(self.cell).strip());self.cell=None
  elif tag=='tr' and self.tr is not None:self.rows.append(self.tr);self.tr=None
  elif tag=='tbody':self.body=False
def parse(f):
 p=Parser();p.feed(open(f).read());return p.rows
def number(x):return int(x.replace(',',''))
mp={'無黨籍及未經政黨推薦':'无党籍','無':'无党籍','民主進步黨':'民主进步党','中國國民黨':'中国国民党','台灣民眾黨':'台湾民众党','台聯黨':'台联党','台灣團結聯盟':'台湾团结联盟','時代力量':'时代力量','新黨':'新党','親民黨':'亲民党','台灣基進':'台湾基进','台灣工黨':'台湾工党','台灣麻將最大黨':'台湾麻将最大党','臺灣SoR無法黨':'台湾SoR无法党','三勢團結促進聯盟':'三势团结促进联盟','司法正義黨':'司法正义党','司法改革黨':'司法改革党'}
norm={'宜蘭縣':'宜兰县','新竹縣':'新竹县','苗栗縣':'苗栗县','彰化縣':'彰化县','南投縣':'南投县','雲林縣':'云林县','嘉義縣':'嘉义县','屏東縣':'屏东县','臺東縣':'台东县','花蓮縣':'花莲县','澎湖縣':'澎湖县','連江縣':'连江县','金門縣':'金门县','基隆市':'基隆市','新竹市':'新竹市','嘉義市':'嘉义市','臺北市':'台北市','新北市':'新北市','桃園市':'桃园市','臺中市':'台中市','臺南市':'台南市','高雄市':'高雄市'}
a,ax=rows('mayor.xlsx');b,bx=rows('mayor-profiles-counties.xlsx')
mc,mx=rows('metro.xlsx');mpf,mpx=rows('metro-profiles.xlsx');xrows={};profiles={}
for i,r in enumerate(a[1:],2):xrows.setdefault(norm[r[0]],[]).append((i,r))
for i,r in enumerate(b[2:],3):profiles[norm[r[0]]]=(i,r)
for i,r in enumerate(mc[1:],2):xrows.setdefault(norm[r[0]],[]).append((i,r))
for i,r in enumerate(mpf[2:],3):profiles[norm[r[0]]]=(i,r)
assert len(xrows)==len(profiles)==len(ds)==22 and sum(len(v) for v in xrows.values())==81
winner={norm[county]:(name,gender,mp[party],number(vote)) for county,name,gender,_,party,vote in re.findall(r'(\S+[縣市])\s+(\S+)\s+([男女])\s+(\d+\.\d+\.\d+)\s+(\S+)\s+([\d,]+)',open('winners.txt').read()) if county in norm}
assert len(winner)==22
scopes=[]
for id,d in ds.items():
 code=id[6:];county=d['county_name'];tc=f'TC-{code}.html';sc=f'SC-{code}.html';tcs=parse(tc);scs=parse(sc)
 assert len(tcs)==len(cs[id])
 tmap={int(r[1]):r for r in tcs}
 expected=[]
 for index,r in xrows[county]:
  area,name,ballot,gender,_,party,votes,rate,elected,inc=r
  n=int(ballot);v=number(votes);won=elected.strip()=='*';inc=inc=='是';c=next(x for x in cs[id] if int(x['ballot_number'])==n)
  tcrow=tmap[n];assert (tcrow[2],tcrow[3],number(tcrow[4]),Decimal(tcrow[5]),tcrow[6],bool(tcrow[0]))==(name,gender,v,Decimal(rate.rstrip('%')),party,won),(code,r,tcrow)
  assert (c['candidate_name_official'],c['gender'],c['party_name_official'],c['votes'],c['elected_official'],c['incumbent_at_election'])==(name,gender,mp[party],v,won,inc),(county,r,c)
  assert Decimal(rate[:-1])==(Decimal(v)*100/Decimal(d['valid_votes'])).quantize(Decimal('0.01'),rounding=ROUND_HALF_UP)
  expected.append(dict(candidacyId=c['candidacy_id'],contestId=id,ballot=n,name=name,gender=gender,party=mp[party],originalParty=party,votes=v,rate=rate,elected=won,incumbent=inc,workbookRow=index,originalTCRow=n))
  # Preserve the exact official glyph and the project's independently documented display name.
  if c['candidacy_id']=='mayor:63000:004':
   assert name=='蕭文乾' and c['candidate_name']=='萧文乾'
   expected[-1]['displayName']='萧文乾'
 pr,prof=profiles[county];stats=[number(prof[j]) for j in [2,9,10,11]];fs=['registered_voters','ballots_cast','valid_votes','invalid_votes']
 assert stats==[d[f] for f in fs]==[number(v) for v in scs[0][1:5]]
 if code=='65000':assert d.get('turnout_source') is None
 elif code=='64000':assert d['turnout_source']['url']=='https://web.cec.gov.tw/api/file/643e3894-b35e-408a-bceb-1b127bcdcdb0.pdf' and stats==[2307917,1484602,1464871,19731] and sha('kaohsiung-old-table8.pdf')=='20756234220a7c04848b9054159cd8757dbf037aa566bfb1fe534915495589c3'
 else:assert sha(sc)==d['turnout_source']['sha256']
 wins=[r for r in expected if r['elected']];assert len(wins)==1
 assert tuple(wins[0][k] for k in ['name','gender','party','votes'])==winner[county]
 assert sum(x['votes'] for x in expected)==stats[2] and stats[1]==stats[2]+stats[3] and stats[0]>=stats[1]
 # geographical original four statistic row comparisons, withheld from source promotion in this scope unless separately fully verified
 towns={r[0]:[number(v) for v in r[1:5]] for r in scs[1:]}
 assert all(sum(v[i] for v in towns.values())==stats[i] for i in range(4))
 scopes.append({'county':county,'contestId':id,'candidates':expected,'stats':dict(zip(fs,stats)),'profileWorkbookRow':pr,'seats':1,'tc':{'url':BASE+'TC/'+code+'000000000000.html','sha256':sha(tc),'filename':tc},'sc':{'url':BASE+'SC/'+code+'000000000000.html','sha256':sha(sc),'filename':sc},'townStatsOriginalCount':len(towns),'winnerNoticePhysicalPage':1 if int(code)>=63000 else 2,'exportGroup':'metro' if int(code)>=63000 else 'county','priorTurnoutSource':d.get('turnout_source'),'sourceVerificationEligible':code not in ('10009','10015')})
eligible=[s for s in scopes if s['sourceVerificationEligible']]
assert len(eligible)==20 and sum(len(x['candidates']) for x in eligible)==73
# Recounts expressly excluded from initial evidence promotion. They are included as original evidence only, and remain governed by final runtime.
out={'schemaVersion':1,'year':2026,'office':'mayor','pollingDate':'2026-11-28','candidateExport':{'url':'https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=000&dataLevel=C&dataType=tickets&deptCode=000&legisId=00&liCode=0000&prvCode=00&subjectId=C2&themeId=a6c6cd25c412b6f615fd67cf86a33ca1&typeId=ELC','sha256':sha('mayor.xlsx'),'sheetXmlSha256':ax,'rows':58,'filename':'candidate-results-20261227.xlsx'},'profileExport':{'url':'https://db.cec.gov.tw/ElecTable/Election/ElecProfiles?areaCode=00&cityCode=000&dataLevel=C&dataType=profiles&deptCode=000&legisId=00&liCode=0000&prvCode=00&subjectId=C2&themeId=a6c6cd25c412b6f615fd67cf86a33ca1&typeId=ELC','sha256':sha('mayor-profiles-counties.xlsx'),'sheetXmlSha256':bx,'rows':16,'filename':'county-profiles-20261227.xlsx'},'winningNotice':{'url':'https://web.cec.gov.tw/api/file/75e342d7-567e-48b9-bf11-bf9bf690df09.pdf','sha256':sha('winner.pdf'),'document':'中选务字第1153150417号','pages':[1,2]},'primarySourceReview':{'CEC':'record:官方11/28开票、12/4时点概况、12/27实际导出、12/4正式当选公告逐县逐人核对。','NCCU':'未检得本场可直接独立复核的2026逐人数据，不等于无记录','TaiwanVotes':'未检得本场可直接独立复核的2026逐人数据，不等于无记录','adjudication':'只认证20个无重计差异县市级候选结果及上级四项统计；云林及花莲旧数据库导出仍初开，保留但不认证最终数据、不逆推缺失下级。乡镇地理及边界另核。新北正式资产原无turnout_source，本次SC及DB统计直接对齐；高雄既有地方县表8-1原图独立复核，不覆盖原来源。'},'scopes':scopes}
# preserve all original HTML locally in reproducible ZIP (deterministic timestamp)
with zipfile.ZipFile('initial-tc-sc-20261227.zip','w',compression=zipfile.ZIP_DEFLATED) as z:
 for x in sorted(pathlib.Path('.').glob('??-*.html')):
  if x.name[:2] in ['TC','SC']:z.writestr(zipfile.ZipInfo(x.name,date_time=(2026,12,27,0,0,0)),x.read_bytes(),compress_type=zipfile.ZIP_DEFLATED)
out['originalArchive']={'filename':'initial-tc-sc-20261227.zip','sha256':sha('initial-tc-sc-20261227.zip'),'files':44}
out['metroCandidateExport']={'url':'https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=000&dataLevel=C&dataType=tickets&deptCode=000&legisId=00&liCode=0000&prvCode=00&subjectId=C1&themeId=30c6d409ffd4adbb8c006ce93b1527a1&typeId=ELC','sha256':sha('metro.xlsx'),'sheetXmlSha256':mx,'rows':23,'filename':'metro-candidate-results-20261227.xlsx'}
out['metroProfileExport']={'url':'https://db.cec.gov.tw/ElecTable/Election/ElecProfiles?areaCode=00&cityCode=000&dataLevel=C&dataType=profiles&deptCode=000&legisId=00&liCode=0000&prvCode=00&subjectId=C1&themeId=30c6d409ffd4adbb8c006ce93b1527a1&typeId=ELC','sha256':sha('metro-profiles.xlsx'),'sheetXmlSha256':mpx,'rows':6,'filename':'metro-profiles-20261227.xlsx'}
out['kaohsiungPriorOriginal']={'url':'https://web.cec.gov.tw/api/file/643e3894-b35e-408a-bceb-1b127bcdcdb0.pdf','sha256':sha('kaohsiung-old-table8.pdf'),'page':1,'table':'縣表8-1','imageReviewed':True,'stats':[2307917,1484602,1464871,19731]}
open('all-mayor-proof.json','w').write(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
print('eligible',len(eligible),sum(len(x['candidates']) for x in eligible),'stats',sum(4 for x in eligible),'excluded',[(x['county'],x['stats']) for x in scopes if not x['sourceVerificationEligible']])
print(sha('all-mayor-proof.json'),out['originalArchive'],out['profileExport'])
