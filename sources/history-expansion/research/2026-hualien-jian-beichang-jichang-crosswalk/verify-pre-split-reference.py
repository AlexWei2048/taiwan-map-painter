#!/usr/bin/env python3
"""Compare an official dated pre-split vector with the pinned post-split reference.
Usage: /usr/bin/python3 verify-pre-split-reference.py v112.zip rawpost.json
Requires GDAL with GEOS. Output is a research receipt, never an election-day claim.
"""
import hashlib
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile
from osgeo import ogr, osr
ogr.UseExceptions()

PRE_SHA = '4ab0c97114524a0f159f25356aaf74dfe6cb486fb4dfcc3a30d4e9934daa09ab'
POST_SHA = '94d4b1567e92745d240e7c02003665cb28796725d12ac1ff2d87c9bdd9358566'
MEMBER = '村里界歷史圖資_112/VILLAGE_NLSC_1120928.shp'
CODE_OLD = '10015050001'
CODE_NEW = '10015050019'

def digest(v):
    return hashlib.sha256(v).hexdigest()

def srs(code):
    s = osr.SpatialReference()
    s.ImportFromEPSG(code)
    s.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    return s

def transform(geom, code):
    geom = geom.Clone()
    if geom.Transform(osr.CoordinateTransformation(srs(code), srs(3826))) != 0:
        raise ValueError('projection failed')
    if not geom.IsValid():
        raise ValueError('invalid geometry')
    return geom

pre, post = map(Path, sys.argv[1:])
assert digest(pre.read_bytes()) == PRE_SHA
assert digest(post.read_bytes()) == POST_SHA
with TemporaryDirectory() as tmp, ZipFile(pre) as z:
    for suffix in ['shp','shx','dbf']:
        member = str(Path(MEMBER).with_suffix('.' + suffix))
        (Path(tmp) / ('old.' + suffix)).write_bytes(z.read(member))
    ds = ogr.Open(str(Path(tmp) / 'old.shp'))
    lyr = ds.GetLayer()
    lyr.SetAttributeFilter(f"VILLCODE IN ('{CODE_OLD}', '{CODE_NEW}')")
    rows = list(lyr)
    assert len(rows) == 1 and rows[0]['VILLCODE'] == CODE_OLD
    old = rows[0].GetGeometryRef().Clone()
    assert old.IsValid()
    old_wkb = digest(old.ExportToWkb())
    old_fid = rows[0].GetFID()
    old = transform(old, 3824)

data = json.loads(post.read_bytes())
assert sorted(f['properties']['villageCode'] for f in data['features']) == sorted([CODE_NEW,CODE_OLD])
parts = {f['properties']['villageCode']: transform(ogr.CreateGeometryFromJson(json.dumps(f['geometry'])),4326) for f in data['features']}
a,b = parts[CODE_OLD], parts[CODE_NEW]
both = a.Union(b)
assert both.IsValid() and a.Intersection(b).GetArea() < 0.01
overlap = old.Intersection(both).GetArea()
out = {
  'taskKey':'village-geography:hualien-jian:2025-07-01-split',
  'sourceArchive': {'date':'2023-09-28','member':MEMBER,'sha256':PRE_SHA,'fid':old_fid,'geometryWkbSha256':old_wkb,'declaredCrs':'EPSG:3824, official metadata; no PRJ in archive','url':'https://opdadm.moi.gov.tw/api/v1/no-auth/resource/api/dataset/16ACD8E3-6A33-4245-95B7-16819EE74DD0/resource/F9B46555-ABB3-4BEF-AD32-1F7717E24207/download'},
  'postSplitSource': {'date':'2026-11-26','sha256':digest(post.read_bytes()),'fixedResearchHead':'247320d037d33feec0ebf8f5f9d0097ab3a83a43'},
  'areaSquareMetresEpsg3826': {k:round(v,3) for k,v in {
     'before':old.GetArea(),'afterUnion':both.GetArea(),'oldOnly':old.Difference(both).GetArea(),
     'unionOnly':both.Difference(old).GetArea(),'overlap':overlap,'postSplitOverlap':a.Intersection(b).GetArea(),
  }.items()},
  'beforeCodes':[CODE_OLD],'afterCodes':[CODE_OLD,CODE_NEW],
  'electionDateBoundaryVerified':False,'votesAllocated':False,
  'referenceOnly':True,'verificationStatus':'dated_source_snapshot_not_election_day',
}
print(json.dumps(out,ensure_ascii=False,indent=2))
