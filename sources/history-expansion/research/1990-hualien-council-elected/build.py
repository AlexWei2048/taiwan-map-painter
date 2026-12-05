"""Generate a research-only winner handoff; validate coverage against archived aggregates."""
import argparse
import csv
import hashlib
import json
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
p = argparse.ArgumentParser()
p.add_argument("--originals", type=Path, help="Optional locally retrieved JPGs named 0071.jpg–0075.jpg")
p.add_argument("--check", action="store_true", help="Check tracked output instead of writing")
args = p.parse_args()

hashes = [
    "a23e3cc13e8dfeec14d81ffd51bf124adab6b00bac84cb2104aec2b2f8ea052e",
    "00f87312c6cfbe224de309baad77de56d364429f8cabc0cb74d5d98416931d39",
    "ce4cb052ba8b20216102469f2ddd76d77e5bca6f98d153a0fd0260e69c21f161",
    "09a61cfb4a5500720e8e39109bf79e8b6399124515b1e50414f2df2d1ae2d0e7",
    "4e4ba005bd62b4b32357bab2a4cca154e8c9676604f46040bb5a20eaa490c400",
]
pages = {}
for n, checksum in enumerate(hashes, start=49):
    serial = f"{n+22:04}"
    if args.originals:
        assert hashlib.sha256((args.originals / f"{serial}.jpg").read_bytes()).hexdigest() == checksum
    pages[n] = {
        "scan": f"024c-12-01-{serial}.jpg",
        "sha256": checksum,
        "image_url": f"https://hlcc.digital.th.gov.tw/application.php?act=getimg&file=024c-12-01/024c-12-01-{serial}.jpg",
    }

with (HERE / "transcription.tsv").open(encoding="utf-8", newline="") as f:
    raw = list(csv.DictReader(f, delimiter="\t"))
rows = []
for row in raw:
    cell = row["party_cell_as_printed"]
    assert cell in {"中國國民黨推薦", "民主進步黨推薦", "中國國民黨", "無"}
    assert row["gender"] in ("男", "女")
    rows.append({
        **row,
        "printed_page": int(row["printed_page"]),
        "district_number": int(row["district_number"]),
        "party_name": cell.removesuffix("推薦") if cell.endswith("推薦") else None,
        "party_name_status": "explicit_recommendation" if cell.endswith("推薦") else (
            "no_affiliation_printed_nomination_unknown" if cell == "無" else "affiliation_only"),
        "elected_official": True,
        "ballot_number": None, "votes": None, "vote_share": None, "incumbent_at_election": None,
    })
assert len({r["candidate_name"] for r in rows}) == len(rows)
assert Counter(r["printed_page"] for r in rows) == {49:6,50:8,51:8,52:8,53:3}
assert Counter(r["district_number"] for r in rows) == {1:9,2:1,3:8,4:5,5:2,6:3,7:2,8:1,9:1,10:1}
assert Counter(r["party_name"] for r in rows) == {"中國國民黨":16,"民主進步黨":1,None:16}
assert Counter(r["party_name_status"] for r in rows) == {
    "explicit_recommendation":17, "affiliation_only":13, "no_affiliation_printed_nomination_unknown":3}
profile = json.loads((ROOT / "sources/history-expansion/hualien-1990-council-profile-review.json").read_text())["profile"]
assert len(rows) == profile["elected_count"]
assert Counter(r["gender"] for r in rows) == {"男":profile["male_elected"],"女":profile["female_elected"]}
requirements = json.loads((ROOT / "config/election-data-requirements.json").read_text())
assert "1990-01-20" >= requirements["cutoffInclusive"]
assert all(set(requirements["rules"]["council"]["regional"]["candidateFields"]).issubset(r) for r in rows)
assert all(r[k] is None for r in rows for k in ("ballot_number", "votes", "vote_share", "incumbent_at_election"))
out = {
    "schema_version": 1, "retrieved_at": "2026-12-05",
    "nature": "regular", "office": "council", "county": "花蓮縣", "term": 12, "date": "1990-01-20",
    "source": {
        "publisher": "花蓮縣議會",
        "archive": "國史館臺灣文獻館地方議會議事錄檢索系統",
        "book": "花蓮縣議會第十二屆第一次定期大會暨第一、二次臨時大會議事錄",
        "appendix": "臺灣省花蓮縣議會第十二屆議員當選人名冊",
        "document_locator": "024c-12-01-030100-0023",
        "catalog_url": "https://hlcc.digital.th.gov.tw/query.php?act=search&Query_Field=kw&Query_String=%E7%95%B6%E9%81%B8%E4%BA%BA",
        "access_note": "訪客進入後搜尋當選人，選擇上述典藏號。圖像連結可能需要同一訪客工作階段。",
        "printed_date": "七十九年一月二十日",
        "book_catalog_date": "1990-03-01",
        "printed_pages": pages,
    },
    "coverage": {
        "collection": "partial",
        "verification": "partial",
        "winner_roster_rows_verified_against_original_images": len(rows),
        "candidate_roster_complete": False,
        "party_recommendations_explicitly_printed": 17,
        "remaining_non_winner_candidate_rows_count_from_independent_summary": profile["candidate_count"]-len(rows),
        "unresolved": ["逐人票數、得票率、號次", "其餘候選人與性別", "投票日現任", "未註推薦的正式推薦狀態", "當屆選區範圍及票種", "法定應選及婦保名額", "分區與鄉鎮票表"],
    },
    "district_results_metadata": {"seats": None, "women_reserved_seats": None, "legal_scope": None},
    "rows": rows,
}
dest = HERE / "elected-roster.json"
rendered = json.dumps(out, ensure_ascii=False, indent=2) + "\n"
if args.check:
    assert dest.read_text() == rendered
else:
    dest.write_text(rendered)
print("Checked 33 named winners (27 male, 6 female), 10 district IDs, 17 explicitly recommended, and unknown fields.")
