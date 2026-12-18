#!/usr/bin/env python3
"""Check a manual re-read of the 2019-11-12 signed notice and published 2020 return labels."""
from collections import Counter
import hashlib
import json
from pathlib import Path
import sys

verify = Path(__file__).resolve()
root = verify.parents[4]
notice = json.loads(verify.with_name('official-notice-neighborhood-review.json').read_text())
original = Path(sys.argv[1])
assert hashlib.sha256(original.read_bytes()).hexdigest() == notice['notice']['sha256']
regional = json.loads((root/'assets/historical-election-returns/2020-penghu-legislative-regional.json').read_text())
summary = notice['summary']
stations = notice['stations']
assert [int(row['station']) for row in stations] == list(range(1, 120))
assert len(regional['rows']) == 119
published = {r['station']: (r['town'],r['villageLabelAsPrinted']) for r in regional['rows']}
keys = set()
all_ranges = 0
for r in stations:
    assert published[r['station']] == (r['town'],r['returnsVillageLabel'])
    assert r['noticeVillageLabel']==r['returnsVillageLabel']
    for lo, hi in r['neighborRanges']:
        assert isinstance(lo,int) and isinstance(hi,int) and 0 < lo <= hi
        all_ranges += hi-lo+1
        for n in range(lo, hi+1):
            k = (r['town'],r['noticeVillageLabel'],n)
            assert k not in keys, k
            keys.add(k)
assert Counter(r['status'] for r in stations) == {'original-notice-and-return-label-agree':119}
assert {r['station']:r['neighborRanges'] for r in stations if 'replacesEarlierTranscription' in r} == {
    '0054':[[1,6]], '0065':[[1,6]], '0067':[[1,6]], '0082':[[1,6]], '0091':[[1,6]], '0118':[[1,10]]
}
assert all_ranges == summary['expandedNeighborNumbers'] == 1402
assert len(keys) == summary['expandedUniqueNoticeVillageNeighborKeys'] == 1402
row49=stations[48]
assert row49['station']=='0049' and row49['noticeVillageLabel']=='嵵裡里' and row49['neighborRanges']==[[1,15]]
from subprocess import check_output
import re
for k in ('president','regional'):
    ref=row49['labelRecovery']['ballotReturns'][k]
    path=original.with_name(k+'.pdf')
    assert hashlib.sha256(path.read_bytes()).hexdigest()==ref['sha256']
    page=check_output(['pdftotext','-f','2','-l','2','-layout',str(path),'-'],text=True)
    assert len(re.findall(r'^\s*49\s+嵵裡里\s+',page,re.M))==1, k
print('119 notice rows, 6 corrected ranges, 1402 matched village-neighbor keys; station 0049 confirmed')
