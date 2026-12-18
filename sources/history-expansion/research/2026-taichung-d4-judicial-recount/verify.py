"""Python 3, xlrd and Poppler pdftotext.
python verify.py all.zip court.pdf [main-history.json] > evidence.json
For deterministic replay use the exact linked GitHub revision in HANDOFF.md.
"""
import hashlib,json,pathlib,re,subprocess,sys,zipfile
from collections import Counter,defaultdict
import xlrd
a,p=map(pathlib.Path,sys.argv[1:3])
def digest(b):return hashlib.sha256(b).hexdigest()
assert digest(a.read_bytes())=='29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d'
assert digest(p.read_bytes())=='432984f740a4eced0e66adf154da068cd7a58ebdb0471a66d375d88d17711d19'
z=zipfile.ZipFile(a); member,=[n for n in z.namelist() if '縣表3-2-66000' in n]; raw=z.read(member)
s=xlrd.open_workbook(file_contents=raw).sheet_by_name('第4選舉區')
assert '臺中市' in s.cell_value(0,0)
names={}
for val in s.row_values(2)[3:12]:
 k,n,_=val.split('\n');names[int(k)]=n
f=lambda x:int(x.replace(',',''))
keys=list(range(1,10))+['valid','invalid','cast','not_cast','issued','unused','registered']
district={}
subtotals={}; stations={}; groups=defaultdict(Counter); control=defaultdict(Counter)
for row in range(5,s.nrows):
 t,li,sta,*v=s.row_values(row)
 if not any(v):continue
 n=dict(zip(keys,map(f,v[:-1]),strict=True))
 assert sum(n[k] for k in names)==n['valid']
 assert n['valid']+n['invalid']==n['cast']<=n['registered']
 assert n['cast']+n['not_cast']==n['issued'] and n['issued']+n['unused']==n['registered']
 if t:
  assert not (li or sta) and t not in subtotals
  town=t;subtotals[town]=n;continue
 station=f(sta);assert station not in stations
 stations[station]=(town,li,row+1)
 groups[town,li].update(n);control[town].update(n)
assert set(stations)==set(range(428,588))
assert subtotals=={t:dict(v) for t,v in control.items()}
orig=Counter()
for v in control.values():orig.update(v)
pages=subprocess.check_output(['pdftotext','-layout',str(p),'-'],text=True).split('\f')
assert re.search(r'第\s*428\s*號至第\s*587\s*號',pages[0])
court={}; page_of={}; invalid=None
for page,txt in enumerate(pages,1):
 for k,n,v in re.findall(r'(\d+)\s*號候選人\s*(\S+?)(?:先生|女士)\s*[:：]\s*(\d+)\s*票',txt):
  k=int(k);assert k not in court and names[k]==n
  court[k]=int(v);page_of[k]=page
 m=re.search(r'無效票\s*[:：]\s*(\d+)\s*票',txt)
 if m: assert invalid is None;invalid=int(m.group(1));invalid_page=page
assert court.keys()==names.keys() and invalid_page==2
baseline=json.loads(pathlib.Path(sys.argv[3]).read_text()) if len(sys.argv)>3 else None
rows={int(r['number']):r for r in baseline['rows'] if r['level']=='district' and r['candidateId'].startswith('council:66000:04:')}
assert {k:r['votes'] for k,r in rows.items()}=={k:orig[k] for k in names}
assert sorted(names,key=orig.get)==sorted(names,key=court.get)
valid=sum(court.values())
assert orig['cast']==orig['valid']+orig['invalid']
assert valid+invalid <= orig['registered']
out=dict(electionDate='2026-11-28',office='council',electorate='regional',countyCode='66000',contestId='council:66000:04',
 taskId='research:recount:council:2026:66000:04',areas=sorted(subtotals),recountCompleted='2026-12-10',courtPublicationDate='2026-12-11',courtCase='115年度選聲字第1號',
 sources={'cec':{'url':'https://vote.cec.gov.tw/home/assets/all.zip','zipSha256':digest(a.read_bytes()),'workbook':member,'memberSha256':digest(raw),'sheet':s.name,'townSubtotalExcelRows':[6,48]},
 'court':{'url':'https://www.judicial.gov.tw/tw/dl-280296-d2f4bc81eb57409a81a5ba14933cbb98.html','sha256':digest(p.read_bytes()),'section':'三、重新計票結果；四、得票順序'},
 'main':{'ref':'e3c815cf37d0e1ef74c447db9e05a44b18cede09','path':'assets/history-2026.json'},'nccu':'unchecked_for_recount','taiwanVotes':'unchecked_for_recount'},
 candidates=[dict(candidateId=rows[k]['candidateId'],ballotNumber=k,nameOriginal=names[k],officialOpening=orig[k],courtRecount=court[k],delta=court[k]-orig[k],courtPdfPage=page_of[k]) for k in names],
 fourFields={'registered_voters':{'opening':orig['registered'],'recount':None},'ballots_cast':{'opening':orig['cast'],'recountPublished':None,'recountDerived':valid+invalid},'valid_votes':{'opening':orig['valid'],'recountPublished':None,'recountDerived':valid},'invalid_votes':{'opening':orig['invalid'],'recount':invalid,'courtPage':invalid_page}},
 originalPrecinctCoverage={'firstNumber':'0428','lastNumber':'0587','stations':len(stations),'printedVillageLabels':len(groups),'CECSubtotalsMatch':True},
 recountGranularity='district_only',recountPrecinctRowsAvailable=False,doNotApportionOrReplaceOpeningRows=True,rankingUnchanged=True)
print(json.dumps(out,ensure_ascii=False,indent=2)+'\n',end='')
