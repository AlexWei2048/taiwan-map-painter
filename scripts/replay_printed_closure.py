"""Independently match each submitted unit and reproduce totals from the archived XLS."""
import gzip
import hashlib
import json
from pathlib import Path
import xlrd


def require(ok, message):
    if not ok:
        raise ValueError(message)


def load(path):
    return json.loads(gzip.decompress(path.read_bytes()) if path.suffix == '.gz' else path.read_bytes())


def replay(folder, county, count):
    candidates = list(folder.glob('candidate-*.json.gz')) + list(folder.glob('outcome.json.gz')) + list(folder.glob('supp*json*'))
    require(len(candidates)==3, 'expected two ballots and a supplement')
    proposed = [u for path in candidates for u in load(path)['units']]
    prefix = '2026-council-reporting-'+county
    formal = [u for path in Path('assets/village-precincts').glob(prefix+'-*-expanded.json')
              for u in load(path)['units']]
    by_key = {u['reportingKey']:u for u in formal}
    require(len(formal)==len(by_key)==len(proposed)==len({u['reportingKey'] for u in proposed})==count, county)
    raw = gzip.decompress(next(folder.glob('cec-*.xls.gz')).read_bytes())
    book = xlrd.open_workbook(file_contents=raw)
    digest = hashlib.sha256(raw).hexdigest()
    stations = {(r['contestId'],r['station']):r for ballot in ('mountain','plains')
                for r in load(Path('assets/village-precincts')/f'2026-council-{ballot}-{county}.json')['stations']}
    seen = set()
    for u in proposed:
        key = u['reportingKey']
        require(all(by_key[key][field]==value for field,value in u.items()) and u['workbookSha256']==digest and u['countyCode']==county,key)
        control = u['candidateVotesControlOnly']
        votes = dict.fromkeys(control,0)
        total = [0]*4
        for e in u['stationEvidence']:
            sheet = book.sheet_by_name(e['sheet'])
            k = (sheet.name,e['station'])
            require(k not in seen and int(sheet.name[1:-3])==int(u['contestId'].split(':')[-1]), k)
            seen.add(k)
            rows = [sheet.row_values(i-1) for i in e['rows']]
            row = rows[0]
            require(int(row[2])==int(e['station']) and all(not r[2] for r in rows[1:]),k)
            require([str(r[1]).strip() for r in rows]==e['originalLabelLines'],k)
            source = stations[u['contestId'],e['station']]
            require(source['sourceLocator']['row']==e['rows'][0],k)
            ids = {v[1]:v for v in source['votes']}
            header = sheet.row_values(2)[3:-8]
            require(len(header)==len(votes), k)
            for j,title in enumerate(header):
                no = int(title.splitlines()[0])
                value = int(str(row[3+j]).replace(',',''))
                require(ids[no][2]==value,k)
                votes[ids[no][0]] += value
            for j,col in enumerate((-8,-7,-6,-2)):
                total[j] += int(str(row[col]).replace(',',''))
        stats = u['statisticsAfter']
        require(total==[stats[f] for f in ('valid_votes','invalid_votes','ballots_cast','registered_voters')]
                and votes==control and sum(votes.values())==total[0] and total[0]+total[1]==total[2]<=total[3], (key,total,stats,votes,control))
    print(county,len(seen),count,4*count,'no data increment')


if __name__=='__main__':
    for n,county,count in [(822,'10004',358),(825,'10017',130)]:
        replay(Path('sources/pr-archive/printed-batch2')/str(n),county,count)
