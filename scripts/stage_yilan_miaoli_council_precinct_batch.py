#!/usr/bin/env python3
"""Stage accepted #938 two-county replay artifact in disposable checkout only."""
import argparse,hashlib,io,json,zipfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
BASE='a84d19e52a11e3861acff7596496718d47790411'
HEAD='01df57a8433650d5cae0e339eef7794a533c9512'
ARTIFACT=16741572044
DIGEST='09f6f7682895806ec3824c4a2952465d74a0c9ca9bd8eaed74312f01848d0eec'
BALLOTS=('regional','plains','mountain')
CONFIG={
'10002':{'prs':[713,719,720],'heads':{'713':'2cbdc35ec57b1a3784cdfc62454568089c75dc30','719':'5a3c0f460c4f134dc51af784a9ce1377b35d552b','720':'60230ad5cfb3308a22ec6d0b080eef5615ad9438'},'rows':436,'villages':237,'votes':[2812,436,872],'sha':['82e0c4c62aa1739c4b02b65870d5d241556403d545170766ea12bb71c49bbcaa','01284eb5d33e030092e2b9bdbef83f60b6e81ecd454fcbff764192c93947ed8b','e4d6e5c6e673462c024df11f1f8f9d8bfa77f09a1638bc85daa965f156279e4d']},
'10005':{'prs':[731,735,738],'heads':{'731':'ce3efd25bdd4dc8048b3e0e1882500f00dffc3fc','735':'51b19cb2725eb0c2d939163c3d917a4c51e1de37','738':'f19bc6131b42312519685c7cd5a57b59a89ee68e'},'rows':508,'villages':277,'votes':[5250,1016,1016],'sha':['09cdba330809859a632cfccd0995eae7c908191593a734bfaf40657930fe7fc9','5440f9b0d5d1dece812e1276618463e58140eccbae48cd104390e986a5e47e03','3ceeca083da3c6286c61bd28f74aa10c63188737dbd7c248543b8da8b6705d20']}}
DIR=ROOT/'assets/village-precincts'
def sha(b):return hashlib.sha256(b).hexdigest()
def blob(b):return hashlib.sha1(('blob '+str(len(b))+'\0').encode()+b).hexdigest()
def read(p):return json.loads(p.read_bytes())
def write(p,x):
 b=(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n').encode();p.write_bytes(b);return sha(b)
def main():
 p=argparse.ArgumentParser();p.add_argument('artifact',type=Path);a=p.parse_args()
 raw=a.artifact.read_bytes();assert sha(raw)==DIGEST
 with zipfile.ZipFile(io.BytesIO(raw)) as z:
  names={n for n in z.namelist() if not n.endswith('/')}
  assert names=={'verification.json',*(c+'/'+b+'.json' for c in CONFIG for b in BALLOTS)},names
  data={n:z.read(n) for n in names}
 v=json.loads(data['verification.json'])
 assert (v['status'],v['baseline'],v['productionWrites'],v['totalStationRows'],v['totalVoteCells'],v['statisticsFields'],v['existingStationBallotKeys'],v['overlapStationBallotKeys'])==('official_replay_passed_candidate_only',BASE,0,2832,11402,11328,40208,0)
 oldpath=DIR/'2026-council-intake.json';oldraw=oldpath.read_bytes()
 assert blob(oldraw)=='6bd2bed034f92c19e41476efc1b176895749bedb'
 old=json.loads(oldraw);held=old['held'].copy()
 assert (old['totals']['stationRows'],old['totals']['voteCells'])==(40208,243432)
 assert old['sourceArchive']==v['sourceArchive'] and old['historySha256']==sha((ROOT/'assets/history-2026.json').read_bytes())
 assert not set(CONFIG)&{c['code'] for c in old['counties']}
 reports={c['countyCode']:c for c in v['counties']};assert reports.keys()==CONFIG.keys()
 counties=[]
 for code,cfg in CONFIG.items():
  c=reports[code];assert c['sourcePRs']==cfg['prs'] and c['regionalVillagesChecked']==cfg['villages'] and not c['scopeDifferences']
  assert c['outputSha256']==dict(zip(BALLOTS,cfg['sha']))
  assert c['villageShardSha256']==sha((ROOT/f'assets/village-elections/2026-council-regional/{code}.json').read_bytes())
  counties.append(dict(code=code,county=c['county'],researchPR=cfg['prs'][1],researchPRs=cfg['prs'],sourceHead=cfg['heads'][str(cfg['prs'][1])],sourceHeads=cfg['heads'],
   member=c['workbook']['member'],workbookSha256=c['workbook']['sha256'],packageSha256=c['outputSha256'],manifestSha256=sha(data['verification.json']),villageShardSha256=c['villageShardSha256'],
   districts=c['districts'],regionalVillagesChecked=c['regionalVillagesChecked'],counts=dict(continuationRows=sum(x['continuationRows'] for x in c['counts'].values()),stationRows=c['totalStationRows'],voteCells=c['totalVoteCells']),
   ballots={b:dict(stationRows=c['counts'][b]['stationRows'],voteCells=c['counts'][b]['voteCells']) for b in BALLOTS},primary=v['primary'],sourceReview='independent_official_xls_replay_against_fixed_web_transcriptions',candidateArtifact=ARTIFACT,fixedSources=c['fixedSources'],townSubtotals=sum(x['townSubtotals'] for x in c['counts'].values())))
 for i,b in enumerate(BALLOTS):
  f,=[x for x in old['files'] if x['ballot']==b];path=ROOT/f['file']
  assert sha(path.read_bytes())==f['sha256']
  layer=read(path);rows=layer['stations']
  assert len(rows)==f['stationRows'] and sum(len(x['votes']) for x in rows)==f['voteCells']
  assert all(x['countyCode'] not in CONFIG for x in rows)
  new=[]
  for county in counties:
   code=county['code'];cfg=CONFIG[code];raw=data[code+'/'+b+'.json'];assert sha(raw)==cfg['sha'][i]
   c=json.loads(raw);assert (c['status'],c['date'],c['countyCode'],c['ballot'],c['sourcePRs'])==('candidate_not_production','2026-11-28',code,b,cfg['prs'])
   assert c['sourceWorkbook']==county['member'] and c['workbookSha256']==county['workbookSha256']
   rr=c['stations'];assert len(rr)==cfg['rows'] and sum(len(x['votes']) for x in rr)==cfg['votes'][i]
   assert len({x['station'] for x in rr})==cfg['rows'] and all(x['countyCode']==code and ((x['unitId'] is not None)==(b=='regional')) for x in rr)
   new.extend(rr);layer['source']['counties'].append({k:county[k] for k in ('code','researchPR','sourceHead','member','workbookSha256','packageSha256')})
  assert len({(x['countyCode'],x['contestId'],x['station']) for x in rows+new})==len(rows)+len(new)
  layer['stations']=rows+new;layer['coverage']='ten_counties_only; regional_taichung_d4_excluded; special_ballots_no_village_allocation'
  f['sha256']=write(path,layer);f['stationRows']+=len(new);f['voteCells']+=sum(len(x['votes']) for x in new)
  assert read(path)['stations'][:len(rows)]==rows
 old['priorRelease']={'pr':936,'merge':BASE,'voteCells':243432,'stationRows':40208}
 old['priorReleaseManifestSha256']=sha(oldraw);old['baselineMain']=BASE;old['counties'].extend(counties)
 for c in counties:
  for k,n in c['counts'].items():old['totals'][k]+=n
  old['regionalMappedUnitsChecked']+=c['regionalVillagesChecked']
 old['newPrecinctVoteCells']=11402;old['newPrecinctStationRows']=2832
 old['candidateAcceptance']={'pr':938,'head':HEAD,'run':49268022342,'artifact':ARTIFACT,'artifactSha256':DIGEST}
 assert old['held']==held and (old['totals']['stationRows'],old['totals']['voteCells'],old['totals']['continuationRows'])==(43040,254834,783)
 write(oldpath,old);print(json.dumps({'stagedVoteCells':11402,'stagedStationBallotRows':2832,'oldVoteCellsUnchanged':243432,'totalVoteCells':254834,'productionWrites':0}))
if __name__=='__main__':main()
