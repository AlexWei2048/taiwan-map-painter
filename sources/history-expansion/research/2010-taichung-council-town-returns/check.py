"""Verify election-night subtotals and the official five-city aggregate.
Run from repository root. Optional --originals validates the source PDFs and
reproduces the structured transcription via Poppler pdftotext.
"""
import argparse
import collections
import hashlib
import json
from pathlib import Path
import re
import subprocess
import unicodedata

DIR = Path(__file__).resolve().parent
OFFICIAL_CITIES = {"臺北市":"台北市","新北市":"新北市","臺中市":"台中市",
                   "臺南市":"台南市","高雄市":"高雄市"}
FIELDS = ("valid_votes", "invalid_votes", "ballots_cast", "registered_voters")


def pdf_text(path):
    return subprocess.check_output(["pdftotext", "-layout", str(path), "-"], text=True)


def parse_returns(s):
    raw = collections.defaultdict(list)
    for page_no, page in enumerate(s.split("\f"), 1):
        heading = re.search(r"選舉第\s*(\d+)\s*選舉區候選人", page)
        if not heading:
            continue
        for line in page.splitlines():
            m = re.fullmatch(r"\s*([\u3400-\u9fff ]{1,10}區)\s{2,}([\d, .]+)\s*", line)
            if m:
                parts = [x.replace(",", "").replace(" ", "") for x in re.split(r" {2,}", m[2].strip())]
                raw[int(heading[1]), m[1].replace(" ", "")].append((page_no, parts))
    evidence = []
    for (district, town), snippets in raw.items():
        assert len(snippets) in (1, 2)
        if len(snippets) == 2:
            assert snippets[0][0] + 1 == snippets[1][0]
            assert len(snippets[-1][1]) == 8
        pages, parts = zip(*snippets)
        cells = [cell for row in parts for cell in row]
        assert re.fullmatch(r"\d+\.\d+", cells[-1])
        votes, totals = list(map(int, cells[:-8])), list(map(int, cells[-8:-1]))
        valid, invalid, cast, uncast, issued, remainder, registered = totals
        assert sum(votes) == valid and valid + invalid == cast
        assert cast + uncast == issued and issued + remainder == registered
        evidence.append(dict(district=district, town_official=town, pdf_pages=list(pages),
                             votes=votes, totals=dict(zip(FIELDS, (valid, invalid, cast, registered))),
                             printed_turnout_pct=cells[-1]))
    return evidence


def parse_gender(s):
    out = []
    city = None
    for page, txt in enumerate(s.split("\f"), 1):
        for l in txt.splitlines():
            m = re.match(r"^\s*(\S+)\s+(\d+)\s+(\d+)\s+(\d+)\s+[\d.]+%\s+[\d.]+%\s+(\d+)\s+(\d+)\s+(\d+)\s+", l)
            if not m:
                continue
            label = m[1]
            if label == "全國總計" or label in OFFICIAL_CITIES:
                city = label
                party = None
            else:
                assert city
                party = "無黨籍及未經政黨推薦" if label == "無黨籍及未經政黨推" else label
            nums = list(map(int, m.groups()[1:]))
            assert nums[0] == nums[1] + nums[2] and nums[3] == nums[4] + nums[5]
            out.append(dict(city=city, party=party, pdf_page=page, counts=nums))
    return out


