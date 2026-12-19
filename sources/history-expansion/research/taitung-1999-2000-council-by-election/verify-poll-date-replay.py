#!/usr/bin/env python3
"""Replay the poll-date reference; no result or count is inferred."""
from pathlib import Path
import hashlib, json, re, subprocess
parent = Path(__file__).resolve().parent
record = json.loads((parent / '2000-d10-poll-date-replay.json').read_text(encoding='utf-8'))
pdf = parent / 'raw' / 'cec-meeting-271.pdf'
raw = pdf.read_bytes()
assert len(raw) == record['source']['bytes']
assert hashlib.sha256(raw).hexdigest() == record['source']['sha256']
page = subprocess.check_output(['pdftotext', '-layout', '-f', '2', '-l', '2', str(pdf), '-'], text=True)
flat = re.sub(r'\s+', '', page)
assert '台東縣議會第十四屆議員第十選舉區缺額補選訂於本（89）年4月8日' in flat
assert record['records'] == {'alreadyRecordedPollDate': '2000-04-08', 'elected': None, 'candidateVotes': None}
print('CEC meeting 271 PDF page 2: term 14 district 10 poll date replayed; no result asserted')
