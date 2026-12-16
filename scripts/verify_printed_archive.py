"""Reconcile archived data with current production without running archived scripts."""
import gzip
import hashlib
import json
from pathlib import Path

ROOT = Path('sources/pr-archive/printed-2026')


def require(value, reason):
    if not value:
        raise ValueError(reason)


def checked(path, expected):
    data = Path(path).read_bytes()
    digest = hashlib.sha1(b'blob %d\0' % len(data) + data).hexdigest()
    require(digest == expected, str(path))
    return data


def index(rows, size):
    result = {(x['contestId'], x.get('townOfficial', x.get('town')), tuple(x['originalMembers'])): x for x in rows}
    require(len(result) == len(rows) == size, 'duplicate or missing keys')
    return result


def main():
    manifest = json.loads((ROOT/'index.json').read_bytes())
    files = {}
    for item in manifest['files']:
        path = Path(item['archive'])
        files[item['n'],path.name] = checked(path, item['sha'])
    require(len(files) == len(manifest['files']) == 46, 'archive count')
    old = index(json.loads(gzip.decompress(files[830,'new-original-report-unit-statistics.json.gz'])), 269)
    for county, n, count in [('67000',828,227), ('68000',828,269), ('10007',832,408)]:
        name = county+'-candidate-original-reporting-units-v2.json.gz' if n == 828 else 'candidate-changhua-reporting-units.json.gz'
        candidate = index(json.loads(gzip.decompress(files[n,name])), count)
        rows = []
        for ballot in ['plains','mountain']:
            path = f'assets/village-precincts/2026-council-reporting-{county}-{ballot}.json'
            units = json.loads(checked(path, manifest['formalBlobs'][path]))['units']
            require(all(x['ballot']==ballot and x['countyCode']==county for x in units), path)
            rows.extend(units)
        production = index(rows,count)
        for key, row in candidate.items():
            actual = production[key]
            require(all(actual[k]==v for k,v in row.items()), key)
            s = actual['statisticsAfter']
            require(s['registered_voters'] >= s['ballots_cast'] == s['valid_votes']+s['invalid_votes'], key)
            require(sum(actual['candidateVotesControlOnly'].values()) == s['valid_votes'], key)
            if county == '68000':
                require(old[key]['statistics']==s and old[key]['candidateVotes']==actual['candidateVotesControlOnly'], key)
        print(county, count, 'matched, zero new rows')


if __name__ == '__main__':
    main()
