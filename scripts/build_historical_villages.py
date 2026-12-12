#!/usr/bin/env python3
"""Fetch published historical village shapefiles; activate only validated snapshots.
No allocation of votes, no assertion of election-date geometry identity.
"""
import argparse
import hashlib
import io
import json
import re
import sys
import zipfile
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

import requests
import shapefile
from shapely import make_valid, coverage_is_valid, coverage_simplify, union_all
from shapely.geometry import shape
from shapely.ops import transform
from build_current_villages import ROOT, ASSETS, cc, polygons, project, feature, save

REGISTRY = ASSETS / "village-geography.json"
LIMIT = 120 * 1024 * 1024
def acquire(url, output):
    # Only the catalogued official public endpoints, not arbitrary input URLs.
    if not url.startswith("https://opdadm.moi.gov.tw/api/v1/no-auth/resource/api/dataset/"):
        raise ValueError("unexpected historical archive endpoint")
    with requests.get(url, timeout=(20, 75), stream=True) as resp:
        resp.raise_for_status()
        if int(resp.headers.get("Content-Length") or 0) > LIMIT:
            raise ValueError("archive exceeds size limit")
        data = bytearray()
        for chunk in resp.iter_content(1024 * 1024):
            data.extend(chunk)
            if len(data) > LIMIT:
                raise ValueError("archive exceeds size limit")
        raw = bytes(data)
    if not zipfile.is_zipfile(io.BytesIO(raw)):
        raise ValueError("response is not a ZIP shapefile archive")
    output.write_bytes(raw)
    return raw

def normalize(s):
    return cc.convert(str(s or "").strip()).replace("臺", "台")

