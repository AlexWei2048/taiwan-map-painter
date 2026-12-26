#!/usr/bin/env python3
"""Check the pinned meeting page and the identified pre-existing contest."""
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

here = Path(__file__).resolve().parent
v = json.loads((here / "evidence.json").read_text())
pdf = Path(sys.argv[1])
assert hashlib.sha256(pdf.read_bytes()).hexdigest() == v["source"]["sha256"]
page = subprocess.check_output(["pdftotext","-f","2","-l","2","-layout",str(pdf),"-"], text=True)
p = re.sub(r"\s+","",page)
assert "台灣省屏東縣議會第十三屆議員第十六選舉區缺額補選當選人名單公告" in p
assert "補選經於86年1月19日（星期日）舉行投票" in p
assert "委員會並於86年1月26日公告當選人名單在案" in p
def walk(root):
    if isinstance(root,dict):
        yield root
        for q in root.values(): yield from walk(q)
    if isinstance(root,list):
        for q in root: yield from walk(q)
contest, = (r for r in walk(json.loads(Path("assets/history-by-elections.json").read_text()))
            if r.get("id")==v["contest_id"])
assert contest["term"]==13 and contest["districtNumber"]==16 and contest["date"]==v["polling_date"]
assert contest["status"]=="catalog-only" and contest["candidates"] is None
print("Existing catalog contest corroborated; new 1997-01-26 announcement date; winner not provided.")