def parse_draw(s):
    out = []
    district = None
    for page, txt in enumerate(unicodedata.normalize("NFKC", s).split("\f"), 1):
        for l in txt.splitlines():
            m = re.match(r"^\s*第(\d+)選區", l)
            if m:
                district = int(m[1])
            for num, name in re.findall(r"\((\d+)\)(\S+)", l):
                assert district
                out.append(dict(district=district, number=int(num),
                                pdf_page=page, extracted_name=name))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--originals", type=Path)
    ap.add_argument("--build-evidence", action="store_true")
    args = ap.parse_args()
    source = json.loads((DIR/"sources.json").read_text())
    p = DIR/"evidence.json"
    if args.originals:
        for s in source["pdfs"].values():
            actual = hashlib.sha256((args.originals/s["file"]).read_bytes()).hexdigest()
            assert actual == s["sha256"], s["file"]
        parsed = dict(
            town_returns=parse_returns(pdf_text(args.originals/"tc-votes.pdf")),
            gender_groups=parse_gender(pdf_text(args.originals/"gender.pdf")),
            draw=parse_draw(pdf_text(args.originals/"draw.pdf")),
        )
        if args.build_evidence:
            p.write_text(json.dumps(parsed, ensure_ascii=False, indent=2) + "\n")
        else:
            assert parsed == json.loads(p.read_text())
    bundle = json.loads(p.read_text())
    history = json.loads(Path("assets/history-local-2010.json").read_text())
    contests = {r["contest_id"]:r for r in history["contests"] if r["election_id"] == "2010-council"}
    tc = {r["district_number"]:k for k,r in contests.items() if r["county_id"] == "台中市"}
    cands = collections.defaultdict(dict)
    for r in history["candidacies"]:
        if r["contest_id"] in contests:
            cands[r["contest_id"]][int(r["ballot_number"])] = r
    t = json.loads(Path("assets/history-council-town-2010.json").read_text())
    v = {(r["contest_id"], q["town_official"], int(q["ballot_number"])):q["votes"]
         for r in t["contests"] for q in r["rows"] if r["county"] == "台中市"}
    tp = json.loads(Path("sources/history-council-town-profiles-2010.json").read_text())
    profiles = {(r["contest_id"], q["official_town"]):q for r in tp["contests"]
                for q in r["town_profiles"] if r["contest_id"] in tc.values()}
    seen_profiles, seen_votes, sims = set(), set(), collections.Counter()
    conflicts = []
    for row in bundle["town_returns"]:
        d = tc[row["district"]]
        k = d,row["town_official"]
        assert k not in seen_profiles
        seen_profiles.add(k)
        assert len(row["votes"]) == len(cands[d])
        for n, vv in zip(sorted(cands[d]), row["votes"]):
            key = (*k,n)
            assert v[key] == vv, (key,v[key],vv)
            seen_votes.add(key)
            sims[d,n] += vv
        for f in FIELDS:
            if profiles[k][f] != row["totals"][f]:
                conflicts.append((k,f,profiles[k][f],row["totals"][f], row["pdf_pages"]))
    assert seen_profiles == set(profiles) and seen_votes == set(v), (set(profiles)-seen_profiles,set(v)-seen_votes)
    for (d,n), vote in sims.items():
        assert cands[d][n]["votes"] == vote
    assert len(sims) == 137
    assert not conflicts, conflicts
    assert (len(seen_profiles),len(seen_votes),len(tc)) == (87,448,16)
    print("Town subtotals:", len(seen_profiles), len(seen_votes), len(sims), "profile discrepancies", conflicts)
    draw = {(row["district"],row["number"]):row for row in bundle["draw"]}
    assert len(draw) == len(bundle["draw"]) == 138
    assert draw[(1,10)]["extracted_name"] == "姚應龍"
    assert 10 not in cands[tc[1]]
    variants = {}
    for n,d in tc.items():
        assert set(cands[d]) == {k[1] for k in draw if k[0] == n and k != (1,10)}
        for num,r in cands[d].items():
            name = draw[n,num]["extracted_name"]
            if name != r["candidate_name_official"]:
                variants[n,num] = name,r["candidate_name_official"]
    assert set(variants) == {(1,1),(11,8),(15,3)}, variants
    print("Draw name notations (see handoff):",variants)
    aggregate = collections.defaultdict(lambda: [0]*6)
    for d, rows in cands.items():
        reverse_cities = {v:k for k,v in OFFICIAL_CITIES.items()}
        city = reverse_cities[contests[d]["county_id"]]
        for r in rows.values():
            sex = {"男":1,"女":2}[r["gender"]]
            party = r["party_name_official"]
            for k in ((city,party),(city,None),("全國總計",party),("全國總計",None)):
                for j in (0,sex):
                    aggregate[k][j] += 1
                    aggregate[k][j+3] += int(r["elected_official"])
    observed = {(r["city"],r["party"]):r["counts"] for r in bundle["gender_groups"]}
    assert len(observed) == len(bundle["gender_groups"]) == 48
    assert observed == dict(aggregate), [k for k in set(observed)|set(aggregate)
                                         if observed.get(k) != aggregate.get(k)]
    print("Five-city aggregate:", len(observed), "groups, all six count fields agree")
    exclusions = source["eligibility"]
    for e in exclusions:
        rows = [r for d in contests for r in cands[d].values()
                if contests[d]["county_id"] == e["city"]
                and contests[d]["district_number"] == e["district"]]
        assert all(r["candidate_name_official"] != e["name"] for r in rows)
        if e["number"]:
            assert all(int(r["ballot_number"]) != e["number"] for r in rows)
    assert source["registration_poll_reconciliation"] == [649, 2, 647, 1, 646]
    assert len(exclusions) == 3 and sum(map(len, cands.values())) == 646
    print("Eligibility: three applicants correctly absent from current results")


if __name__ == "__main__":
    main()
