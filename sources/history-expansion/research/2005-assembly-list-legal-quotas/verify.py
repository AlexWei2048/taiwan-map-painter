"""Reproduce legal minima; optionally cross-check the six final roster TSVs."""
from collections import Counter
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
import argparse
import csv
import json

ROOT = Path("assets/history-national-assembly-2005.json")
HERE = Path(__file__).parent
DEC4 = Decimal("0.0001")
SEAT_TOTAL = 300
# CEC No. 346 agenda item 1, pp. 5–9, and 2005-05-20 announcement summary.
CERTIFIED_SEATS = [21, 1, 3, 2, 18, 3, 1, 127, 1, 117, 5, 1]
ALIASES = {("8", "蔡豊武"): "蔡豐武", ("8", "溫永銘"): "温永銘"}
CERT_FIELDS = ("elected_initial_cec", "certified_elected_cec_346", "certified_elected")

def number4(x):
    return x.quantize(DEC4, rounding=ROUND_HALF_UP)

def compute():
    data = json.loads(ROOT.read_text())
    lists = sorted(data["lists"], key=lambda x: x["number"])
    assert [x["number"] for x in lists] == list(range(1, 13))
    effective = sum(x["votes"] for x in lists)
    assert effective == data["national"]["valid_votes"] == 3_875_598
    scaled = [number4(number4(Decimal(x["votes"])/effective)*SEAT_TOTAL) for x in lists]
    floors = list(map(int, scaled))
    remainders = [x-y for x,y in zip(scaled, floors)]
    rest = SEAT_TOTAL-sum(floors)
    order = sorted(range(12), key=remainders.__getitem__, reverse=True)
    assert remainders[order[rest-1]] > remainders[order[rest]]
    rows = []
    for i, item in enumerate(lists):
        members = item["members"]
        assert floors[i]+int(i in order[:rest]) == CERTIFIED_SEATS[i] == item["seats"] == len(members)
        women = sum(m["genderMarker"] == "女" for m in members)
        indigenous = sum(m["minorityMarker"] is True for m in members)
        dual = sum(m["genderMarker"] == "女" and m["minorityMarker"] is True for m in members)
        floor_women, floor_indigenous = divmod(item["seats"], 4)[0], divmod(item["seats"], 30)[0]
        assert women-dual >= floor_women and indigenous >= floor_indigenous
        rows.append(dict(list_number=item["number"], party_name=item["name"], votes=item["votes"],
                         quotient=str(scaled[i]), base_seats=floors[i], remainder_seats=int(i in order[:rest]),
                         certified_seats=item["seats"], women_reserved=floor_women,
                         indigenous_reserved=floor_indigenous, women_elected=women,
                         indigenous_elected=indigenous, dual_elected=dual,
                         women_counted_towards_min=women-dual))
    assert [sum(r[k] for r in rows) for k in
            ("base_seats","remainder_seats","certified_seats","women_reserved","indigenous_reserved",
             "women_elected","indigenous_elected","dual_elected")] == [294,6,300,70,7,90,13,1]
    return lists, rows

def verify_rosters(lists, rows, files):
    nominees = []
    for file in files:
        with open(file) as f:
            nominees.extend(csv.DictReader(f, delimiter="\t"))
    assert len(nominees) == 686
    assert len({(r["list_number"], r["nomination_rank"]) for r in nominees}) == 686
    for item, row in zip(lists, rows):
        number = str(row["list_number"])
        winners = [n for n in nominees if n["list_number"] == number and any(n.get(k) == "true" for k in CERT_FIELDS)]
        winners.sort(key=lambda n: int(n["nomination_rank"]))
        assert [ALIASES.get((number,n["name_official"]), n["name_official"]) for n in winners] == [
            m["name"] for m in item["members"]]
        assert [(n["gender_as_printed"] == "女") for n in winners] == [
            m["genderMarker"] == "女" for m in item["members"]]
        # Both deviations from pure rank are contemporaneous loss-of-membership cases, not quota promotion.
        expected = set(range(1, row["certified_seats"]+1))
        observed = {int(n["nomination_rank"]) for n in winners}
        corrections = {"3": ({3}, {4}), "4": ({2}, {3})}
        assert (expected-observed, observed-expected) == corrections.get(number, (set(), set()))

def main():
    p = argparse.ArgumentParser()
    p.add_argument("--write", action="store_true")
    p.add_argument("rosters", nargs="*")
    args = p.parse_args()
    lists, rows = compute()
    target = HERE / "legal-list-quotas.tsv"
    if args.write:
        with target.open("w", newline="") as f:
            writer = csv.DictWriter(f, fieldnames=rows[0].keys(), delimiter="\t", lineterminator="\n")
            writer.writeheader()
            writer.writerows(rows)
    with target.open() as f:
        assert [{k:str(v) for k,v in r.items()} for r in rows] == list(csv.DictReader(f,delimiter="\t"))
    if args.rosters:
        verify_rosters(lists, rows, args.rosters)
        print("PASS: 686 published ranks; 300 certified winners, gender, and two pre-announcement substitutions")
    print("PASS: Article 24 allocation 294 + 6 = 300, Article 25 minima 70 women and 7 indigenous across 12 lists")

if __name__ == "__main__":
    main()
