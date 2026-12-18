"""Review-only scope correction, two ballot-specific lookups; not an import patch."""
import hashlib,json,re,runpy,sys
from pathlib import Path
from unittest.mock import patch
here=Path(__file__).resolve().parent
root,base=Path(sys.argv[1]),sys.argv[2]
def sha(buf):return hashlib.sha256(buf).hexdigest()
sources=json.loads((here/'sources.json').read_bytes())
files={a['url']:root/k for k,a in sources.items() if 'sha256' in a}
def local(url,**kwargs):
    return files[url].open('rb')
# Reuse the original verifier only with exact previously pinned local archive bytes.
with patch('urllib.request.urlopen',new=local),patch('builtins.print',new=lambda *args,**kwargs:None):
    runpy.run_path(str(here/'verify.py'),run_name='__main__')
o=json.loads((here/'scope-correction.json').read_bytes())
assert (o['precinct'],o['county_code'],o['notice_date'])==('0444','10013','2026-11-03')
assert o['before']['village']=='德榮村' and o['after']['village']=='赤山村'
assert o['before']['neighborhoods']==o['after']['neighborhoods']==list(range(11,19))
urls={}
snapshots={}
pins={'01':'8e166e4c89af242297b9fe4b69d41d5d6d6b664f7bd97429035b82cf613ebef0',
      '02':'cc0b37c501131c8e7908d49e87ccf865569d8ecc58952feaad6bb1b8a6c3a6c5',
      '03':'3788eb0e53f1fe50685d504006ec0924aa0f1866da1d77dfb47fd3a8056f31ce'}
for kind,ballot in [('01','ordinary'),('02','mountain'),('03','plains')]:
    p=root/(kind+'.json'); b=p.read_bytes(); assert sha(b)==pins[kind]
    out=[]
    for dep in json.loads(b)['depts']:
        for li in dep['lis']:
            for st in li['tboxs']:
                if st.get('tboxNo')!='0444':continue
                out.append(dict(townCecCode=dep['deptCode'],villageCecCode=li['liCode'],village=li['liName'],
                    scope=re.sub('<[^>]*>','',st.get('ScopeLiName') or ''),
                    neighborsPrinted=re.sub('<[^>]*>','',st.get('neighbor') or '')))
    assert out==[dict(townCecCode='120',villageCecCode='010',village='赤山村',scope='赤山村',neighborsPrinted='11-18')]
    snapshots[ballot]=out[0]
    if ballot!='ordinary': assert snapshots[ballot]==snapshots['ordinary']
    urls[ballot]=dict(url=f'https://info.cec.gov.tw/vote2026/static/json/tbox/10013/{kind}10013.json',sha256=pins[kind])
rows=[]
for bl,c in zip(('plains','mountain'),o['checks'],strict=True):
    rows.append(dict(taskId=f'village:2026-council-{bl}:10013',station='0444',ballot=bl,contestId=c['contest_id'],
        coverage='explicit_partial_village_neighborhoods',before=o['before'],scopeAfter=o['after'],
        ordinaryScopeUnchanged=True,officialScopeLocator=dict(pdfPhysicalPage=1,station='0444',entry='更正後'),
        countControlOnly=c,publicQuery=snapshots[bl],newVotes=0,allocationProposed=False,exactBoundaryProposed=False))
print(json.dumps(dict(base=base,nature='scope_review_not_production_import',countyCode='10013',electionDate=o['election_date'],records=rows,
 geographicEvidence=sources,onlineSourceURLs=urls,comparisonWith869='The two indigenous source digests equal #869 pinned snapshots; no new cross-station move is implied.',
 decision='11/3 公告与已核平地、山地末表和专属查询同范围；仅两条同所部分村别证据。不把赤山村整村或常规票作为替代，不分票、不改正式记录。'),ensure_ascii=False,sort_keys=True,indent=2))
