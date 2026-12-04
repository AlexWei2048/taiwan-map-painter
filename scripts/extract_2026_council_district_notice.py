#!/usr/bin/env python3
"""Read the published gazette HTML, preserving shared quota cell membership."""
import argparse
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
import re

SOURCE = "https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032154/ch02/type3/gov15/num2/Eg.htm"
NOTICE = "中選務字第1153150253號"
COUNTIES = dict(zip(
    "臺北市 新北市 桃園市 臺中市 臺南市 高雄市 新竹縣 苗栗縣 彰化縣 南投縣 雲林縣 嘉義縣 屏東縣 宜蘭縣 花蓮縣 臺東縣 澎湖縣 金門縣 連江縣 基隆市 新竹市 嘉義市".split(),
    "63000 65000 68000 66000 67000 64000 10004 10005 10007 10008 10009 10010 10013 10002 10015 10014 10016 09020 09007 10017 10018 10020".split(),
))


class Tables(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tables = []
        self.cell = None

    def handle_starttag(self, tag, attrs):
        if tag == "table":
            self.tables.append([])
        if tag == "tr":
            self.tables[-1].append([])
        if tag in ("td", "th"):
            self.cell = (dict(attrs), [])

    def handle_data(self, data):
        if self.cell is not None and data.strip():
            self.cell[1].append(data.strip())

    def handle_endtag(self, tag):
        if tag in ("td", "th") and self.cell is not None:
            attrs, parts = self.cell
            self.tables[-1][-1].append((int(attrs.get("rowspan", 1)), "".join(parts)))
            self.cell = None


def extract(raw):
    html = raw.decode("utf-8")
    if NOTICE not in html or "115年8月20日" not in html:
        raise ValueError("unexpected gazette document")
    parser = Tables()
    parser.feed(html)
    if len(parser.tables) != 4:
        raise ValueError("unexpected gazette table layout")
    counties = {}
    for table in parser.tables[2:]:
        if not any("婦女當選名額" in cell for _, cell in table[1]):
            raise ValueError("missing official quota header")
        county_rows = None
        group = None
        for row in table[2:]:
            if row[0][1] in COUNTIES:
                if county_rows is not None or row[0][1] in counties:
                    raise ValueError("unexpected county boundary")
                county = row[0][1]
                county_rows = []
                counties[county] = county_rows
                row = row[1:]
            if row[0][1] == "合計":
                if group or not county_rows:
                    raise ValueError("unterminated county or shared quota")
                county_rows = None
                continue
            if county_rows is None:
                raise ValueError("district outside county")
            m = re.fullmatch(r"第([0-9]+)選舉區", row[0][1])
            if m is None or int(m[1]) != len(county_rows) + 1:
                raise ValueError("unexpected district sequence")
            scope = re.sub(r"\s+", "", row[1][1])
            seats = int(row[2][1])
            d = f"council:{COUNTIES[county]}:{int(m[1]):02d}"
            el = "plains" if "平地原住民" in scope else "mountain" if "山地原住民" in scope else "regional"
            if not scope or seats < 1 or len(row) != (4 if group else 5):
                raise ValueError("unexpected district columns")
            if group is not None:
                item, remaining, group_el = group
                if group_el != el:
                    raise ValueError("shared quota crosses electorates")
                item[1].append(d)
                group = (item, remaining - 1, el) if remaining > 1 else None
            else:
                span, value = row[3]
                quota = int(value)
                if span > 1:
                    if el == "regional":
                        raise ValueError("unexpected regional shared quota")
                    item = [quota, [d]]
                    group = (item, span - 1, el)
                else:
                    item = [quota, []]
            county_rows.append([d, el, scope, seats, item])
        if county_rows is not None:
            raise ValueError("unterminated final county")
    if set(counties) != set(COUNTIES) or sum(map(len, counties.values())) != 221:
        raise ValueError("unexpected nationwide scope")
    report = []
    for name, rows in counties.items():
        report.append({"county": name, "districts": [
            [d, el, scope, seats, q[0], q[1]]
            for d, el, scope, seats, q in rows
        ]})
    return {"schemaVersion": 1, "year": 2026, "office": "council", "documentNumber": NOTICE,
            "documentDate": "2026-08-20", "gazette": SOURCE, "htmlSha256": hashlib.sha256(raw).hexdigest(),
            "article": "https://web.cec.gov.tw/central/article/63626",
            "signedPdf": "https://web.cec.gov.tw/api/file/f9b47198-84bf-4b71-9ab5-e46b2f40fbed.pdf",
            "gazetteSha256": hashlib.sha256(raw).hexdigest(),
            "columns": ["contest_id", "electorate", "scope", "seats", "reserved", "sharedQuotaContestIds"],
            "counties": report}


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("gazette_html", type=Path)
    cli.add_argument("output", type=Path)
    args = cli.parse_args()
    args.output.write_text(json.dumps(extract(args.gazette_html.read_bytes()), ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
