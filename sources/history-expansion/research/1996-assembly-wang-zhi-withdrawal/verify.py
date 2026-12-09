"""Verify the baseline row and the readable official source; the thesis was indexed only."""
import hashlib, json, pathlib, subprocess, sys
P = pathlib.Path
data = json.loads(P(sys.argv[1]).read_text())
e = json.loads(P(__file__).with_name("evidence.json").read_text())
assert data["date"] == e["electionDate"]
rows = [r for g in data["groups"] if (g["ballot"],g["party"]) == (e["ballot"],e["party"]) for r in g["candidates"] if r["name"] == e["candidate"]]
assert len(rows) == 1 and rows[0]["rank"] == e["rank"] and rows[0]["elected"] is True
old = data["retrospectiveEvidence"]["initial_outcome_and_litigation"]
assert old["initial_elected"] is True and old["final_amended_elected"] is None
p = P(sys.argv[2])
assert p.read_bytes().startswith(b"%PDF") and hashlib.sha256(p.read_bytes()).hexdigest() == e["events"][0]["sha256"]
t = subprocess.check_output(["pdftotext","-f","3","-l","3",str(p),"-"],text=True)
assert all(k in t.replace("\n","") for k in ["王智","當選無效","提起上訴"])
n = e["events"][1]
assert n["date"] is None and n["reportDate"] == "1997-09-27" and n["footnote"] == 342 and n["sha256"] is None
assert e["finalAmendedElected"] is None
print("PASS: exact elected candidate, official first-instance record and evidence limits")
