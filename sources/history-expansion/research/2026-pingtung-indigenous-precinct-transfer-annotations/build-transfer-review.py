"""Classify pre-existing transfer annotations, without assigning a single vote."""
import csv, hashlib, json, sys
from pathlib import Path
from collections import Counter
root=Path(__file__).resolve().parent
base=sys.argv[1]
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def read(n):
    with (root/n).open() as f:return list(csv.DictReader(f,delimiter='\t'))
for manifest in ('CHECKSUMS.sha256','ONLINE-CHECKSUMS.sha256'):
    for ln in (root/manifest).read_text().splitlines():
        h,f=ln.split(maxsplit=1)
        assert sha(root/f)==h
rows=read('moves.tsv'); online=read('online-check.tsv')
assert len(rows)==len(online)==150
out=[]; counts=Counter(); strong=Counter(); sites=set()
for line,(r,o) in enumerate(zip(rows,online,strict=True),2):
    bl=r['ballot_code_from_parentheses']; tag={'plains':'平地','mountain':'山地'}[bl]
    v=r['village_from_note'];  origin=r['source_station']; dest=r['receiving_station']
    assert (bl,v,origin,dest)==tuple(o[k] for k in ('ballot','village','source_station','receiving_station'))
    assert o['odt_note_matches']=='True' and r['assessment']==o['paper_return_assessment']
    assert r['election_date']=='2026-11-28' and origin!=dest
    k=(bl,v,origin,dest)
    assert k not in sites
    sites.add(k)
    src=json.loads(o['online_source_rows']); rec=json.loads(o['online_receiving_rows'])
    ends_in=[a for a in src if a[0]==v and f'不含{tag}原住民議員' in a[1]]
    ends_out=[a for a in rec if a[0]==v and f'{tag}原住民議員異動至本所' in a[1]]
    shared={tuple(a[2:]) for a in ends_in}&{tuple(b[2:]) for b in ends_out}
    strict=bool(shared) and r['assessment']=='corroborated_label_not_allocation'
    if strict:
        assert len(shared)==1 and o['online_receiving_assessment']=='explicit_move'
        status='supported_transfer_annotation_no_bounds_or_allocation'
        strong[bl]+=1
    elif r['assessment']!='corroborated_label_not_allocation':
        status='held_paper_or_reporting_discrepancy'
    elif o['online_receiving_assessment']=='receiving_label_only':
        status='held_label_only_no_explicit_move'
    else:
        status='held_destination_no_same_label'
    counts[status]+=1
    out.append(dict(ballot=bl,village=v,town=r['historical_town_of_receiving_station'],origin=origin,destination=dest,
      evidenceTier=status,sourceLine=line,physicalPdfPage=int(r['notice_page']),pdfTableRow=r['notice_table_row'],splitPdfRow=r['split_pdf_row'],
      paperOriginalNote=r['original_note_phrase'],odtMatchesPdf=True,officialWholeReportLabel=r['final_report_label'],
      officialOpeningPages=r['final_report_pdf_pages'],onlineOriginRows=src,onlineDestinationRows=rec,
      sharedVillageKeys=[dict(villageCode=li,townCode=dep) for li,dep in sorted(shared)],
      priorPaperAssessment=r['assessment'],priorOnlineAssessment=o['online_receiving_assessment'],
      proposeExactNeighborhoodOrHistoricalBoundary=False,allocateOrAddVotes=False))
assert counts=={'supported_transfer_annotation_no_bounds_or_allocation':72,
                'held_label_only_no_explicit_move':56,'held_destination_no_same_label':19,'held_paper_or_reporting_discrepancy':3}
print(json.dumps(dict(base=base,countyCode='10013',electionDate='2026-11-28',
    kind='evidence_review_only_no_production_patch',counts=counts,supportedByBallot=strong,
    sources={'paper':json.loads((root/'sources.json').read_text()),'online':json.loads((root/'online-sources.json').read_text())},
    transferAnnotations=out,
    limitations=['PDF与ODT属同一通知，线上分票种范围与开票均属选务机关，不作三源独立。','72条同时确认同代码移出与移入，不认证邻界或单里票数；另78条不生成迁入建议。','宝厝、香杨、崎峯三处按原案隔离；不覆盖#865，不改变#873裁定，无新增票。']),ensure_ascii=False,sort_keys=True,separators=(',',':')))
