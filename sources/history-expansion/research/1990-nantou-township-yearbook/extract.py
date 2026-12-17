"""Extract 1990 Nantou township summaries from the two official XLS copies.
Usage: python extract.py 3-11.xls consolidated.xls
Requires xlrd. Prints JSON to stdout; does not write production files.
"""
import datetime
import hashlib
import json
import sys
from pathlib import Path

import xlrd

WORKBOOKS = [
    "0f20965c9c63a82fcc14890eb7f5c9a189b24bf9ead1a4dcaf90815217ed1edb",
    "44643004baf78653647e1252566176599abff6dbbce4dd2469f6a79c489e7457",
]

def extract(path, digest):
    assert hashlib.sha256(path.read_bytes()).hexdigest() == digest
    result = []
    wb = xlrd.open_workbook(str(path))
    for sheet_name in ["3-11", "3-11-1"]:
        sheet = wb.sheet_by_name(sheet_name)
        district = None
        for index in range(7, sheet.nrows):
            raw = sheet.row_values(index)
            label = raw[0].strip() if isinstance(raw[0], str) else ""
            if label.endswith(("市", "鎮", "鄉")):
                district = label
            if raw[2] != 79:
                continue
            day = datetime.date(int(raw[2] + 1911), int(raw[3]), int(raw[4])).isoformat()
            voters, ballots, valid, invalid = map(int, [raw[5], *raw[9:12]])
            assert day == "1990-01-20" and district and label in {"第4屆", "第11屆"}
            arithmetic_ok = voters >= ballots == valid + invalid
            note = None if arithmetic_ok else "原表有效票与无效票相加不等于实投；后三项留空，不反算。"
            result.append({
                "district": district, "termLabel": label, "date": day,
                "locator": {"sheet": sheet_name, "row": index + 1},
                "candidatesReported": int(raw[6]),
                "winnerReported": raw[13],
                "sourcePartyCells": raw[14:16] if sheet_name == "3-11" else raw[14:15],
                "partyRecommendation": None,
                "originalTurnout": {"electorate": voters, "ballots": ballots, "valid": valid, "invalid": invalid, "printedPercent": raw[16 if sheet_name == "3-11" else 15]},
                "proposedTurnout": {"electorate": voters, "ballots": ballots if arithmetic_ok else None, "valid": valid if arithmetic_ok else None, "invalid": invalid if arithmetic_ok else None},
                "calculatedPercentForCrosscheck": round(ballots / voters * 100, 2),
                "arithmeticConflict": note,
                "candidateVotes": None,
                "formalElectionNotice": None,
            })
    return result

if __name__ == "__main__":
    sources = [extract(Path(p), digest) for p, digest in zip(sys.argv[1:], WORKBOOKS, strict=True)]
    first, second = sources
    assert first == second and len(first) == len({r["district"] for r in first}) == 13
    assert sum(r["arithmeticConflict"] is None for r in first) == 12
    assert [r["district"] for r in first if r["arithmeticConflict"]] == ["鹿谷鄉"]
    print(json.dumps(first, ensure_ascii=False, indent=2))
