import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys

folder = Path(__file__).resolve().parent
root = folder.parents[3]
e = json.loads((folder/'evidence.json').read_text())
data = json.loads((root/'assets/history-2026.json').read_text())
notices = json.loads((root/'assets/history-2026-winner-notices.json').read_text())['winnerNotices']
winners = next(n for n in notices if n['office']=='council' and n['county']=='台北市')['winners']
assert len(e['rows']) == 2
for r in e['rows']:
    actual = next(x for x in data['candidacies'] if x['candidate_id']==r['candidateId'])
    notice = next(x for x in winners if x['candidateId']==r['candidateId'])
    assert actual['contest_id']==r['contestId']
    assert int(actual['ballot_number'])==r['ballot_number']
    assert actual['candidate_name_official']==r['recommendedOfficialDisplay']==r['gazette']==r['candidateNoticeText']==r['companionText']==notice['name']
    assert r['signedImageVisualReading']!=r['recommendedOfficialDisplay']
    assert (r['votes'],r['gender'],r['initiallyElected'])==(actual['votes'],actual['gender'],actual['elected_official'])
    assert notice['page']==r['signedPdfPage'] and notice['votes']==r['votes']
if len(sys.argv)>1:
    p = Path(sys.argv[1])
    for s in e['sources']:
        assert hashlib.sha256((p/s['file']).read_bytes()).hexdigest()==s['sha256'],s['file']
    def pdftext(name,pageno):
        content=subprocess.check_output(['pdftotext','-f',str(pageno),'-l',str(pageno),'-layout',str(p/name),'-'],text=True)
        return re.sub(r'\s+','',content)
    for r,n in zip(e['rows'],[2,8],strict=True):
        assert r['recommendedOfficialDisplay'] in pdftext('city.pdf',r['signedPdfPage'])
        assert r['recommendedOfficialDisplay'] in pdftext('candidate.pdf',1)
        assert r['recommendedOfficialDisplay'] in pdftext(f'g{n}.pdf',1)
    missing=e['otherChecks'][0]
    if (p/'ta1.pdf').exists():
        assert hashlib.sha256((p/'ta1.pdf').read_bytes()).hexdigest()==missing['sha256']
print('Two precise name variants adjudicated for display; five PDFs verified with optional inputs.')
