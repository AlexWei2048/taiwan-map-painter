"""Reconcile 1992 regional winner notices with the project, without importing records."""
import argparse
from collections import Counter
import csv
import hashlib
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
BASE = ROOT / "assets/history-legislative-1992.json"


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--initial", type=Path)
    parser.add_argument("--supplement", type=Path)
    parser.add_argument("--prior", type=Path, help="Optional #348 initial-winners.csv for exact duplicate check")
    args = parser.parse_args()
    src = read(HERE / "source.json")
    for k in ["initial", "supplement"]:
        p = getattr(args, k)
        if p:
            assert hashlib.sha256(p.read_bytes()).hexdigest() == src["notices"][k]["sha256"]
    actual = read(BASE)
    districts = {c["contest_id"]:c["district_name"] for c in actual["contests"] if c["electorate"] == "regional"}
    keys = {(districts[c["contest_id"]], c["ballot_number"]):c for c in actual["candidacies"] if c["contest_id"] in districts}
    seen = set()
    parties = {"KMT":"中国国民党", "DPP":"民主进步党", "CSDP":"中华社会民主党", "BLANK":"无党籍"}
    with (HERE / "regional-winners.tsv").open(encoding="utf-8", newline="") as f:
        rows = list(csv.DictReader(f, delimiter="\t"))
    for row in rows:
        key = (row["district_repo"], row["ballot_number_repo"])
        assert key in keys and key not in seen, key
        seen.add(key)
        c = keys[key]
        assert c["elected_official"] is True and c["candidate_name"] == row["name_repo"] and c["votes"] == int(row["votes"])
        assert c["party_name"] == parties[row["recommendation_mark"]], key
        assert int(row["printed_page"]) in src["notices"][row["notice"]]["pagesUsed"]
        assert row["sex"] in ("男", "女") and len(row["name_raw"]) == len(row["name_repo"])
    excluded = {(zone, k) for (zone, k), c in keys.items() if c["elected_official"] and zone in ("金门县", "连江县")}
    assert len(excluded) == 2 and not seen.intersection(excluded)
    assert seen | excluded == {k for k,c in keys.items() if c["elected_official"] is True}
    assert len(rows) == 117 and len({x["district_repo"] for x in rows}) == 25
    assert Counter(x["notice"] for x in rows) == {"initial":116,"supplement":1}
    assert Counter(x["sex"] for x in rows) == {"男":105,"女":12}
    assert Counter(r["recommendation_mark"] for r in rows) == {"KMT":66,"DPP":38,"CSDP":1,"BLANK":12}
    assert {(r["notice"],r["name_repo"],int(r["votes"])) for r in rows if r["district_repo"]=="花莲县"} == {
        ("initial","谢深山",46527),("supplement","黄信介",26605)
    }
    assert next(c for c in keys.values() if c["candidate_name"]=="魏木村")["votes"] == src["hualien"]["correctedCountyVotesInRepo"]
    if args.prior:
        with args.prior.open(encoding="utf-8", newline="") as f:
            prior = list(csv.DictReader(f))
        assert len(prior) == 44 and not {r["name_repo"] for r in prior}.intersection(r["name_repo"] for r in rows)
    tasks = {r["taskId"]:r for r in read(ROOT / "reports/backfill-task-library.json")["records"]}
    for r in src["taskMappings"]:
        task = tasks[r["taskId"]]
        assert task["year"] == 1992 and task["office"] == "legislative" and task["field"] == r["field"] and task["county"] == r["county"]
    print("116 initial + 1 supplementary; all 117 votes match across 25 districts; 12 blank referral fields preserved; 119 regional after adding the two islands previously verified.")


if __name__ == "__main__":
    main()
