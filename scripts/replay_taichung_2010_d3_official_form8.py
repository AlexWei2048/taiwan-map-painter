#!/usr/bin/env python3
"""Verify all 170 rows of official January 2010 original Taichung County D3 Form 8."""
import argparse, hashlib, json, re, subprocess, unicodedata
from pathlib import Path
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument("pdf",type=Path)
pdf=parser.parse_args().pdf
assert hashlib.sha256(pdf.read_bytes()).hexdigest()=="c230aad44e40869ab6197dd7b298bd9bc345a68711d266f9dbe60e7d987dc625"
contest="by:legislative:2010-01-09:台中县:3"
def norm(x): return unicodedata.normalize("NFKC","".join(x.split()))
archive=json.loads(Path("reports/research-handoffs/20261207-2010-byelection-505-returns-acceptance.json").read_bytes())
pages=subprocess.check_output(["pdftotext","-f","1","-l","8","-layout",str(pdf),"-"]).decode().split("\f")
pattern=re.compile(r"^\s*(.*?)\s+([0-9]{3})\s+((?:[0-9,]+\s+){9})[0-9.]+%\s*$")
fields=["vote_1","vote_2","valid","invalid","cast","issued_not_cast","issued","unused","registered"]
original={}
for p,page in enumerate(pages,1):
    for line in page.splitlines():
        m=pattern.match(line)
        if not m: continue
        label,station,nums=m.groups()
        station=int(station)
        if not 1<=station<=170: continue
        assert station not in original,station
        original[station]=(p,norm(label),[int(x.replace(",","")) for x in nums.split()])
expected={r["station"]:r for r in archive["stations"] if r["contest_id"]==contest}
assert set(original)==set(expected)==set(range(1,171))
for k,(p,label,nums) in original.items():
    r=expected[k]
    assert p==r["pdf_page"] and label.endswith(norm(r["village"])) and nums==[r[f] for f in fields],k
print("170 official Form 8 rows, pages 1–8: identical station labels, candidate votes and controls.")
