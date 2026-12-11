"""Import the official current village boundaries; never modify historic layers."""
import hashlib
import io
import json
import math
import re
import sys
import zipfile
from collections import defaultdict
from pathlib import Path
from urllib.parse import quote
import requests
import shapefile
from opencc import OpenCC
from shapely import make_valid, coverage_is_valid, coverage_simplify, union_all
from shapely.geometry import shape, Polygon, MultiPolygon
from shapely.ops import transform

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"
DATE = "2026-11-26"
URL = "https://maps.nlsc.gov.tw/download/" + quote("村(里)界(TWD97經緯度).zip")
cc = OpenCC("t2s")
base = json.loads((ASSETS / "map-base.json").read_text())
towns = {f["id"]: f for f in base["towns"]}
def polygons(g):
    if g.geom_type == "Polygon":
        return [g]
    if hasattr(g, "geoms"):
        return [p for q in g.geoms for p in polygons(q)]
    return []

def project(lon, lat, county, town_id):
    # Match taiwan-atlas rotated Mercator and the established offshore insets.
    center = (120.97, 23.60, 275, 300)
    if county == "澎湖县": center = (119.53, 23.47, 65, 500)
    elif county == "金门县": center = (118.38, 24.44, 80, 190)
    elif county == "连江县": center = (120.22, 26.16, 80, 80)
    if town_id == "09020060": center = (119.45, 24.98, 125, 175)
    cl, cp, tx, ty = center
    lam, phi, dp = map(math.radians, (lon-cl, lat, -cp))
    x, y, z = math.cos(lam)*math.cos(phi), math.sin(lam)*math.cos(phi), math.sin(phi)
    k = z*math.cos(dp)+x*math.sin(dp)
    return tx+10000*math.atan2(y,x*math.cos(dp)-z*math.sin(dp)), ty-10000*math.atanh(k)

def point(p):
    return [round(float(v), 2) for v in p]

def ring(coords):
    ps = [point(p) for p in coords]
    ps = [p for i,p in enumerate(ps) if i==0 or p!=ps[i-1]]
    if len(set(map(tuple,ps))) < 3:
        return ""
    return "M"+"L".join(",".join(str(v) for v in p) for p in ps)+"Z"

def feature(g, code, town, name):
    paths = []
    for p in polygons(g):
        outer = ring(p.exterior.coords)
        if outer:
            paths.append(outer + "".join(ring(r.coords) for r in p.interiors))
    assert paths, (code, "empty geometry at display precision")
    anchor = g.representative_point()
    return {"id":code,"county":town["county"],"name":name,
            "town":town["name"],"townId":town["id"],"scope":town["name"]+name,
            "d":"".join(paths),"box":point(g.bounds),"center":point(g.centroid.coords[0]),
            "labelAnchor":point(anchor.coords[0])}

