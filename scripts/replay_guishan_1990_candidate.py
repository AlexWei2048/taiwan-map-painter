#!/usr/bin/env python3
"""Replay the four printed 1990 Guishan counts from the fixed PDF."""
import hashlib, json, pathlib, re, subprocess
base=pathlib.Path(__file__).resolve().parents[1]
p=json.loads((base/"reports/research-handoffs/20261218-161-guishan-1990-core-candidate.json").read_text())
s=p["originalLocation"]
pdf=base/s["path"]
assert hashlib.sha256(pdf.read_bytes()).hexdigest()==s["sha256"]
raw=subprocess.check_output(["pdftotext","-layout","-f","16","-l","16",str(pdf),"-"],text=True)
rows=re.findall(r'^.*?79\s+1\s+20\s+([\d,]+)\s+3\s+_\s+_\s+([\d,]+)\s+([\d,]+)\s+([\d,]+)\s+_\s+曾忠義',raw,re.M)
assert len(rows)==1
assert list(map(lambda s:int(s.replace(",","")), rows[0]))==list(p["proposed"].values())
v=p["proposed"]
assert v["valid_votes"]+v["invalid_votes"]==v["ballots_cast"]<=v["registered_voters"]
formal=json.loads((base/"sources/history-expansion/research/1989-1990-taoyuan/evidence.json").read_text())["guishan_township_profile"]
assert (formal["date"],formal["county"],formal["town"],formal["scope"])==(p["electionDate"],p["historicalCounty"],p["historicalTown"],p["level"])
assert formal["statistics"]==v and formal["source"]["sha256"]==s["sha256"]
print("1990 Guishan four original counts and arithmetic verified")
