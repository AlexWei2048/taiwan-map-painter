#!/usr/bin/env python3
"""Apply only the independently reviewed #158/#924 zero-seat shared groups."""
import copy
import hashlib
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ASSET = "assets/history-2026.json"
CANDIDATE = "reports/2026-council-zero-quota-groups-candidate-20261214.json"
NOTICE = "reports/2026-council-district-notice.json"
MANIFESTS = ("assets/village-precincts/2026-council-intake.json",
             "assets/village-precincts/2026-mayor-five-city-intake.json")
AVAIL = "assets/history-2026-availability.json"
GROUPS = (("council:66000:16", "council:66000:17"),
          ("council:64000:13", "council:64000:14", "council:64000:15"))
KEYS = {"reserved_seats_group", "reserved_seats_source", "reserved_seats_method"}
def digest(data): return hashlib.sha256(data).hexdigest()
def load(path): return json.loads((ROOT / path).read_bytes())
def serialize(obj): return (json.dumps(obj, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
def require(condition, message):
    if not condition: raise ValueError(message)
def main(check_only=False):
    source = load(CANDIDATE)
    require(source["sourcePR"] == 158 and source["sourceHead"] == "6b4d974477d5faa391145dba25da7be9d887875f", "unpinned source")
    require(source["target"] == ASSET and source["source"]["sha256"] == "827bd5169868721cd45186c88ddc4206e17d6f202be07d02ebba80797b144629", "source mismatch")
    notice = load(NOTICE)
    require(notice["documentNumber"] == source["source"]["document"], "notice mismatch")
    rows = {r[0]: r for county in notice["counties"] for r in county["districts"]}
    old = (ROOT / ASSET).read_bytes()
    old_hash = digest(old)
    before = json.loads(old)
    after = copy.deepcopy(before)
    contests = {c["contest_id"]: c for c in after["contests"]}
    ids = [i for g in GROUPS for i in g]
    targets = {t["contestId"]: t for t in source["targets"]}
    require(len(targets) == len(source["targets"]) == 5 and set(targets) == set(ids), "unexpected candidate target")
    statuses = []
    text = old.decode("utf-8")
    for group in GROUPS:
        for cid in group:
            target = targets[cid]
            c = contests[cid]
            expected = target["expected"]
            updates = target["set"]
            require(set(updates) == KEYS and set(expected["absentKeys"]) == KEYS, cid + ": unexpected keys")
            require(c["seats"] == expected["seats"] == 1 and c["reserved_seats"] == expected["reserved_seats"] == 0 and c["electorate"] == expected["electorate"] == "mountain", cid + ": old values differ")
            require(rows[cid][1] == "mountain" and rows[cid][3:5] == [1, 0] and rows[cid][5] == list(group), cid + ": original notice mismatch")
            g = updates["reserved_seats_group"]
            require(g["contestIds"] == list(group) and g["county"] == c["county_name"] and g["electorate"] == "mountain" and g["reserved"] == 0 and g["method"] == "official" and g["id"] == "2026-council:" + c["county_name"] + ":mountainIndigenous:shared-quota", cid + ": wrong group")
            require(g["source"] == updates["reserved_seats_source"] == source["source"]["url"] and updates["reserved_seats_method"] == "official_shared_group", cid + ": evidence mismatch")
            if all(c.get(k) == updates[k] for k in KEYS):
                statuses.append("same")
                continue
            require(not (KEYS & c.keys()), cid + ": conflicting existing fields")
            statuses.append("new")
            raw = json.dumps(c, ensure_ascii=False, indent=2)
            block = "\n".join("    " + line if i else line for i, line in enumerate(raw.splitlines()))
            require(text.count(block) == 1, cid + ": exact text block not unique")
            marker = '      "reserved_seats": 0,\n'
            require(block.count(marker) == 1, cid + ": insertion point ambiguous")
            addition = "".join("      " + json.dumps(k) + ": " + json.dumps(v, ensure_ascii=False, indent=2).replace("\n", "\n      ") + ",\n" for k, v in updates.items())
            text = text.replace(block, block.replace(marker, marker + addition, 1), 1)
            c.update(updates)
    require(len(set(statuses)) == 1, "partial application; inspect manually")
    changed = statuses[0] == "new"
    require(json.loads(text) == after, "serialized content differs from intended changes")
    council = [c for c in after["contests"] if c["election_id"] == "2026-council"]
    members = [c for c in council if c.get("reserved_seats_group")]
    require(len(after["contests"]) == 447 and len(council) == 221 and sum(c["seats"] for c in council) == 919, "unexpected election scope")
    require(len(members) == 35 and len({c["reserved_seats_group"]["id"] for c in members}) == 10, "shared group total mismatch")
    if changed:
        reverted = copy.deepcopy(after)
        for c in reverted["contests"]:
            if c["contest_id"] in targets:
                for k in KEYS: del c[k]
        require(reverted == before, "unexpected changes beyond reviewed fields")
    else:
        require(after == before, "idempotence failure")
    new = text.encode("utf-8")
    new_hash = digest(new)
    avail = load(AVAIL)
    require(avail["sha256"] == old_hash, "history availability digest mismatch")
    avail["sha256"] = new_hash
    pending = {AVAIL: avail}
    for path in MANIFESTS:
        m = load(path)
        require(m["historySha256"] == old_hash, path + ": previous history digest mismatch")
        if changed:
            m.setdefault("historySha256AtIntake", old_hash)
            m["historySha256"] = new_hash
            m["historySnapshotRevalidation"] = {"kind": "shared_zero_quota_metadata_only", "previousSha256": old_hash, "candidatePR": 924, "researchPR": 158, "evidence": CANDIDATE, "changedContestRecords": 5, "candidateVotesChanged": False, "stationRowsChanged": False}
        else:
            require(m.get("historySnapshotRevalidation", {}).get("candidatePR") == 924, path + ": missing review provenance")
        pending[path] = m
    if check_only:
        require(not changed, "candidate not applied")
        print("Verified five shared zero-quota members, two groups; 221 districts, 919 seats; snapshot hashes match; idempotent")
        return
    if changed:
        (ROOT / ASSET).write_bytes(new)
        for path, obj in pending.items(): (ROOT / path).write_bytes(serialize(obj))
    print("Changed contest records:", 5 if changed else 0, "history sha256:", new_hash)
if __name__ == "__main__": main("--check" in sys.argv)
