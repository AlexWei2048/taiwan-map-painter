#!/usr/bin/env python3
"""Verify post-election Executive SC/SD evidence against the research baseline."""
from collections import Counter, defaultdict
from decimal import Decimal, ROUND_HALF_UP
import csv
from hashlib import sha256
from html import unescape
from io import StringIO
import json
from pathlib import Path
import re
import sys
from zipfile import ZipFile

F = "registered_voters ballots_cast valid_votes invalid_votes".split()
HERE = Path(__file__).parent
BASE = "https://vote.cec.gov.tw/2026-local/zh-TW/"
# Explicit character normalization for the reviewed locality labels only.
ALIAS = str.maketrans(
    "鄉東鎮寧嶼烏壯圍員結蘭羅蘇頭關豐橫寶裡後龍館銅鑼義橋灣獅線興壇園鹽間魚國愛庫內崙麥勢臺長腳恆萬樹巒頂邊車滿門霧瑪來濱綠島達蓮鳳壽復榮馬區樂華營鳥岡彌濃龜莊蘆鶯峽雙貢棲學將軍歸廟壢楊觀",
    "乡东镇宁屿乌壮围员结兰罗苏头关丰横宝里后龙馆铜锣义桥湾狮线兴坛园盐间鱼国爱库内仑麦势台长脚恒万树峦顶边车满门雾玛来滨绿岛达莲凤寿复荣马区乐华营鸟冈弥浓龟庄芦莺峡双贡栖学将军归庙坜杨观",
)

def table(raw, code):
    text = raw.decode("utf-8")
    assert re.findall(r"資料時間:&nbsp;([^<]+)", text) == ["12/04 13:02"]
    title, = re.findall(r"<b>([^<>]+長選舉 選舉概況)</b>", text)
    heads = [x.strip() for x in re.findall(r"<th\b[^>]*>(.*?)</th>", text, re.S)]
    assert heads == ["行政區","選舉人數","投票數","有效票數","無效票數","投票率%"], (code, heads)
    out = {}
    for tr in re.findall(r"<tr[^>]*>(.*?)</tr>",text,re.S):
        d = [unescape(x).strip() for x in re.findall(r"<td\b[^>]*>(.*?)</td>",tr,re.S)]
        if not d:
            continue
        assert len(d)==6
        n,b,v,i = (int(s.replace(",","")) for s in d[1:5])
        assert n>0 and n>=b==v+i and min(v,i)>=0
        assert (Decimal(100*b)/n).quantize(Decimal(".01"),rounding=ROUND_HALF_UP)==Decimal(d[5])
        k = d[0].translate(ALIAS)
        assert k not in out
        out[k] = (d[0], (n,b,v,i), d[5])
    return title,out

def build():
    d=json.loads(Path("assets/history-2026.json").read_text())
    tasks=json.loads(Path("reports/backfill-task-library.json").read_text())["records"]
    contests={r["contest_id"]:r for r in d["contests"]}
    source_rows=Counter()
    evidence=Counter()
    candidates=Counter()
    by_town=Counter()
    for r in d["candidacies"]:
        candidates[r["contest_id"]]+=r["votes"]
    for r in d["rows"]:
        if r["type"]=="mayor" and r["level"]=="town":
            by_town[(r["county"],r["town"])]+=r["votes"]
    out=StringIO(newline="")
    writer=csv.writer(out,lineterminator="\n")
    writer.writerow(["office","level","contest_id","county","town","official_label","source_file",*F,"turnout_percent_literal","disposition"])
    meta=[]; changes=[]
    def check(x,raw,kown,office,level,contest,county,town,key):
        old=tuple(x[f] for f in F); label,tot,pct=raw
        source_rows[(office,level)]+=1
        assert tot[2]==kown, (contest,town,tot,kown)
        if old != tot:
            changes.append({"contest_id":contest,"county":county,"town":town,"old":old,"official":tot,"sourceFile":key,"turnoutPercent":pct})
            assert key.startswith("SD") and x["turnout_source"]["pendingOfficialTable"]
        pending=(x.get("pending_official_table") is True if office=="mayor" and level=="town" else x.get("turnout_source",{}).get("pendingOfficialTable") is True)
        if pending:
            evidence[(office,level)]+=1
            writer.writerow([office,level,contest,county,town,label,key,*tot,pct,"correction" if old!=tot else "source_only"])
    with ZipFile(HERE/"cec-overviews.zip") as z:
        filenames=sorted(z.namelist())
        assert len(filenames)==28
        for fn in filenames:
            b=z.read(fn); mode=fn[:2]; code=fn[2:7]; mayorid="mayor:"+code
            name=contests[mayorid]["county_name"]
            title,rows=table(b,code)
            office="mayor" if mode=="SC" else "township"
            assert title.split()[0].translate(ALIAS).translate(str.maketrans("縣連雲蘭蓮園門", "县连云兰莲园门")) == name, (title,name)
            ids={r["field"]:r["taskId"] for r in tasks if r["year"]==2026 and r["office"]==office and r["county"].split("／")[0]==name and r["field"] in ("source_verification","geography_verification")}
            assert len(ids)==2, (name,office)
            meta.append(dict(file=fn,county=name,office=office,title=title,rows=len(rows),url=BASE+mode+"/"+fn[2:],locator="選舉概況 tbody",sha256=sha256(b).hexdigest(),taskIds=ids))
            if office=="mayor":
                towns={r["town"]:r for r in d["townProfiles"] if r["county"]==name and r["office"]=="mayor"}
                assert set(rows)==set(towns)|{"總計"},(name,set(rows)^set(towns))
                assert tuple(map(sum,zip(*(rows[t][1] for t in towns))))==rows["總計"][1],name
                check(contests[mayorid],rows["總計"],candidates[mayorid],office,"county",mayorid,name,"",fn)
                for t,x in sorted(towns.items()):
                    check(x,rows[t],by_town[(name,t)],office,"town",mayorid,name,t,fn)
            else:
                towns={r["district_name"]:r for k,r in contests.items() if k.startswith("township:"+code+":")}
                assert set(rows)==set(towns),(name,set(rows)^set(towns))
                for t,x in sorted(towns.items()):
                    k=x["contest_id"]
                    check(x,rows[t],candidates[k],office,"town",k,name,t,fn)
    assert source_rows=={("mayor","county"):22,("mayor","town"):368,("township","town"):64}
    assert evidence=={("mayor","county"):20,("mayor","town"):87,("township","town"):22}
    assert len(changes)==1
    q=changes[0]
    assert (q["contest_id"],q["old"],q["official"])==("township:09007:09007040",(1317,889,881,8),(1317,895,881,14))
    return dict(schemaVersion=1, date="2026-12-07", electionDate="2026-11-28", baseMain="90323fec859265119944fbd1abf00d022fb92145", sourceTimeLiteral="12/04 13:02", sources=meta, discrepancies=changes, checkedRows=sum(source_rows.values()), handoffRows=sum(evidence.values())),out.getvalue()

if __name__=="__main__":
    metadata,data=build()
    encoded=json.dumps(metadata,ensure_ascii=False,indent=2)+"\n"
    for path,content in ((HERE/"sources.json",encoded),(HERE/"turnout-evidence.csv",data)):
        if "--write" in sys.argv: path.write_text(content)
        else: assert path.read_text()==content,path
    print("Checked",metadata["checkedRows"],"official rows; delivered",metadata["handoffRows"],"pending rows; one value correction group.")
