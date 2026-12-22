import csv,collections as C,json,re,hashlib,unicodedata,sys
from pathlib import Path
from html.parser import HTMLParser
root=Path(sys.argv[1]); formal=Path(sys.argv[2])
r=json.loads((root/'65000-council-regional.json').read_text());e=json.loads((root/'evidence.json').read_text())
base=json.loads((formal/'assets/village-elections/2018-mayor-regional/65000.json').read_text())
towns={u['townOfficial']:u['town'] for u in base['units']}
raw={(u['town'],u['nameOfficial'],u['district'],n):v for u in r['rows'] for n,v in u['votes'].items()}
vs={}
for x in csv.DictReader(open('taiwanvotes-nt-regional.csv',encoding='utf-8-sig')):
 d=re.search(r'第(\d+)選區',x['選區'])[1].zfill(2);k=(towns[x['鄉鎮市區']],x['村里'],d,x['號次']);assert k not in vs;vs[k]=int(x['得票數'])
assert raw==vs and len(vs)==13301
class H(HTMLParser):
 def __init__(self):super().__init__();self.rows=[];self.row=[];self.cell='';self.on=False
 def handle_starttag(self,t,attrs):
  if t=='tr':self.row=[]
  if t in ('td','th'):self.cell='';self.on=True
 def handle_data(self,d):
  if self.on:self.cell+=d
 def handle_endtag(self,t):
  if t in ('td','th') and self.on:self.row.append(self.cell.strip());self.on=False
  if t=='tr' and self.row:self.rows.append(self.row)
h=H();h.feed(Path('nccu-wang.html').read_bytes().decode('cp950',errors='replace'))
ns={row[0].removeprefix('新北市第四選區板橋區'):int(row[3]) for row in h.rows if len(row)==5 and row[0].startswith('新北市第四選區板橋區') and row[1]=='王淑慧' and row[2]=='18'}
by={u['nameOfficial']:u for u in r['rows'] if u['district']=='04'}
assert len(ns)==len(by)
# Explicit name glyph comparison only, no geography inference.
if '公館里' in ns and '公舘里' in by:ns['公舘里']=ns.pop('公館里')
assert set(ns)==set(by),(set(ns)-set(by),set(by)-set(ns))
assert all(ns[k]==v['votes']['18'] for k,v in by.items())
target=by['黃石里'];assert target['votes']['18']==52 and target['stats']==[868,570,562,8]
d=e['form4']['newtaipei']['council-regional'];assert not d['missing'] and d['exactVotes']==13283 and d['exactStats']==4124 and len(d['differences'])==2
p1,p2=d['differences'];assert p1[0]==p2[0]==['04','65000010','黃石里'] and p1[1][-1]==52 and p1[2][-1]==8 and p1[1][:-1]==p1[2][:-1] and p2[1]==[868,570,562,8] and p2[2]==[868,526,518,8]
w=sum(ns.values());assert w==16532 and w-44==16488
stats=[sum(u['stats'][a] for u in by.values()) for a in range(4)];assert stats==[443963,291573,283284,8289]
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
assert sha('winner.pdf')=='41d32ecf7fe1577ecf3a6e1deb50de9375427b039e6fccf789bf4e28ec4d649b'
assert sha('form2.pdf')=='11f83b13b58f2d4e8fa884c62e13b8aecbe2e7a67190df1fd2f71bc443a5ac12'
p=dict(schemaVersion=1,electionDate='2018-11-24',office='council',ballot='regional',countyCode='65000',scope={'district':'04','townCode':'65000010','village':'黃石里','pollingStation':'0897','ballotNumber':'18','candidate':'王淑慧'},earlyPrinted={'printDate':'2018-11-25 03:21:44','form2URL':'https://web.cec.gov.tw/api/file/9124cab6-023e-4cce-8ec1-a41db59fe45f.pdf','form2SHA256':sha('form2.pdf'),'pages':[8,9],'form4SHA256':e['originals']['newtaipei.pdf'],'form3SHA256':e['originals']['newtaipei-form3.pdf'],'form4Pages':[63,64],'form3Pages':[147,148],'villageVotes':8,'villageStatistics':p2[2],'districtVotes':16488,'districtStatistics':[443963,291529,283240,8289]},publishedElectronic={'archiveSHA256':e['originals']['official.zip'],'villageVotes':52,'villageStatistics':target['stats'],'districtVotes':w,'districtStatistics':stats},formalNotice={'url':'https://web.cec.gov.tw/api/file/9062beb4-8b85-4194-b006-4659c869c469.pdf','sha256':sha('winner.pdf'),'date':'2018-11-30','number':'中選務字第1073150509號','physicalPages':[1,5],'districtVotes':16532,'elected':True},nccu={'url':'https://vote.nccu.edu.tw/cec/vote32.asp?pass1=M%3A89%40I%3E%3D%3E%3D8%3C9%40%3E%3D898888','sha256':sha('nccu-wang.html'),'districtVillageRowsExact':len(ns),'districtVotes':w,'villageVotes':52},taiwanVotes={'url':'https://www.taiwanvotes.tw/data/csv/%E7%B8%A3%E5%B8%82%E8%AD%B0%E5%93%A1_2018_%E6%96%B0%E5%8C%97%E5%B8%82.csv?v=20261215012911','sha256':sha('taiwanvotes-nt-regional.csv'),'sameSourceFamilyAsCEC':True,'exactCandidateVoteCells':len(vs),'villageVotes':52},decision='采用官方电子原档直接发表的村里票与四统计；仅这一村里的一号次票及两统计异于较早原印，后日期正式当选公告明确采用16532，与政大独立公开的全板桥号次18村里表、权威电子原档、同源台湾Votes完整票格吻合。原始差值和来源保留。不能判定为法院验票。',courtRecountCertified=False)
p['scope']['unitId']='65:000:04:010:0004'
p['earlyPrinted']['form3URL']='https://web.cec.gov.tw/api/file/d3372b13-eeaa-4b47-a4bb-1fce2cc83c68.pdf'
p['earlyPrinted']['form4URL']='https://web.cec.gov.tw/api/file/c6d67969-46f1-40da-8bcd-f00a06f86359.pdf'
p['earlyPrinted']['fullVillageVotes']=p1[2];p['publishedElectronic']['fullVillageVotes']=p1[1]
p['comparisons']={'paperOriginalRows':1032,'differentRows':1,'otherVoteCellsExact':13300,'otherStatisticCellsExact':4126,'higherControlsExact':474}
Path('correction-evidence.json').write_text(json.dumps(p,ensure_ascii=False,indent=2)+'\n');print('NCCU exact',len(ns),'district total',w,'all 13,301 TaiwanVotes exact; official notice p1/5 independently visually read')
