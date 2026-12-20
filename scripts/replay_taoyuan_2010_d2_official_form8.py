#!/usr/bin/env python3
"""Compare official 2010-01-09 Taoyuan D2 Form 8 to the already archived 177-row replay."""
import argparse, hashlib, json, re, subprocess, unicodedata
from pathlib import Path
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument("pdf", type=Path)
args=parser.parse_args()
assert hashlib.sha256(args.pdf.read_bytes()).hexdigest()=="c5e1550eb18d6682a5ebfc2bbab2aece42719d075f31744b33069e6e16d0661e"
contest="by:legislative:2010-01-09:桃園县:2"
def norm(text):
    return unicodedata.normalize("NFKC","".join(text.split()))
archive=json.loads(Path("reports/research-handoffs/20261207-2010-byelection-505-returns-acceptance.json").read_bytes())
pages=subprocess.check_output(["pdftotext","-f","77","-l","82","-layout",str(args.pdf),"-"]).decode().split("\f")
pattern=re.compile(r"^\s*(.*?)\s+([0-9]{3})\s+((?:[0-9,]+\s+){10})[0-9.]+%\s*$")
fields=["vote_1","vote_2","vote_3","valid","invalid","cast","issued_not_cast","issued","unused","registered"]
original={}
for index,page in enumerate(pages,77):
    for line in page.splitlines():
        m=pattern.match(line)
        if not m: continue
        label,station,nums=m.groups()
        station=int(station)
        if not 1<=station<=177: continue
        assert station not in original,station
        original[station]=(index,norm(label),[int(x.replace(",","")) for x in nums.split()])
expected={row["station"]:row for row in archive["stations"] if row["contest_id"]==contest}
assert set(original)==set(expected)==set(range(1,178))
for station,(page,label,numbers) in original.items():
    row=expected[station]
    assert page==row["pdf_page"] and label.endswith(norm(row["village"])) and numbers==[row[field] for field in fields],station
print("177 official Form 8 rows, pages 77–82: identical station labels, candidate votes and controls.")
