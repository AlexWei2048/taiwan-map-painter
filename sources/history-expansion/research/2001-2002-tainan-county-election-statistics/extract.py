"""Extract the four two-page official tables without changing existing data."""
from pathlib import Path
import csv
import hashlib
import io
import re
import subprocess
import sys
import unicodedata

SHA256 = "df030889428b0d546b39084bb741fec669bef27cbcf62aef35e75f56db22d14a"
LABELS = dict(zip(
    "總計 新營市 鹽水鎮 白河鎮 柳營鄉 後壁鄉 東山鄉 麻豆鎮 下營鄉 六甲鄉 官田鄉 大內鄉 佳里鎮 學甲鎮 西港鄉 七股鄉 將軍鄉 北門鄉 新化鎮 善化鎮 新市鄉 安定鄉 山上鄉 玉井鄉 楠西鄉 南化鄉 左鎮鄉 仁德鄉 歸仁鄉 關廟鄉 龍崎鄉 永康市".split(),
    "全县 新营市 盐水镇 白河镇 柳营乡 后壁乡 东山乡 麻豆镇 下营乡 六甲乡 官田乡 大内乡 佳里镇 学甲镇 西港乡 七股乡 将军乡 北门乡 新化镇 善化镇 新市乡 安定乡 山上乡 玉井乡 楠西乡 南化乡 左镇乡 仁德乡 归仁乡 关庙乡 龙崎乡 永康市".split()
))
# Run from anywhere: python extract.py REPORT.pdf > township-observations.csv
def extract(pdf):
    assert hashlib.sha256(Path(pdf).read_bytes()).hexdigest() == SHA256
    txt = subprocess.check_output(["pdftotext", "-layout", "-f", "32", "-l", "39", pdf, "-"], text=True)
    pages = unicodedata.normalize("NFKC", txt).split("\f")
    offices = ["legislative", "mayor", "council", "township"]
    yield ["office","town_source","town","stations","kmt","dpp","pfp","independent_and_other",
           "registered","cast","valid","invalid","issued_not_cast","issued","unused",
           "turnout_pct_printed","pdf_pages"]
    for i, office in enumerate(offices):
        a,b = pages[2*i:2*i+2]
        left,right = [],[]
        for line in a.splitlines():
            m = re.fullmatch(r"\s*([^\d]+?)\s+(\d[\d\s.]*)", line)
            if m:
                town = re.sub(r"\s+","",m.group(1))
                if town in LABELS:
                    left.append((town, m.group(2).split()))
        for line in b.splitlines():
            if re.fullmatch(r"\s*[\d.\s]+%\s*",line):
                right.append(line.split())
        assert [x[0] for x in left] == list(LABELS) and len(right) == 32, (office,len(left),len(right))
        for (town,l), r in zip(left,right):
            if office == "mayor":
                assert len(l)==9 and len(r)==9
                pfp,other = "",l[7]
                v,inv,cast,nc,issued,unused,reg,pct = r[1:]
            else:
                assert len(l)==10 and len(r)==11
                pfp,other=l[7],r[0]
                v,inv,cast,nc,issued,unused,reg,pct = r[3:]
            yield [office,town,LABELS[town],l[0],l[1],l[4],pfp,other,reg,cast,v,inv,nc,issued,unused,pct[:-1],f"{32+2*i}-{33+2*i}"]

if __name__ == "__main__":
    s = io.StringIO(newline="")
    csv.writer(s,lineterminator="\n").writerows(extract(sys.argv[1]))
    print(s.getvalue(),end="")
