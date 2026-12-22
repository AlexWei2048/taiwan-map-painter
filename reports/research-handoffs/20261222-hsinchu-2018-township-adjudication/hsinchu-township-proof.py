import csv,hashlib,json,re,sys
from pathlib import Path
base,rawroot,results=map(Path,sys.argv[1:4]);sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
s=json.loads((results/'township-regional.json').read_text());assert s['totals']=={'units':192,'votes':537,'stats':768,'combined':0,'formalChecks':89}
rows=s['rows'];m=json.loads((base/'assets/village-elections/2018-mayor-regional/10004.json').read_text())
towns={u['townOfficial']:u['town'] for u in m['units']}
raw={(u['town'],u['nameOfficial'],n):v for u in rows for n,v in u['votes'].items()}
tv={(towns[u['鄉鎮市區']],u['村里'],u['號次']):int(u['得票數']) for u in csv.DictReader(open('tv-hsinchu-township.csv',encoding='utf-8-sig'))};assert tv==raw and len(raw)==537
u=[u for u in rows if u['nameOfficial']=='東安里' and u['townCode']=='10004040'];assert len(u)==1;u=u[0];assert list(u['votes'].values())==[803,1217,123] and u['stats']==[3489,2221,2143,78]
p={}
for r in csv.reader((rawroot/'縣市鄉鎮市長/elctks.csv').open(encoding='utf-8-sig')):
 r=[x.lstrip("'") for x in r]
 if len(r)>7 and all(x.isdigit() for x in r[:6]) and tuple(map(int,r[:4]))==(10,4,0,40) and int(r[5]) in (216,217,218):p.setdefault(r[5],{})[r[6]]=int(r[7])
assert p=={'216':{'1':217,'2':434,'3':54},'217':{'1':273,'2':341,'3':31},'218':{'1':313,'2':442,'3':38}}
assert [sum(v[str(i)] for v in p.values()) for i in range(1,4)]==[803,1217,123]
q=[x for x in rows if x['townCode']=='10004040'];assert len(q)==21
total=[sum(x['votes'][str(i)] for x in q) for i in range(1,4)];assert total==[6930,8782,883]
check=json.load(open('form4-hsinchu-crosscheck.json'))['township-regional']
assert check=={'rows':192,'exactVotes':534,'exactStats':768,'missing':[],'differences':[[['00','10004040','東安里'],[803,1217,123],[1020,1000,123],[48]]]}
for f,h in [('hsinchu-form4.pdf','e7922a657da82a14cdde653550f4b7d025b708b9141c769dfa7f4f965de4384d'),('hsinchu-form3.pdf','6e6a58889a43a489787ab8122ca5e9ba3d587f07b973560e9c9acc72f73be27c'),('hsinchu-form2.pdf','2d48001fc96a68024d32e2ea0105cf096284ee2ce3b60b93789eac44da4e75f1'),('hsinchu-winner.pdf','5e48f72f928103fdc4c776dc3a79dbaf642a4e6d078ebf44d66e715380542e6e'),('nccu-2018-township.pdf','f1b6bb647e13f4512b499708e1004368e12231d1eeb1e3cbbea21a14c273973b')]:assert sha(f)==h
d={'schemaVersion':1,'countyCode':'10004','office':'township','electionDate':'2018-11-24','ballot':'regional','scope':{'unitId':u['id'],'townCode':'10004040','nameOfficial':'東安里','precinct':'0216'},'earlyPrinted':{'form2URL':'https://web.cec.gov.tw/api/file/d4da770e-7aa0-4c48-8cdc-d1408897c586.pdf','form2SHA256':sha('hsinchu-form2.pdf'),'form2Page':22,'form3URL':'https://web.cec.gov.tw/api/file/3e1372c8-526b-4b74-8fe6-c6bd91df1cdc.pdf','form3SHA256':sha('hsinchu-form3.pdf'),'form3Page':87,'form4URL':'https://web.cec.gov.tw/api/file/acdfcc86-e48a-4626-a358-92528c9fef50.pdf','form4SHA256':sha('hsinchu-form4.pdf'),'form4Page':48,'printDate':'2018-11-25','precinctVotes':[434,217,54],'villageVotes':[1020,1000,123],'townVotes':[7147,8565,883]},'electronic':{'archiveSHA256':'84740535b1f4a9a8fec8ebfe8f7577889837b7639cd7f5e40ef8826c6ab2f69a','precinctVotes':[217,434,54],'villageVotes':[803,1217,123],'villageStatistics':[3489,2221,2143,78],'townVotes':total,'townStatistics':[23897,17318,16595,723]},'notice':{'url':'https://web.cec.gov.tw/api/file/44be32f6-9acb-4d20-8574-958c07ec1780.pdf','sha256':sha('hsinchu-winner.pdf'),'page':1,'date':'2018-11-30','number':'竹縣選一字第1073150293號','winner':'劉德樑','winnerVotes':8782},'nccu':{'url':'https://vote.nccu.edu.tw/cec/H2018005.PDF','sha256':sha('nccu-2018-township.pdf'),'page':2,'scope':'關西鎮政黨合計','KMT':8782,'independent':7813,'validVotes':16595},'taiwanVotes':{'url':'https://www.taiwanvotes.tw/data/csv/%E9%84%89%E9%8E%AE%E5%B8%82%E9%95%B7_2018_%E6%96%B0%E7%AB%B9%E7%B8%A3.csv?v=20261215012911','sha256':sha('tv-hsinchu-township.csv'),'sameSourceFamilyAsCEC':True,'exactVoteCells':537},'comparisons':{'otherPrintedVoteCellsExact':535,'printedStatsExact':768,'higherChecks':89},'courtRecountCertified':False,'decision':'11月30日盖章正式当选人公告8782，与现版电子原件和政大政党合计吻合；台湾Votes全县逐格同源相符，0216所纸本1/2号217票差为两版原件直接可定位的异值。采用现版官方电子原件直接给出的原单位票值及统计，保留早印，不推票，不称法院验票。'}
Path('hsinchu-township-evidence.json').write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
print('537/537 TaiwanVotes, 535/537 earlier paper candidate cells, 768/768 early stats; winner p1 and NCCU later controls match')
