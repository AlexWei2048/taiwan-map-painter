"""Verify the already published Jian split event; print evidence, not an import patch."""
import json, hashlib, sys
from pathlib import Path as P
r=P(__file__).resolve().parent
main,docs,live,base=sys.argv[1:]
main,docs,live=P(main),P(docs),P(live)
sha=lambda b:hashlib.sha256(b).hexdigest()
def read(p):return json.loads(p.read_bytes())
official=read(r/'sources.json')
for f,x in official.items():
    assert sha((docs/f).read_bytes())==x['sha256'],f
mainfile,onlinefile=main/'village-geography.json',live
eventid='hualien-jian-2025-07-01-split'
def evt(p):
    [event]=[x for x in read(p)['administrativeEvents'] if x['id']==eventid]
    return event
e=evt(mainfile)
assert e==evt(onlinefile)
assert e['effectiveFrom']=='2025-07-01' and e['announcementDate']=='2025-05-05' and e['townCode']=='10015050'
assert e['changes']==[['吉安乡',['北昌村'],['北昌村','吉昌村']]] and e['geometryStatus']=='not_certified'
a=read(main/'acceptance.json')
assert a['eventId']==eventid and a['sourceCommit']==e['evidence']['sourceCommit']=='56563be60884bdeb46addf93899947e1c6ecc016'
assert a['verification']['originalBytes']=='not_independently_retrieved'
units=read(r/'evidence.json')['acceptedRows']; review=[]
for group in units:
    path=main/(group['dataset']+'.json')
    d=read(path); assert int(d['year'])==group['year']
    for h in group['originalUnits']:
        [u]=[u for u in d['units'] if u['id']==h['unitId']]
        assert u['nameOfficial']==h['village'] and u['townOfficial']=='吉安鄉'
        assert u.get('stationIds',[])==h['stations'] and u['statistics']==h['statistics']
        assert sum(v[1] for v in u['votes'])==h['statistics']['valid_votes']
    review.append(dict(dataset=group['dataset'],path=f'assets/village-elections/{group["dataset"]}/10015.json',
                       fileSha256=sha(path.read_bytes()),matchedUnitIds=[x['unitId'] for x in group['originalUnits']]))
assert len(review)==8 and sum(len(x['matchedUnitIds']) for x in review)==11
print(json.dumps(dict(eventId=eventid,main=base,liveAssetUrl='https://alexwei2048.github.io/taiwan-map-painter/assets/village-geography.json',
    mainAssetSha256=sha(mainfile.read_bytes()),liveAssetSha256=sha(onlinefile.read_bytes()),
    eventInMainAndLive=e,mainAcceptanceReceipt=e['evidence']['acceptanceReport'],mainAcceptanceReceiptSha256=sha((main/'acceptance.json').read_bytes()),
    checkedOriginals={n:official[n] for n in ['split-notice.pdf','before-after.pdf','nlsc-changes.pdf','directory.json','nlsc.zip']},
    visuallyReviewedPages={'split-notice.pdf':[1],'before-after.pdf':[2]},matchedProductionData=review,
    reviewDisposition='event_already_live_do_not_reimport_evidence_only',
    noNewVoteTotals=True,exactPreSplitBoundaryStillUnavailable=True,postSplitReferenceNotCertifiedForElectionDay=True),ensure_ascii=False,indent=2,sort_keys=True))