def save(path, obj):
    path.write_text(json.dumps(obj,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")

def main():
    if len(sys.argv)>1: raw=Path(sys.argv[1]).read_bytes()
    else:
        response=requests.get(URL,timeout=(30,300));response.raise_for_status();raw=response.content
    digest=hashlib.sha256(raw).hexdigest()
    archive=zipfile.ZipFile(io.BytesIO(raw))
    names=archive.namelist()
    candidates=[n for n in names if n.lower().endswith(".shp") and re.search(r"(1151126|20261126)",n)]
    assert len(candidates)==1, ("Expected official 2026-11-26 shapefile; refusing an unverified version",names)
    shp=candidates[0]
    names_by_lower={n.lower():n for n in names}
    def member(ext):
        return archive.read(names_by_lower[shp[:-4].lower()+ext])
    prj=member(".prj").decode("ascii",errors="replace")
    assert "GEOGCS" in prj.upper() or "GEOGCRS" in prj.upper(),prj
    assert "PROJCS" not in prj.upper() and "PROJCRS" not in prj.upper(),prj
    cpg=names_by_lower.get(shp[:-4].lower()+".cpg")
    enc=archive.read(cpg).decode("ascii").strip() if cpg else "utf-8"
    enc={"65001":"utf-8","950":"cp950","BIG5":"cp950"}.get(enc.upper(),enc)
    def reader(encoding):
        return shapefile.Reader(shp=io.BytesIO(member(".shp")),shx=io.BytesIO(member(".shx")),dbf=io.BytesIO(member(".dbf")),encoding=encoding)
    sf=reader(enc)
    try: records=sf.shapeRecords()
    except UnicodeDecodeError:
        sf=reader("cp950");records=sf.shapeRecords()
    geo=defaultdict(list); info={}; unnamed=[]; offmap=[]
    # Preserve the site's existing cartographic extent; only detached polygon parts
    # wholly outside that extent are omitted from the display geometry.
    from shapely.geometry import box
    extent=box(min(f['box'][0] for f in towns.values())-5,min(f['box'][1] for f in towns.values())-5,max(f['box'][2] for f in towns.values())+5,max(f['box'][3] for f in towns.values())+5)
    for i,record in enumerate(records):
        a={k.upper():str(v or "").strip() for k,v in record.record.as_dict().items()}
        code=a.get("VILLCODE","");name=a.get("VILLNAME","");tid=a.get("TOWNCODE","") or code[:8]
        if not name and (a.get("NOTE")=="未編定村里" or not code):
            unnamed.append({"record":i+1,"code":code,"townId":tid,"note":a.get("NOTE","")});continue
        assert re.fullmatch(r"\d{11}",code) and name and tid in towns and code.startswith(tid),(i,a)
        town=towns[tid]
        assert cc.convert(a.get("COUNTYNAME","")).replace("臺","台")==town["county"],(i,a,town["county"])
        n=cc.convert(name).replace("臺","台")
        assert code not in info or info[code]==(tid,n),(i,code)
        info[code]=(tid,n)
        g=shape(record.shape.__geo_interface__)
        assert not g.is_empty and 110<g.bounds[0]<130 and 10<g.bounds[1]<30,(code,g.bounds)
        g=transform(lambda x,y:project(x,y,town["county"],tid),g)
        ps=polygons(make_valid(g))
        assert ps,(code,"no polygons")
        for poly in ps:
            if not extent.intersects(poly):
                offmap.append({'code':code,'name':n,'projectedBounds':point(poly.bounds),'reason':'detached polygon outside existing display extent'})
            else: geo[code].append(poly)
    assert len(info)>7000 and {tid for tid,n in info.values()}==set(towns),("Coverage",len(info),set(towns)-{tid for tid,n in info.values()})
    groups=defaultdict(list)
    for code,(tid,n) in info.items():groups[towns[tid]["county"]].append(code)
    assert len(groups)==22
    rows=[]; simplification={}
    for county,codes in sorted(groups.items()):
        codes.sort()
        assert all(geo[c] for c in codes), (county, 'named village without in-map geometry')
        gs=[union_all(geo[c]) for c in codes]
        # Only simplify as a coverage, not individual village boundaries.
        if coverage_is_valid(gs):
            simplified=list(coverage_simplify(gs,0.035))
            if all(not g.is_empty and g.is_valid for g in simplified):
                gs=simplified;simplification[county]="coverage"
        simplification.setdefault(county,"original")
        for code,g in zip(codes,gs):
            tid,n=info[code]
            assert g.is_valid and not g.is_empty,code
            rows.append(feature(g,code,towns[tid],n))
    assert len(rows)==len(info)==len({r["id"] for r in rows})
    # Five deterministic shards; preserve each village and all nondegenerate rings.
    size=math.ceil(len(rows)/5)
    for i in range(5):
        save(ASSETS / f"map-villages-current-{i+1}.json",rows[i*size:(i+1)*size])
    meta={"date":DATE,"count":len(rows),"parts":5,"source":URL,"sha256":digest,
          "archiveMember":shp,"countyCount":len(groups),"townCount":len(towns),
          "unnamedRecords":unnamed,"sourceRecords":len(records),"displayOmittedParts":offmap,"simplification":simplification}
    save(ASSETS/"map-villages-current.json",meta)
    print(json.dumps(meta,ensure_ascii=False,indent=2))

if __name__=="__main__": main()
