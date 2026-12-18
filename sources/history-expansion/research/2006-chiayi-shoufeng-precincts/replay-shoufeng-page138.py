"""Check a fresh visual transcription of physical page 1 (printed p.138)."""
import csv
import hashlib
import json
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

HERE = Path(__file__).resolve().parent
SHA = "4fd3530863b964bb3b470e92bd907a9af594795c605afcb1723e337fd9f3873a"
KEYS = "votes1 votes2 valid invalid ballotsPrinted issuedNotCast issued unused electorate".split()
# Read independently from the archived scan, not from the earlier CSV.
VISUAL = """236 281 517 7 524 0 524 562 1086 48.25
63 100 163 2 165 0 165 160 325 50.77
292 210 502 5 507 0 507 435 942 53.82
370 170 540 6 546 0 546 419 965 56.58
360 272 632 8 640 0 640 667 1307 48.97
230 208 438 8 446 0 446 362 808 55.20
382 437 819 12 831 0 831 738 1569 52.96
148 181 329 5 334 0 334 250 584 57.19
159 262 421 5 426 0 426 358 784 54.34
199 192 391 4 395 0 395 412 807 48.95
204 274 478 8 486 0 486 442 928 52.37
47 110 157 1 158 0 158 197 355 44.51
134 404 538 8 546 0 546 546 1092 50.00
137 252 389 6 395 0 395 534 929 42.52
98 92 190 3 193 0 193 205 398 48.49
29 52 81 2 83 0 83 101 184 45.11
9 28 37 0 37 0 37 56 93 39.78
117 284 401 2 403 0 403 385 788 51.14
70 88 158 3 161 0 161 377 538 29.93
107 204 311 1 312 0 312 411 723 43.15
23 30 53 1 56 0 54 64 118 45.76"""
TOTAL = [3414, 4131, 7545, 97, 7642, 0, 7642, 7681, 15323]


def main():
    assert hashlib.sha256((HERE / "shoufeng-original-page138.pdf").read_bytes()).hexdigest() == SHA
    with (HERE / "shoufeng-transcription.csv").open(encoding="utf-8", newline="") as f:
        prior = list(csv.DictReader(f))
    visual = [line.split() for line in VISUAL.splitlines()]
    assert len(visual) == len(prior) == 21
    ready, isolated = [], []
    for n, (parts, old) in enumerate(zip(visual, prior), 1):
        a, b, valid, invalid, cast, notcast, issued, unused, voters = vals = list(map(int, parts[:9]))
        assert int(old["station"]) == n
        assert [int(old[k]) for k in KEYS] == vals
        assert old["turnoutPctPrinted"] == parts[9]
        assert a + b == valid and issued + unused == voters and valid + invalid == issued - notcast
        rate = (Decimal(100) * (valid + invalid) / voters).quantize(Decimal(".01"), rounding=ROUND_HALF_UP)
        assert rate == Decimal(parts[9])
        row = {"station": n, "locationSource": old["locationSource"], **dict(zip(KEYS, vals)), "turnoutPctPrinted": parts[9]}
        if cast != valid + invalid:
            assert (n, cast, valid + invalid) == (21, 56, 54)
            isolated.append({**row, "castArithmeticControlOnly": 54})
        else:
            ready.append(row)
    rows = ready + isolated
    deltas = [sum(row[k] for row in rows) - t for k, t in zip(KEYS, TOTAL)]
    assert deltas == [0, 0, 0, 0, 2, 0, 0, 0, 0]
    print(json.dumps({
        "event": "by:township:2006-11-04:花莲县:壽豐鄉",
        "status": "candidate-review-only",
        "source": {"original": "https://web.cec.gov.tw/old_upload/16/1016/attach/15/20090925153231.pdf", "archive": "https://web.archive.org/web/20240218094317/https://web.cec.gov.tw/old_upload/16/1016/attach/15/20090925153231.pdf", "sha256": SHA, "physicalPage": 1, "printedPage": 138},
        "ballotOrder": ["葉鯤璟", "邱美淑"],
        "nonConflictingStationRows": ready,
        "isolatedSourceConflict": isolated,
        "printedTownshipTotal": dict(zip(KEYS, TOTAL)),
        "printedTownshipTurnoutPct": "49.87",
        "columnDeltasAllStationsMinusPrintedTotal": dict(zip(KEYS, deltas)),
        "limits": ["Single original at this granularity, Wayback is a copy not a second source", "Station 21 raw cast and arithmetic differ; no official correction, no imputation", "Station names may not establish village scope; no village joins or boundary inference", "No published data change"]
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
