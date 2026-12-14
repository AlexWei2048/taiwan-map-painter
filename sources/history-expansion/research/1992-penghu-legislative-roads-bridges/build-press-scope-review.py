"""Read-only candidate evidence from two contemporary publications, not official precinct returns."""
import csv, json, hashlib, subprocess, sys
from pathlib import Path
from collections import Counter,defaultdict
r=Path(__file__).resolve().parent
d,m,base=sys.argv[1:]; d,m=Path(d),Path(m)
def read(x):return json.loads(x.read_bytes())
def sha(x):return hashlib.sha256(x.read_bytes()).hexdigest()
p1,p2=map(read,(d/'614.json',d/'615.json'))
assert sha(d/'614.json')=='1327432a4d78b6dc3168bc261b378e9a17f31bcf2a7b004b887c221715e153a4'
assert sha(d/'615.json')=='67f266a099d70c911ecd0b37bc242ba5f78b0c84f783fb1da79cd7e450f132a9'
raw=read(r/'evidence.json')
assert sha(d/'magazine.jpg')==raw['source']['sha256']
assert sha(d/'newspaper-full.jpg')==p1['source']['sha256']==p2['source']['sha256']
assert 'OK: 107 stations / 321 cells' in subprocess.check_output([sys.executable,str(r/'verify.py'),str(d/'614.json'),str(d/'615.json')]).decode()
f=m/'history-legislative-1992.json'; local=m/'history-legislative-1992-local.json'; turnout=m/'history-legislative-turnout-1992.json'
current=read(f); contest='legislative:1992:regional:澎湖县:澎湖县'
parts=sorted((x for x in current['candidacies'] if x['contest_id']==contest),key=lambda x:int(x['ballot_number']))
assert [x['votes'] for x in parts]==raw['county_printed']
[dist]=[x for x in read(local)['ballots']['regional']['districts'] if x['county']=='澎湖县']
translate={'马公市':'馬公市','湖西乡':'湖西鄉','白沙乡':'白沙鄉','西屿乡':'西嶼鄉','望安乡':'望安鄉','七美乡':'七美鄉'}
regional={translate[n]:(v,s) for n,v,s in dist['towns']}
assert {n:v[0] for n,v in regional.items()}==raw['town_printed']
county=read(turnout)['ballots']['regional']['county']['澎湖县']
assert county==[64492,44916,44393,523] and county[0]==raw['registered_printed']
n={row['station']:row['votes'] for e in (p1,p2) for row in e['stations']}
n[66][2]=21
records=[]; counts=Counter(); grouped=defaultdict(Counter)
with (r/'station-comparison.csv').open() as stream:
    source=csv.reader(stream); next(source)
    for pos,(st,town,label,*vals) in enumerate(source,2):
        st=int(st); votes=list(map(int,vals))
        for i,x in enumerate(votes):
            old=n[st][i]; reason=None
            if old!=x:reason='station_variant_258_vs_285'
            if town=='湖西鄉' and i==1:reason='whole_town_candidate_sum_exceeds_official_one_vote'
            counts[reason or 'contemporary_sources_agree_for_review']+=1
            if not reason:grouped[town][i+1]+=x
            records.append(dict(station=st,townOriginal=town,printedVillageLabel=label,
              candidateId=parts[i]['candidacy_id'],ballotNumber=i+1,
              magazineVotes=x,newspaperVotes=old,
              reviewValue=x if not reason else None,disposition=reason or 'matching_transcription_not_official_precinct_certification',
              sourcePosition={'magazinePrintedPage':19,'newspaperPrintedPage':3,'candidateColumn':i+1,'structuredCsvLine':pos},
              recordedMainStationValue=None))
assert counts=={'contemporary_sources_agree_for_review':298,'station_variant_258_vs_285':1,'whole_town_candidate_sum_exceeds_official_one_vote':22}
assert all(grouped[town][i+1]==vals[0][i] for town, vals in regional.items() for i in range(3)
           if not (town=='湖西鄉' and i==1 or town=='馬公市' and i==0))
assert grouped['馬公市'][1]+258==11482
print(json.dumps(dict(schema='penghu1992-precinct-press-review/v1',kind='research_transcription_review_not_import',
 mainBaseline=base,taskId='88a359c4d2ec3854881108bd',electionDate='1992-12-19',contestId=contest,
 source={'magazine':raw['source'],'newspaper':p1['source']},
 baselineSha256={x.name:sha(x) for x in (f,local,turnout)},countyRegisteredCastValidInvalid=county,
 officialTownControls=regional,sourceStatus={'localPress':'two contemporary publications with independence unproved','nccu':'existing NCCU-derived project town subtotal control, not a precinct source','cec':'precinct original not located','taiwanvotes':'precinct independently unchecked'},
 fieldCounts=counts, cells=records, policy=dict(formalCandidateWrites=0,geographyVerified=False,
      administrativeLabelDoesNotEstablishLegalScope=True),
 notes=['298格供审阅，不是正式可发布逐所票。西文22所1号保留258和285；258与两级已知合计相符但先不定值。湖西2号22所都不任意扣1票。','既有乡、县票及四项不重报，纸本未给逐所实投及无效。#614/#615原印转录保留。']),ensure_ascii=False,sort_keys=True,separators=(',',':')))
