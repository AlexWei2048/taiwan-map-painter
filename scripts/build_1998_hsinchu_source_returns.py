"""Build the download-only 1998 Hsinchu returns from pinned public CSVs."""
import argparse
import collections
import csv
import gzip
import hashlib
import io
import json
from pathlib import Path
import re

DIR = Path('sources/villages/1998-hsinchu-county')
ASSET = Path('assets/village-historical-returns/1998-hsinchu-county.json')
FORMAL = Path('assets/history-local-1998.json')
DATE = '1998-01-24'
KINDS = {
    'hc-council': ('1998-council', 'regional', '1998年縣市議員選舉'),
    'hc-council-mtn': ('1998-council', 'mountain', '1998年縣市山地原住民議員選舉'),
    'hc-township': ('1998-township', 'regional', '1998年鄉鎮市長選舉'),
}

def sha(b):
    return hashlib.sha256(b).hexdigest()

def require(result, message):
    if not result:
        raise ValueError(message)

def build(root):
    raw = json.loads((root / FORMAL).read_bytes())
    source = json.loads((root / DIR / 'evidence.json').read_bytes())
    require(set(source['sources']) == set(KINDS), 'wrong source set')
    contests = {r['contest_id']: r for r in raw['contests'] if
                (r['county_id'], r['election_date']) == ('新竹县', DATE) and
                (r['election_id'], r['electorate']) in [k[:2] for k in KINDS.values()]}
    ballot = {}
    for cid in contests:
        records = [r for r in raw['candidacies'] if r['contest_id'] == cid]
        ballot[cid] = {int(r['ballot_number']): r for r in records}
        require(len(records) == len(ballot[cid]), cid + ' duplicate formal candidate')
    lookup = {(r['election_id'], r['electorate'],
               r['district_name_official'] if r['election_id'].endswith('township') else r['district_number']): cid
              for cid, r in contests.items()}
    require(len(lookup) == len(contests) == 24, 'scope changed')
    grouped = {}
    for key, (office, electorate, title) in KINDS.items():
        data = gzip.decompress((root / DIR / (key + '.csv.gz')).read_bytes())
        meta = source['sources'][key]
        require(sha(data) == meta['sha256'], key + ' source changed')
        for index, r in enumerate(csv.DictReader(io.StringIO(data.decode('utf-8-sig'))), 1):
            require((r['選舉名稱'], r['屆期'], r['縣市']) == (title, '1997/98', '新竹縣'), (key, index))
            town, village, label = r['鄉鎮市區'], r['村里'] or None, r['選區']
            if office == '1998-township':
                require(town == label and village, ('township scope', label, index))
                geokey = label
            elif electorate == 'mountain':
                geokey = {'新竹縣第十選區': 10, '新竹縣第十一選區': 11}[label]
                require((village is None) == (geokey == 10), ('mountain scope', index))
            else:
                require(village and re.fullmatch(r'新竹縣第[1-9]選區', label), ('council scope', label, index))
                geokey = int(label[-3])
            require(town, ('empty town', key, index))
            cid = lookup[(office, electorate, geokey)]
            no, votes = int(r['號次']), int(r['得票數'])
            person = ballot[cid][no]
            require(r['候選人'] == person['candidate_name_official'] and votes >= 0, ('candidate', cid, index))
            g = grouped.setdefault(cid, {'sourceKey': key, 'sourceDistrictLabel': label, 'units': {}})
            require((key, label) == (g['sourceKey'], g['sourceDistrictLabel']), ('mixed ballot', cid))
            unit = g['units'].setdefault((town, village), {})
            require(no not in unit, ('duplicate cell', cid, index))
            unit[no] = (votes, index)
    require(set(contests) == set(grouped), 'source missing a contest')
    result = []
    counts = collections.Counter()
    for cid, g in sorted(grouped.items()):
        c = contests[cid]
        nos = sorted(ballot[cid])
        columns = [[n, ballot[cid][n]['candidacy_id'], ballot[cid][n]['candidate_name_official']]
                   for n in nos]
        aggregates = collections.Counter()
        units = []
        is_town = c['electorate'] == 'mountain' and c['district_number'] == 10
        if c['scope_names']:
            require(len({t for t, _ in g['units']}) == len(c['scope_names']), ('incorrect town count', cid))
        for (town, village), values in g['units'].items():
            require(set(values) == set(nos) and (village is None) == is_town,
                    ('missing ballot columns or changed grain', cid, town, village))
            aggregates.update({n: values[n][0] for n in nos})
            units.append([town, village, [values[n][0] for n in nos], [values[n][1] for n in nos]])
        expected = {n: ballot[cid][n]['votes'] for n in nos}
        require(dict(aggregates) == expected and sum(expected.values()) == c['valid_votes'],
                ('parent mismatch', cid))
        level = 'town' if is_town else 'village'
        counts[level + 'Rows'] += len(units)
        counts[level + 'VoteCells'] += len(units)*len(nos)
        result.append({'contestId': cid, 'ballot': c['electorate'], 'level': level,
                       'sourceKey': g['sourceKey'], 'sourceDistrictLabel': g['sourceDistrictLabel'],
                       'candidateColumns': columns, 'units': units, 'parentValidVotes': c['valid_votes']})
    require(dict(counts) == {'villageRows': 415, 'villageVoteCells': 2292,
                             'townRows': 7, 'townVoteCells': 21}, ('scope counts', counts))
    return {
        'schemaVersion': 1, 'electionDate': DATE, 'countyOriginalName': '新竹縣',
        'coverage': 'source_reporting_units_download_only', 'historicalGeographyVerified': False,
        'includesMappedVillageIds': False, 'includesPollStatistics': False, 'includesPrecincts': False,
        'evidence': str(DIR / 'evidence.json'), 'parent': str(FORMAL),
        'candidateColumns': ['ballotNumber', 'formalCandidacyId', 'officialCandidateName'],
        'unitColumns': ['sourceTown', 'sourceVillageOrNull', 'votesInColumnOrder', 'csvDataRowsInColumnOrder'],
        'counts': dict(counts), 'contests': result,
    }

if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--check', action='store_true')
    p.add_argument('--root', type=Path, default=Path(__file__).resolve().parents[1])
    args = p.parse_args()
    payload = build(args.root)
    encoded = (json.dumps(payload, ensure_ascii=False, separators=(',', ':')) + '\n').encode()
    target = args.root / ASSET
    if args.check:
        require(target.read_bytes() == encoded, 'download does not match pinned source rows')
    else:
        target.write_bytes(encoded)
    print(json.dumps({'contests': len(payload['contests']), **payload['counts'], 'assetSha256': sha(encoded)}))
