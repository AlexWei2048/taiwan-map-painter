"""Run from repository root; print aggregate differences without changing data."""
import csv
from decimal import Decimal
import json
from pathlib import Path

here = Path(__file__).resolve().parent
proof = json.loads((here / "evidence.json").read_text())
old = json.loads(Path("sources/history-expansion/research/1989-taipei-city-council/evidence.json").read_text())
with (here / "official-aggregate.csv").open(encoding="utf-8", newline="") as f:
    official = {int(x["year"]): x for x in csv.DictReader(f)}
for n, row in official.items():
    actual = int(row["ballots_cast_as_printed"])
    electorate = int(row["registered_voters_as_printed"])
    if n == 1989:
        p = proof["1989"]
        assert p["municipal_election_commission_ballots_cast"] == actual
        assert p["registered_voters_election_commission"] == electorate
        assert old["city_open_data"]["registered"] == p["registered_voters_city_open_data"]
        assert old["city_open_data"]["city_stat_turnout_numerator"] - actual == p["numerator_difference"] == 38
        assert electorate - old["city_open_data"]["registered"] == p["registered_voters_difference"] == 78
        assert sum(d["secondary_comparison_only"]["actual_ballots_cast"] for d in old["districts"]) == actual
        assert p["valid_votes_secondary_as_reported"] + p["invalid_votes_secondary_as_reported"] == actual
        assert all(p[k] is None for k in ("valid_votes_officially_verified", "invalid_votes_officially_verified", "issued_not_cast_city"))
    else:
        ls = [x for x in json.loads(Path(f"assets/history-local-{n}.json").read_text())["contests"]
              if x["election_id"] == f"{n}-council" and x["county_name"] == "台北市"]
        assert len(ls) == 7 and sum(x["seats"] for x in ls) == int(row["seats_as_printed"])
        s = lambda k, a: sum(x[k] for x in a)
        expected = {1994:(-6,0), 1998:(5,40), 2002:(-6284,-4014), 2006:(-7569,-3821)}
        assert (electorate-s("registered_voters",ls),actual-s("ballots_cast",ls)) == expected[n]
        if n in (2002, 2006):
            reg = [x for x in ls if x["electorate"] == "regional"]
            assert len(reg) == 6 and (s("registered_voters",reg),s("ballots_cast",reg)) == (electorate,actual)
    calc = (Decimal(100*actual)/electorate).quantize(Decimal(".01"))
    assert calc==Decimal(row["turnout_pct_as_printed"]), (n,calc)
print("PASS: 1989 source comparison and 4 later-election scope controls.")
