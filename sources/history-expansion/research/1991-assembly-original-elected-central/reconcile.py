"""Compare the published winners against the candidate archive inventory."""
from pathlib import Path
import csv, json
from collections import Counter, defaultdict

here = Path(__file__).resolve().parent
root = here.parents[3]
def load(path):
    data = json.loads((root / path).read_text())
    return data.get('archive1991', data)
inventory = load('reports/history-expansion-national-assembly-1991-roster-inventory.json')
seat = load('sources/history-expansion/national-assembly-1991-seat-distribution-staging.json')
source_paths = {(x['county'],x.get('number')):x for x in inventory['districts']}
eastern='sources/history-expansion/national-assembly-1991-east-islands-minority-secondary-staging.json'
aliases={'林厚':'林熺厚','楊嘉獻':'楊嘉猷'}
counters=Counter()
seat_counter=defaultdict(Counter)
seen=set()
results=[]
dpp='民主進步黨'
kmt='中國國民黨'
np='全國民主非政黨聯盟'
for r in csv.DictReader((here/'notice-transcription.csv').open()):
    county=r['county_as_printed'].replace('台','臺')
    number=int(r['district']) if r['district'] else None
    ballot=r['ballot']
    index=source_paths[county,number] if ballot=='regional' else None
    path=index['sourceFile'] if index else eastern
    data=load(path)
    ds=[d for d in data['districts'] if (d.get('ballot') or 'regional')==ballot and d.get('number')==number and (not index or (d.get('county') or data.get('county'))==county)]
    assert len(ds)==1,(county,number,ballot,path)
    name=r['name_as_printed']
    matches=[c for c in ds[0]['candidates'] if c['name'] in (name, aliases.get(name))]
    assert len(matches)<=1
    prior=matches[0] if matches else {}
    if prior:
        counters['elected_match' if prior.get('elected') is True else 'elected_conflict']+=1
        if prior.get('elected') is not True: print('winner review:', county,number,name)
    vote=int(r['votes_as_read']) if r['votes_as_read'] else None
    if vote is not None and prior.get('votes')==vote:
        counters['votes_match']+=1
    elif vote is not None:
        print('review:',county,number,name,vote,prior.get('votes'))
    gender=r['gender_as_printed']
    assert gender in ('男','女')
    assert prior.get('gender') in (None,'',gender)
    key=(ballot,county,number,name)
    assert key not in seen
    seen.add(key)
    counts=seat_counter[ballot,county,number]
    counts[r['party_in_notice']]+=1
    results.append(dict(r,printed_page=int(r['pdf_page'])+46,matched_existing_name=prior.get('name'),existing_elected=prior.get('elected'),elected_in_notice=True,existing_votes=prior.get('votes'),existing_source=path,existing_tier=index['sourceTier'] if index else 'secondary-staging',verified_votes=(vote==prior.get('votes') if vote is not None and prior.get('votes') is not None else None)))
for (ballot,county,number),counts in seat_counter.items():
    if ballot=='regional':
        d=next(x for x in seat['districts'] if x['county']==county and x.get('number')==number)
    else:
        d=next(x for x in seat['nonRegional'] if x['ballot']==ballot)
    # Blank party cells are counted, not rewritten to a specific party affiliation.
    assert [counts[kmt],counts[dpp],counts[np],counts['']]==d['partySeats'], (ballot,county,number,counts,d['partySeats'])
assert len(results)==76
assert counters=={'elected_match':75,'elected_conflict':1,'votes_match':76},counters
assert [r['name_as_printed'] for r in results if not r['existing_elected']]==['張文儀']
print(counters, 'groups',len(seat_counter),Counter(r['existing_tier'] for r in results))
with (here/'reconciliation.csv').open('w') as output:
    writer=csv.DictWriter(output,results[0],lineterminator='\n')
    writer.writeheader()
    writer.writerows(results)
