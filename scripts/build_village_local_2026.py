#!/usr/bin/env python3
"""Accept reviewed 2026 mayor originals; never allocate votes by address or geometry."""
import argparse
import csv
import gzip
import hashlib
import importlib.util
import json
from collections import defaultdict
from pathlib import Path

import requests
from opencc import OpenCC

ROOT = Path(__file__).resolve().parents[1]
RESEARCH = ROOT / 'sources/history-expansion/research'
RAW = ROOT / 'sources/villages/raw/2026/mayor'
OUT = ROOT / 'assets/village-elections'
CC = OpenCC('t2s')
FIELDS = ['valid_votes', 'invalid_votes', 'ballots_cast', 'registered_voters']
SCOPES = [
    ('2026-new-taipei-mayor-villages', '65000', '新北市', '新北市', ['villages.pdf'], 673),
    ('2026-kinmen-magistrate-villages', '09020', '金门县', '金門縣', ['returns.pdf', 'electorate.pdf', 'mapping.ods'], 670),
]


def simple(value):
    return CC.convert(value.replace('臺', '台'))


def read(path):
    return json.loads(path.read_text())


def save(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(',', ':')) + '\n')


def module(path):
    spec = importlib.util.spec_from_file_location(path.parent.name.replace('-', '_'), path)
    result = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(result)
    return result


def originals(name, evidence, filenames, cache):
    provenance, paths = [], []
    for source, filename in zip(evidence['sources'], filenames):
        archive = RAW / name / (filename + '.gz')
        if archive.exists():
            content = gzip.decompress(archive.read_bytes())
        elif cache and (cache / name / filename).exists():
            content = (cache / name / filename).read_bytes()
        else:
            response = requests.get(source['url'], timeout=(20, 90))
            response.raise_for_status()
            content = response.content
        assert hashlib.sha256(content).hexdigest() == source['sha256'], ('original fingerprint', name, filename)
        archive.parent.mkdir(parents=True, exist_ok=True)
        archive.write_bytes(gzip.compress(content, mtime=0))
        # pdftotext and ODS validators require a decompressed working copy.
        path = ROOT / 'artifacts/village-2026-originals' / name / filename
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(content)
        paths.append(path)
        provenance.append({**source, 'file': str(archive.relative_to(ROOT)), 'delivery': 'official_original', 'access': 'record'})
    return paths, provenance