def convert(raw, entry):
    date = entry["date"]
    yyyy, mm, dd = date.split("-")
    roc = str(int(yyyy) - 1911).zfill(3) + mm + dd
    archive = zipfile.ZipFile(io.BytesIO(raw))
    names = archive.namelist()
    matches = [n for n in names if n.lower().endswith(".shp")
               and re.search(r"(?<!\d)(?:" + roc + "|" + yyyy+mm+dd+r")(?!\d)", n)]
    if len(matches) != 1:
        raise ValueError("expected dated SHP not unique: "+repr(names[:40]))
    shp = matches[0]
    lookup = {n.lower():n for n in names}
    def member(ext):
        item = archive.getinfo(lookup[shp[:-4].lower()+ext])
        if item.file_size > 800 * 1024 * 1024:
            raise ValueError("oversize shapefile member")
        return archive.read(item)
    # The official 1120928 archive has no PRJ. Its supplying dataset explicitly
    # specifies TWD97 geographic coordinates; accept this named official archive
    # for display only after every record passes longitude/latitude bounds checks.
    # Do not invent a PRJ or apply this exception to unrelated archives.
    prj_present = shp[:-4].lower()+".prj" in lookup
    if prj_present:
        prj = member(".prj").decode("ascii", errors="replace").upper()
        if not ("GEOGCS" in prj or "GEOGCRS" in prj) or "PROJCS" in prj or "PROJCRS" in prj:
            raise ValueError("expected geographic coordinate system")
        if not any(k in prj for k in ("TWD97","TAIWAN","WGS_1984","WGS 84","3824")):
            raise ValueError("unexpected geographic datum: "+prj[:200])
        coordinate_evidence = {"prjPresent":True,"wkt":prj}
    elif date=="2023-09-28" and entry["portal"]=="https://data.gov.tw/dataset/130549" and entry["source"].endswith("F9B46555-ABB3-4BEF-AD32-1F7717E24207/download"):
        coordinate_evidence = {"prjPresent":False,"declaredCRS":"TWD97 geographic (EPSG:3824)","source":entry["portal"],"verification":"official dataset metadata plus per-record coordinate bounds; no embedded PRJ"}
    else:
        raise ValueError("missing projection metadata for unreviewed archive")
    cpg = lookup.get(shp[:-4].lower()+".cpg")
    enc = archive.read(cpg).decode("ascii").strip() if cpg else "utf-8"
    enc = {"65001":"utf-8","950":"cp950","BIG5":"cp950"}.get(enc.upper(),enc)
    def reader(encoding):
        return shapefile.Reader(shp=io.BytesIO(member(".shp")),shx=io.BytesIO(member(".shx")),
                                dbf=io.BytesIO(member(".dbf")),encoding=encoding)
    try: records=reader(enc).shapeRecords()
    except UnicodeDecodeError: records=reader("cp950").shapeRecords()
    geo=defaultdict(list); info={}; unnamed=[]; offmap=[]
    # Use the established cartographic projection and offshore insets. Retain raw
    # archive and log any distant parts omitted only from display geometry.
    from shapely.geometry import box
    from build_current_villages import towns
    extent=box(min(f["box"][0] for f in towns.values())-5,min(f["box"][1] for f in towns.values())-5,
               max(f["box"][2] for f in towns.values())+5,max(f["box"][3] for f in towns.values())+5)
    for i, record in enumerate(records):
        a={k.upper():str(v or "").strip() for k,v in record.record.as_dict().items()}
        code=a.get("VILLCODE","");name=a.get("VILLNAME","");tid=a.get("TOWNCODE","") or code[:8]
        if not name and (a.get("NOTE")=="未編定村里" or not code):
            unnamed.append({"row":i+1,"code":code,"townId":tid,"note":a.get("NOTE","")})
            continue
        county=normalize(a.get("COUNTYNAME"));town_name=normalize(a.get("TOWNNAME"))
        if not (re.fullmatch(r"\d{11}",code) and re.fullmatch(r"\d{8}",tid) and code.startswith(tid)
                and name and county and town_name):
            raise ValueError("bad dated administrative record "+repr((i,a)))
        if a.get("COUNTYCODE") and a["COUNTYCODE"] != code[:5]:
            raise ValueError("county code disagreement "+repr((i,a)))
        town={"id":tid,"name":town_name,"county":county}
        meta=(tid,town_name,county,normalize(name),name)
        if code in info and info[code]!=meta: raise ValueError("conflicting official identity "+code)
        info[code]=meta
        g=shape(record.shape.__geo_interface__)
        if g.is_empty or not (110<g.bounds[0]<130 and 10<g.bounds[1]<30):
            raise ValueError("unexpected bounds "+repr((code,g.bounds)))
        g=transform(lambda x,y:project(x,y,county,tid),g)
        ps=polygons(make_valid(g))
        if not ps: raise ValueError("no polygons "+code)
        for poly in ps:
            if extent.intersects(poly): geo[code].append(poly)
            else: offmap.append({"code":code,"name":name,"reason":"detached polygon outside display extent"})
    groups=defaultdict(list)
    for code, meta in info.items(): groups[code[:5]].append(code)
    if len(info)<7000 or len(groups)!=22:
        raise ValueError("incomplete nationwide archive "+repr((len(info),len(groups))))
    rows={}; modes={}
    for county,codes in sorted(groups.items()):
        codes.sort()
        if not all(geo[c] for c in codes): raise ValueError("missing displayed polygon "+county)
        gs=[union_all(geo[c]) for c in codes]
        if coverage_is_valid(gs):
            simplified=list(coverage_simplify(gs,0.035))
            if all(not g.is_empty and g.is_valid for g in simplified):
                gs=simplified; modes[county]="coverage"
        modes.setdefault(county,"original")
        rows[county]=[]
        for code,g in zip(codes,gs):
            tid,town_name,county_name,name,official=info[code]
            if g.is_empty or not g.is_valid: raise ValueError("invalid display geometry "+code)
            x=feature(g,code,{"id":tid,"name":town_name,"county":county_name},name)
            x["nameOfficial"]=official
            rows[county].append(x)
    if sum(map(len,rows.values()))!=len(info): raise ValueError("duplicate or missing display geometry")
    out=ASSETS/"village-history"/date
    out.mkdir(parents=True,exist_ok=True)
    files={}
    for county,features in rows.items():
        target=out/(county+".json")
        save(target,features);files[county]=str(target.relative_to(ROOT))
    meta={"version":entry["version"],"date":date,"status":"historical_reference","available":True,
          "source":entry["source"],"portal":entry["portal"],"sha256":hashlib.sha256(raw).hexdigest(),
          "archiveMember":shp,"count":len(info),"sourceRecords":len(records),"countyFiles":files,
          "countyCounts":{c:len(x) for c,x in rows.items()},"townCount":len({x[0] for x in info.values()}),
          "unnamedRecords":unnamed,"displayOmittedParts":offmap,"simplification":modes,
          "electionDateIdentity":"unverified","coordinateEvidence":coordinate_evidence}
    save(out/"metadata.json",meta)
    return meta

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--archive-dir",default="artifacts/village-history-intake")
    ap.add_argument("--date",action="append",choices=["2023-09-28","2024-09-28"])
    ap.add_argument("--reuse-archives",action="store_true")
    args=ap.parse_args()
    output=ROOT/args.archive_dir
    output.mkdir(parents=True,exist_ok=True)
    registry=json.loads(REGISTRY.read_text(encoding="utf-8"))
    catalog=registry["historicalSourceDiscovery"]["catalog"]
    versions={v["version"]:v for v in registry.get("versions",[])}
    attempts=[]
    for entry in catalog:
        if args.date and entry["date"] not in args.date: continue
        record={"date":entry["date"],"source":entry["source"],"checkedAt":datetime.now(timezone.utc).isoformat()}
        try:
            target=output/(entry["date"]+".zip")
            raw=target.read_bytes() if args.reuse_archives and target.is_file() else acquire(entry["source"],target)
            record.update(archiveAcquired=True,sha256=hashlib.sha256(raw).hexdigest(),archiveBytes=len(raw))
            if not zipfile.is_zipfile(io.BytesIO(raw)): raise ValueError("cached source is not ZIP")
            record["shapefileMembers"]=[n for n in zipfile.ZipFile(io.BytesIO(raw)).namelist() if n.lower().endswith(".shp")]
            meta=convert(raw,entry)
            versions[meta["version"]]=meta
            record.update(status="imported_reference",sha256=meta["sha256"],count=meta["count"],archiveMember=meta["archiveMember"])
            entry["status"]="imported_reference"
        except Exception as ex:
            record.update(status="downloaded_quarantined" if record.get("archiveAcquired") else "download_failed",error=str(ex)[:1000])
            if record.get("archiveAcquired"): entry["status"]="downloaded_quarantined"
        attempts.append(record)
        print(json.dumps(record,ensure_ascii=False),flush=True)
    (output/"attempts.json").write_text(json.dumps(attempts,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    if not any(a["status"]=="imported_reference" for a in attempts):
        return 2
    registry["versions"]=sorted(versions.values(),key=lambda v:v["date"])
    registry["historicalSourceDiscovery"]["importAttempts"]=attempts
    REGISTRY.write_text(json.dumps(registry,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    return 0

if __name__=="__main__":
    sys.exit(main())
