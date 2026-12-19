from pathlib import Path
from hashlib import sha256
from collections import Counter
from unicodedata import normalize
import json,re,gzip,subprocess
P=Path('ref')
def J(n):
 p=P/n;return json.loads(gzip.decompress(p.read_bytes()) if n.endswith('.gz') else p.read_bytes())
N=P/'nlsc-june-changes.pdf';x=subprocess.run(['pdftotext','-layout',str(N),'-'],check=True,capture_output=True).stdout.decode()
pages=[p for p in x.split('\f') if p.strip()];assert len(pages)==2
g=J('assets_village-geography.json');assert g['revisionRegister']['file']=='assets/village-history/changes-202511-202604.json'
F=['2024-president-regional-65000.json','2024-president-regional-64000.json','2026-mayor-regional-65000.json','2026-mayor-research-64000.json.gz']
def index(units,ks):
 a={(u[ks[0]],u[ks[1]]):u for u in units};assert len(a)==len(units)
 return a
old={'新北市':index(J(F[0])['units'],('townOfficial','nameOfficial')),'高雄市':index(J(F[1])['units'],('townOfficial','nameOfficial'))}
new={'新北市':index(J(F[2])['units'],('townOfficial','nameOfficial')),'高雄市':index(J(F[3]),('town','village'))}
rows=[]
for j,pg in enumerate(pages,1):
 chunks=re.split(r'(?m)^\s*(\d{1,2})\s+(?=新北市|高雄市)',pg)
 for ix,seg in zip(chunks[1::2],chunks[2::2],strict=True):
  m=re.search(r'^(新北市|高雄市)\s+.+?([\u2e80-\u9fff]+區)\s+[A-Za-z][A-Za-z -]+\s+([0-9]{8})\s*([\u2e80-\u9fff]+里)\s*.+?([0-9]{11})\s*(村里界[\u2e80-\u9fff、]+)\s*2026/06/24',seg,re.S)
  assert m,(ix,seg[:200])
  city,t,tc,rawn,vc,change=m.groups();n=normalize('NFKC',rawn);assert vc.startswith(tc)
  a=old[city].get((t,n));b=new[city].get((t,n))
  if b and b.get('referenceMapId'):assert b['referenceMapId']==vc,(ix,b)
  rec=dict(officialSeries='NLSC 2026年6月村里界异动清单',surveyRevisionDate='2026-06-24',publishedDate='2026-06-30',sourcePhysicalPage=j,sourceOfficialRow=int(ix),countyOfficial=city,townOfficial=t,townOfficialCode=tc,villageOfficial=n,villageRawPdf=rawn,villageOfficialCode=vc,publishedSurveyAction=change,existing2024PrecinctReportingUnit=a.get('id') if a else None,existing2026ReturnLocator=(b.get('id') or {'town':t,'village':n,'referenceMapId':b.get('referenceMapId')}) if b else None,exactLegalBoundaryGeometryVerified=False,individualLegalEffectiveDateVerified=False,comparability='survey_revision_do_not_assume_unchanged_geometry',canTransferVotes=False)
  rows.append(rec)
assert [r['sourceOfficialRow'] for r in rows]==list(range(1,61))
assert Counter(r['countyOfficial'] for r in rows)=={'新北市':25,'高雄市':35}
assert len({r['villageOfficialCode'] for r in rows})==60
out=Path('results-june');out.mkdir(exist_ok=True)
def W(f,y):(out/f).write_text(json.dumps(y,ensure_ascii=False,sort_keys=True,indent=2)+'\n')
W('official-survey-revision-register.json',rows)
S=dict(revisions=len(rows),oldElectionUnitMatched=sum(bool(r['existing2024PrecinctReportingUnit']) for r in rows),newReturnUnitMatched=sum(bool(r['existing2026ReturnLocator']) for r in rows),countyCounts=Counter(r['countyOfficial'] for r in rows),townCounts=Counter(r['townOfficial'] for r in rows),priorMainRevisionRegister=g['revisionRegister']['file'],sourcesSha256={f:sha256((P/f).read_bytes()).hexdigest() for f in [N.name,'assets_village-geography.json',*F]})
W('metrics.json',S);print({k:v for k,v in S.items() if k!='sourcesSha256'})
for r in rows:
 if not r['existing2024PrecinctReportingUnit'] or not r['existing2026ReturnLocator']: print(r['countyOfficial'],r['townOfficial'],r['villageOfficial'],bool(r['existing2024PrecinctReportingUnit']),bool(r['existing2026ReturnLocator']))