def main(cache=None):
    canonical = read(ROOT / 'assets/history-2026.json')
    counties, reports = [], []
    for name, code, county, official, filenames, pr in SCOPES:
        folder = RESEARCH / name
        evidence = read(folder / 'evidence.json')
        paths, provenance = originals(name, evidence, filenames, cache)
        verifier = module(folder / 'verify.py')
        if code == '65000':
            text, summary = verifier.verify(paths[0], ROOT / 'assets/history-2026.json')
            assert text == (folder / 'villages.csv').read_text()
            assert summary == evidence['summary']
            rows = list(csv.DictReader(text.splitlines()))
            values = [(r['district_raw'], r['village_raw'], {k: int(r[k]) for k in FIELDS},
                       {str(n): int(r['votes_' + str(n)]) for n in range(1, 4)},
                       {'sourceGrain': 'explicit_village_subtotal', 'sourceRow': i + 2,
                        'sourcePage': int(r['pdf_page']), 'sourceId': provenance[0]['id'],
                        'additionalStatistics': {k: int(r[k]) for k in ['issued_not_cast', 'issued_ballots', 'unused_ballots']}})
                      for i, r in enumerate(rows)]
        else:
            result = verifier.verify(*(str(p) for p in paths), str(ROOT / 'assets/history-2026.json'))
            assert result == {k: evidence[k] for k in result}
            precincts = {r['id']: r for r in result['precincts']}
            values = []
            for town in result['towns']:
                for village in town['villages']:
                    ids = village['precinct_ids']
                    values.append((town['town'], village['village'], {k: village['statistics'][k] for k in FIELDS},
                                   village['votes_by_ballot'],
                                   {'sourceGrain': 'explicit_station_village_mapping', 'stationIds': ids,
                                    'sourceId': provenance[0]['id'],
                                    'stationEvidence': [{'id': pid, 'pages': precincts[pid]['source_pages'],
                                                         'mappingSheetRow': precincts[pid]['mapping_sheet_row'],
                                                         'neighborhoodsOfficial': precincts[pid]['neighborhoods_raw']}
                                                        for pid in ids],
                                    'mappingEvidenceIds': [provenance[1]['id'], provenance[2]['id']],
                                    'additionalStatistics': {k: village['statistics'][k] for k in ['issued_not_cast', 'issued_ballots', 'unused_ballots']}}))
        candidates = [c for c in canonical['candidacies'] if c['contest_id'] == 'mayor:' + code]
        assert len(candidates) == (3 if code == '65000' else 7)
        roster = [{'id': c['candidacy_id'], 'candidacyRef': c['candidacy_id'], 'number': c['ballot_number'],
                   'name': c['candidate_name'], 'party': c['party_name'], 'officialElected': c['elected_official'],
                   'gender': c['gender'], 'incumbent': c['incumbent_at_election']} for c in candidates]
        by_number = {str(c['number']): c['id'] for c in roster}
        units = []
        for town, village, stats, votes, extra in values:
            assert sum(votes.values()) == stats['valid_votes']
            assert stats['valid_votes'] + stats['invalid_votes'] == stats['ballots_cast'] <= stats['registered_voters']
            # These are internal source keys, explicitly NOT inferred official administrative codes.
            town_key = 'source:2026-mayor:' + code + ':' + town
            units.append({'id': '2026-11-28:mayor:' + code + ':' + town + ':' + village,
                          'county': county, 'countyOfficial': official, 'countyCode': code,
                          'town': simple(town), 'townOfficial': town, 'townCode': town_key,
                          'townCodeStatus': 'internal_source_key_not_official_code',
                          'name': simple(village), 'nameOfficial': village, 'sourceCode': None,
                          'sourceCodeStatus': 'not_in_source_pending', 'districtCode': '00', 'unitType': 'village',
                          'statistics': stats, 'votes': [[by_number[n], count] for n, count in votes.items()],
                          'verification': 'source_and_parent_reconciled', 'boundaryStatus': 'missing',
                          'comparability': 'unverified', **extra})
        assert len(units) == (1039 if code == '65000' else 37)
        for c in candidates:
            assert sum(dict(u['votes'])[c['candidacy_id']] for u in units) == c['votes']
        # Reconcile every original town and county to existing independent parent rows/profiles.
        towns = defaultdict(list)
        for u in units:
            towns[u['town']].append(u)
        checks = 0
        for town, members in [(None, units), *towns.items()]:
            profile = next(c for c in canonical['contests'] if c['contest_id'] == 'mayor:' + code) if town is None else next(
                p for p in canonical['townProfiles'] if p['office'] == 'mayor' and p['county'] == county and p['town'] == town)
            for field in FIELDS:
                assert sum(u['statistics'][field] for u in members) == profile[field], (county, town, field)
                checks += 1
            parent = [r for r in canonical['rows'] if r['type'] == 'mayor' and r['county'] == county
                      and r['level'] == ('county' if town is None else 'town') and r['town'] == (town or '')]
            assert len(parent) == len(roster)
            for r in parent:
                assert sum(dict(u['votes'])[by_number[r['number']]] for u in members) == r['votes']
                checks += 1
        obj = {'schemaVersion': 1, 'year': 2026, 'nature': 'regular', 'electionDate': '2026-11-28',
               'office': 'mayor', 'ballot': 'regional', 'countyCode': code, 'county': county,
               'candidates': roster, 'units': units, 'provenance': provenance,
               'geographyEvidence': evidence.get('geography_evidence', evidence.get('geography_notes')),
               'verification': {'nccu': {'status': 'unchecked'}, 'taiwanvotes': {'status': 'unchecked'},
                                'cec': {'status': 'record', 'delivery': 'official_original', 'files': provenance},
                                'decision': '原件指纹、逐行及父级复算已复核；新北采用明确逐里票表，金门按当届一般选民村里邻别公告及所表汇总。无编码不推填。三源独立核验与当届边界仍待。'},
               'acceptance': {'researchPR': pr, 'parentChecks': checks, 'reviewer': '主 Chat / Codex', 'date': '2026-12-12'}}
        path = OUT / '2026-mayor-regional' / (code + '.json')
        save(path, obj)
        counties.append({'code': code, 'name': county, 'file': str(path.relative_to(ROOT)), 'units': len(units),
                         'villages': len(units), 'combined': 0, 'towns': len(towns),
                         'sourceDeclaredVillageCount': len(units), 'expectedVillageCount': None})
        reports.append({'county': county, 'sourceUnits': len(units), 'candidateVoteCells': sum(len(u['votes']) for u in units),
                        'officialVillageCodesMissing': len(units), 'parentChecks': checks,
                        'explicitStationMappings': sum(len(u.get('stationIds', [])) for u in units),
                        'researchPR': pr, 'sources': provenance, 'independentVerification': 'pending'})
    manifest_path = OUT / 'manifest.json'
    manifest = read(manifest_path)
    dataset = {'id': '2026-mayor-regional', 'year': 2026, 'office': 'mayor', 'ballot': 'regional',
               'counties': counties, 'unitCount': sum(c['units'] for c in counties),
               'candidateVoteCells': sum(r['candidateVoteCells'] for r in reports),
               'parentChecks': sum(r['parentChecks'] for r in reports), 'boundaryVersion': None,
               'verification': 'source_and_parent_reconciled', 'independentVerification': 'pending',
               'expectedVillageCount': None, 'comparability': 'unverified',
               'coverage': {'status': 'partial', 'expectedCounties': 22, 'includedCounties': 2},
               'sourceFiles': [s for r in reports for s in r['sources']]}
    manifest['datasets'] = [d for d in manifest['datasets'] if d['id'] != dataset['id']] + [dataset]
    manifest['datasets'].sort(key=lambda d: (-d['year'], d['office'], d['ballot']))
    save(manifest_path, manifest)
    save(ROOT / 'reports/village-2026-mayor-intake.json', {'schemaVersion': 1, 'date': '2026-12-12',
         'nature': 'regular', 'scope': 'mayor:65000; mayor:09020', 'counties': reports,
         'remaining': ['其他20县市', '原件未列的1076村里编码与35乡镇正式编码', '当届准确边界', '独立第三源及跨年同一性']})
    # Rebuild subsequent accepted station batches when refreshing the original two counties.
    if (ROOT / 'sources/villages/2026-regular-evidence.json').exists():
        from build_village_2026_precincts import refresh
        refresh()
    print(json.dumps({k: v for k, v in dataset.items() if k not in ['counties', 'sourceFiles']}, ensure_ascii=False))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source-cache', type=Path)
    main(parser.parse_args().source_cache)
