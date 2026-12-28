#!/usr/bin/env python3
"""Offline replay of three CEC XLSX candidate files and county-table 3-2 original XLS for Hualien."""
import gzip
import hashlib
import io
import json
import re
import zipfile
import unicodedata
from pathlib import Path

import openpyxl
import xlrd

HERE = Path(__file__).resolve().parent
proof = json.loads((HERE / "complete-original-source-replay-20261228.json").read_text())
glyph = lambda v: re.sub(r"\s+","",unicodedata.normalize("NFKC",v)).replace("‧","·").replace(".","·")
sha = lambda b: hashlib.sha256(b).hexdigest()
actual = []
for entry in proof["candidateWorkbooks"]:
    b = (HERE / entry["sourceFile"]).read_bytes()
    assert len(b) == entry["bytes"] and sha(b) == entry["sha256"]
    assert sha(zipfile.ZipFile(io.BytesIO(b)).read("xl/worksheets/sheet1.xml")) == entry["sheetXmlSha256"]
    s = openpyxl.load_workbook(io.BytesIO(b), data_only=True).active
    assert list(s.values)[0] == ('地區', '姓名', '號次', '性別', '出生年次', '推薦政黨', '得票數', '得票率', '當選', '現任')
    rows = []
    for ix, r in enumerate(list(s.values)[1:], 2):
        if r[0]:
            district = int(re.search(r"\d+", r[0]).group())
        assert r[8] in (" ", "*", "！", "!") and r[9] in (None, "是")
        rows.append([ix,district,r[2],r[1],r[3],r[5],int(r[6].replace(",","")),float(r[7][:-1]),bool(r[8].strip()),r[9],r[8],entry['rows'][ix-2][11]])
    assert rows == entry["rows"]
    actual.extend(rows)
assert len(actual) == 55 and sum(r[9] == "是" for r in actual) == 21 and sum(r[9] is None for r in actual) == 34

p = proof["precinctWorkbook"]
z = (HERE / Path(p["gzipPath"]).name).read_bytes()
assert len(z) == p["gzipBytes"] and sha(z) == p["gzipSha256"]
b = gzip.decompress(z)
assert len(b) == p["bytes"] and sha(b) == p["workbookSha256"]
book = xlrd.open_workbook(file_contents=b)
assert len(book.sheets()) == 10
for i,s in enumerate(book.sheets()):
    x = p["sheets"][i]
    members = [r for r in actual if r[1] == i+1]
    h = [v for v in s.row_values(2)[3:] if v]
    k = len(h)
    assert [glyph(v) for v in h] == [glyph("\n".join((str(r[2]),r[3],"無" if r[5]=="無黨籍及未經政黨推薦" else r[5]))) for r in members]
    subtotals = []
    for rr in range(5,s.nrows):
        v = s.row_values(rr)
        if v[0] and not v[1] and not v[2] and re.search("[鄉鎮市]$",str(v[0])):
            subtotals.append([rr+1,v[0],[int(str(v[j]).replace(",","")) for j in list(range(3,3+k))+[k+9,k+5,k+3,k+4]]])
    totals = [sum(r[2][j] for r in subtotals) for j in range(k+4)]
    assert x == dict(sheet=s.name,headers=h,subtotals=subtotals,totals=totals,rowCount=s.nrows,columnCount=s.ncols)
    assert totals[:k] == [r[6] for r in members]
assert sum(len(s["subtotals"]) for s in p["sheets"]) == 39
print("Hualien: 3 candidate XLSX (55), 10 original XLS sheets (39 subtotals), 40 district statistics; all exact.")
