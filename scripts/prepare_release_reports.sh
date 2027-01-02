#!/usr/bin/env bash
set -euo pipefail
case "${GITHUB_REF_NAME:-}" in release/*) ;; *) echo "Release branch required" >&2; exit 1;; esac
test "$(git ls-remote origin "refs/heads/$GITHUB_REF_NAME" | cut -f1)" = "$(git rev-parse HEAD)" || { echo "Superseded release preparation; do not scan stale data" >&2; exit 1; }
git fetch origin main
git merge-base --is-ancestor origin/main HEAD
before="$(mktemp)"
trap 'rm -f "$before"' EXIT
cp reports/data-completeness.md "$before"
# Explicit, idempotent reviewed candidate correction; only selected release requests opt in.
if python3 -c 'import json,sys; sys.exit(0 if json.load(open("reports/release-preparation-request.json")).get("applyTainanGenderCorrection") is True else 1)'; then
  python3 scripts/apply_2026_tainan_gender_adjudication.py
  node --test tests/history-2026-tainan-gender-adjudication.test.cjs
  python3 - <<'PY'
import hashlib,json,pathlib,subprocess
req=json.loads(pathlib.Path('reports/release-preparation-request.json').read_text())
base=req['base']
subprocess.run(['git','merge-base','--is-ancestor',base,'HEAD'],check=True)
asset=pathlib.Path('assets/history-2026.json')
manifest=pathlib.Path('assets/history-2026-availability.json')
prior_bytes=subprocess.check_output(['git','show',base+':'+str(asset)])
prior=json.loads(prior_bytes)
old_manifest=json.loads(subprocess.check_output(['git','show',base+':'+str(manifest)]))
assert hashlib.sha256(prior_bytes).hexdigest()==old_manifest['sha256'], 'base snapshot checksum mismatch'
actual=json.loads(asset.read_bytes())
name_id='township:64000:64000360:001'
c=[x for x in prior['candidacies'] if x['candidate_id']==name_id]
r=[x for x in prior['rows'] if x.get('candidateId')==name_id]
assert len(c)==len(r)==1 and c[0]['candidate_name']==r[0]['name']=='骆章志' and c[0]['candidate_name_official']=='駱韋志'
c[0]['candidate_name']=r[0]['name']='骆韦志'
source='sources/election-2026/results-staging/official-candidate-gender-correction-20261213.json'
e=json.loads(pathlib.Path(source).read_text())
c=[x for x in prior['candidacies'] if x['candidacy_id']==e['candidateId']]
r=[x for x in prior['rows'] if x.get('candidateId')==e['candidateId']]
assert len(c)==1 and len(r)==2 and all(x['gender']==e['oldValue'] and x['votes']==e['votes'] for x in c+r)
for x in c+r:x['gender']=e['adoptedValue']
prior['provenance']['officialCandidateGenderCorrection20261213']={'path':source,'count':1,'researchPR':799}
assert prior==actual, 'unexpected snapshot changes beyond the two reviewed corrections'
new_manifest=dict(old_manifest,sha256=hashlib.sha256(asset.read_bytes()).hexdigest())
assert json.loads(manifest.read_text()) in (old_manifest,new_manifest), 'unexpected availability metadata change'
manifest.write_text(json.dumps(new_manifest,ensure_ascii=False,indent=2)+'\n')
print('Verified only two name fields and three gender fields changed; synchronized snapshot SHA-256:',new_manifest['sha256'])
PY
  python3 - <<'PY'
import json,pathlib,subprocess
p=pathlib.Path('assets/election-2026.js')
req=json.loads(pathlib.Path('reports/release-preparation-request.json').read_text())
base_text=subprocess.check_output(['git','show',req['base']+':'+str(p)]).decode('utf-8')
prefix='window.ELECTION_2026_DATA='
assert base_text.startswith(prefix) and base_text.strip().endswith(';')
original=json.loads(base_text.strip()[len(prefix):-1]); expected=json.loads(base_text.strip()[len(prefix):-1])
name=[c for c in expected['candidates'] if c['id']=='township:64000:64000360:001']
assert len(name)==1 and name[0]['name']=='駱章志' and name[0]['nameSimplified']=='骆章志' and name[0]['nameOriginal']==name[0]['officialRegistrationSource']['name']=='駱韋志' and name[0]['number']==1
name[0]['name']='駱韋志'; name[0]['nameSimplified']='骆韦志'
name[0]['displayNameAdjudication']={'previousDisplay':'駱章志','adopted':'駱韋志','source':'当届正式当选公告及原始登记表；保留此前正式名单转录异文','evidence':'reports/research-handoffs/20261213-next-release-executives-core-corrections.json'}
gender=[c for c in expected['candidates'] if c['id']=='council:67000:07:008']
assert len(gender)==1 and gender[0]['nameOriginal']=='林乃立' and gender[0]['number']==6 and gender[0]['gender']=='男'
gender[0]['gender']='女'; gender[0]['genderAdjudication']={'previous':'男','adopted':'女','evidence':'sources/election-2026/results-staging/official-candidate-gender-correction-20261213.json'}
current=json.loads(p.read_text().strip()[len(prefix):-1]); assert current in (original,expected), 'Unexpected candidate directory differences'
p.write_text(prefix+json.dumps(expected,ensure_ascii=False,separators=(',',':'))+';'+chr(10))
print('Synchronized only two reviewed candidate directory records with the official snapshot')
PY
  git add assets/history-2026.json assets/history-2026-availability.json assets/election-2026.js
fi
# Apply reviewed shared quota metadata only for the explicit release request.
if python3 -c 'import json,sys; sys.exit(0 if json.load(open("reports/release-preparation-request.json")).get("applyCouncilZeroQuotaGroups") is True else 1)'; then
  python3 scripts/apply_2026_council_zero_quota_groups.py
  python3 scripts/apply_2026_council_zero_quota_groups.py --check
  git add assets/history-2026.json assets/history-2026-availability.json assets/village-precincts/2026-council-intake.json assets/village-precincts/2026-mayor-five-city-intake.json
fi
# Explicit opt-in: main Chat's reviewed 2022 Taoyuan quota correction (PR #157).
if python3 -c 'import json,os,sys; r=json.load(open("reports/release-preparation-request.json")); sys.exit(0 if r.get("applyPr157TaoyuanQuota") is True and r.get("release")==os.environ.get("GITHUB_REF_NAME") else 1)'; then
  node - <<'NODE'
const fs=require('node:fs'), cp=require('node:child_process'), assert=require('node:assert/strict');
const {configs,patch,run}=require('./scripts/apply_pr157_taoyuan_quota.cjs');
const req=require('./reports/release-preparation-request.json');
cp.execFileSync('git',['merge-base','--is-ancestor',req.base,'HEAD']);
const changes=configs.map(c=>{const prior=cp.execFileSync('git',['show',req.base+':'+c.path],{encoding:'utf8',maxBuffer:16*1024*1024});assert.equal(cp.execFileSync('git',['rev-parse',req.base+':'+c.path],{encoding:'utf8'}).trim(),c.blob);const expected=patch(prior,c),actual=fs.readFileSync(c.path,'utf8');assert(actual===prior||actual===expected,'unexpected asset changes '+c.path);return {c,prior,expected,actual};});
assert(changes.every(x=>x.actual===x.prior)||changes.every(x=>x.actual===x.expected),'mixed mirror state');
if(changes.every(x=>x.actual===x.prior))run(process.cwd(),true);
for(const x of changes){assert.equal(fs.readFileSync(x.c.path,'utf8'),x.expected); console.log(x.c.path+' exactly one character corrected');}
NODE
  git add assets/history-2022.json assets/history-council-districts-2022.json
fi
# Apply PR634 only in its explicitly reviewed release; PR338 metadata is already staged by exact blob.
if python3 -c 'import json,os,sys; r=json.load(open("reports/release-preparation-request.json")); sys.exit(0 if r.get("applyPr634MiaoliNotices") is True and r.get("release")==os.environ.get("GITHUB_REF_NAME") else 1)'; then
  python3 scripts/apply_pr634_miaoli_notices.py --write
  python3 scripts/apply_pr634_miaoli_notices.py
  node --test tests/history-by-election-2006-chiayi-precinct-evidence.test.cjs
  git add assets/history-by-elections.json sources/history-by-election-gazette-returns.json
fi
# Apply only the fixed, reviewed 2026 Taoyuan District source update on its named release.
if python3 -c 'import json,os,sys; r=json.load(open("reports/release-preparation-request.json")); sys.exit(0 if r.get("applyPr887TaoyuanElectorateSource") is True and r.get("release")==os.environ.get("GITHUB_REF_NAME") else 1)'; then
  python3 scripts/apply_pr887_taoyuan_electorate_source.py . sources/villages/2026-kaohsiung-taoyuan-electorate-887-acceptance.json --write
  python3 scripts/apply_pr887_taoyuan_electorate_source.py . sources/villages/2026-kaohsiung-taoyuan-electorate-887-acceptance.json
  git add assets/history-2026.json assets/history-2026-availability.json assets/village-precincts/2026-mayor-five-city-intake.json assets/village-precincts/2026-council-intake.json assets/village-precincts/2026-miaoli-executive-intake.json assets/village-precincts/2026-yunlin-regional-intake.json
fi
# Materialize prevalidated original-print council records only for the reviewed #871 release.
if python3 -c 'import json,os,sys; r=json.load(open("reports/release-preparation-request.json")); sys.exit(0 if r.get("applyPr871OriginalReportingUnits") is True and r.get("release")==os.environ.get("GITHUB_REF_NAME") else 1)'; then
  mapfile -t pr871_paths < <(node scripts/materialize_pr871_reporting_units.cjs)
  test "${#pr871_paths[@]}" -eq 6
  git add -- "${pr871_paths[@]}"
fi
# Record the pinned, winner-only Datong correction only in the reviewed release.
if python3 -c 'import json,os,sys; r=json.load(open("reports/release-preparation-request.json")); sys.exit(0 if r.get("applyDatongSignedNotice") is True and r.get("release")==os.environ.get("GITHUB_REF_NAME") else 1)'; then
  python3 scripts/apply_2026_datong_signed_amendment.py --write
  python3 scripts/apply_2026_datong_signed_amendment.py
  node --test tests/history-2026-datong-recount.test.cjs tests/history-datong-notice-version.test.cjs tests/history-datong-village-reconciliation.test.cjs tests/history-datong-village-version.test.cjs
  git add assets/history-2026.json assets/history-2026-availability.json assets/village-precincts/2026-{council,mayor-five-city,miaoli-executive}-intake.json
fi
# Materialize exactly the reviewed 2016 thirteen-source + 1024-map composite in its named release.
if python3 -c 'import json,sys; sys.exit(0 if json.load(open("reports/release-preparation-request.json")).get("apply2016ThirteenNext1024Composite") is True else 1)'; then
  python3 scripts/materialize_2016_thirteen_next1024.py
  node --test tests/history-coverage-2016-islands-legislative-source.test.js tests/history-coverage-2016-east-chiayi-legislative-source.test.js tests/history-coverage-2016-north-three-legislative-source.test.js tests/history-coverage-2016-hsinchu-county-legislative-source.test.js tests/history-coverage-2016-nantou-county-legislative-source.test.js tests/history-coverage-2016-miaoli-county-legislative-source.test.js tests/history-coverage-2016-yunlin-county-legislative-source.test.js tests/history-coverage-2016-thirteen-legislative-composite.test.js tests/history-coverage-2016-thirteen-short-entry.test.cjs tests/history-loader-short-entry.test.cjs tests/history-2004-2005-taoyuan-stable515.test.cjs tests/history-2026-pingtung-indigenous-ris-official-village-code.test.cjs
  git add -- history-coverage.js history-loader.js index.html map-v60.html
fi
# Materialize the separate four-source + historical/raw/code composite only on an explicitly reviewed release request.
if python3 -c 'import json,sys; sys.exit(0 if json.load(open("reports/release-preparation-request.json")).get("apply2016FourLaterHistoricalRawCodeComposite") is True else 1)'; then
  python3 scripts/materialize_2016_four_later_historical_raw_code.py
  node --test tests/history-2004-2005-kaohsiung-reference-read-order.test.cjs
  node --test tests/history-2026-changhua-gap-parent-identity.test.cjs
  node --test tests/history-coverage-2016-chiayi-county-legislative-source.test.js tests/history-coverage-2016-pingtung-county-legislative-source.test.js tests/history-coverage-2016-changhua-county-legislative-source.test.js tests/history-coverage-2016-tainan-city-legislative-source.test.js tests/history-coverage-2016-four-later-composite.test.js tests/history-coverage-2016-thirteen-legislative-composite.test.js tests/history-coverage-2016-thirteen-short-entry.test.cjs tests/history-loader-short-entry.test.cjs tests/history-2024-2012-scoped-cache-revisions.test.cjs tests/history-2004-2005-kaohsiung-county-four-towns290.test.cjs tests/history-2004-2005-taipei-county-five-towns500.test.cjs tests/history-2005-taoyuan-indigenous-stable524.test.cjs tests/history-2026-changhua-yilan-chiayi-combined-codes-whole.test.cjs tests/history-2026-kaohsiung-indigenous-ris-official-village-code.test.cjs tests/history-2026-new-taipei-indigenous-ris-official-code.test.cjs tests/taoyuan-2026-bade-assets-version.test.cjs tests/tainan-2026-eight-assets-version.test.cjs
  git add -- history-coverage.js history-loader.js history-villages.js index.html map-v60.html
fi
# Materialize only the explicitly reviewed 2012 thirteen-source coverage composite.
if python3 -c 'import json,sys; sys.exit(0 if json.load(open("reports/release-preparation-request.json")).get("apply2012ThirteenLegislativeComposite") is True else 1)'; then
  python3 scripts/materialize_2012_thirteen_legislative.py
  node --test tests/closed-pr291-jianshi1998-shared-cache.test.cjs tests/history-1990-nantou-township-yearbook-gender-summary.test.cjs tests/history-1998-kinmen-township-source.test.cjs tests/history-2009-miaoli-penghu-cache.test.cjs tests/history-2024-2012-scoped-cache-revisions.test.cjs tests/history-2024-kaohsiung-legislative-source.test.cjs tests/history-2024-taichung-legislative-source.test.cjs tests/history-2024-tainan-legislative-source.test.cjs tests/history-2024-taoyuan-legislative-source.test.cjs tests/history-assembly-1996-yunlin-cache.test.cjs tests/history-city-council-1989-incumbency.test.cjs tests/history-council-town-coverage-count.test.cjs tests/history-coverage-2012-thirteen-short-entry.test.cjs tests/history-hsinchu-county2026-complete-original-source.test.cjs tests/history-kinmen2026-township-original-source.test.cjs tests/history-lienchiang1998-council-township-source.test.cjs tests/history-penghu2026-township-original-source.test.cjs tests/history-pingtung2026-complete-original-source.test.cjs tests/history-taitung2026-complete-original-source.test.cjs tests/history-taitung2026-township-original-source.test.cjs tests/history-yilan2026-township-original-source.test.cjs tests/history-yunlin2026-complete-original-source.test.cjs tests/yunlin-village-assets-version.test.cjs tests/history-coverage-2012-central-three-legislative-source.test.js tests/history-coverage-2012-islands-legislative-source.test.js tests/history-coverage-2012-seven-legislative-source.test.js tests/history-coverage-2012-thirteen-legislative-composite.test.js tests/history-loader-short-entry.test.cjs tests/history-coverage-2016-thirteen-short-entry.test.cjs tests/history-coverage-2016-four-later-composite.test.js
  git add -- history-coverage.js history-loader.js index.html map-v60.html
fi
# Materialize only the explicitly reviewed 116-reference/eight later 2012 source composite.
if python3 -c 'import json,sys; sys.exit(0 if json.load(open("reports/release-preparation-request.json")).get("apply2012EightLaterLegislativeComposite") is True else 1)'; then
  python3 scripts/materialize_2012_eight_later_legislative.py
  node --test tests/history-1990-nantou-township-yearbook-gender-summary.test.cjs tests/history-1998-kinmen-township-source.test.cjs tests/closed-pr291-jianshi1998-shared-cache.test.cjs tests/history-2009-miaoli-penghu-cache.test.cjs tests/history-2024-kaohsiung-legislative-source.test.cjs tests/history-2024-2012-scoped-cache-revisions.test.cjs tests/history-2024-tainan-legislative-source.test.cjs tests/history-assembly-1996-yunlin-cache.test.cjs tests/history-2024-taoyuan-legislative-source.test.cjs tests/history-2024-taichung-legislative-source.test.cjs tests/history-penghu2026-township-original-source.test.cjs tests/history-lienchiang1998-council-township-source.test.cjs tests/history-kinmen2026-township-original-source.test.cjs tests/history-council-town-coverage-count.test.cjs tests/history-hsinchu-county2026-complete-original-source.test.cjs tests/history-city-council-1989-incumbency.test.cjs tests/history-taitung2026-complete-original-source.test.cjs tests/history-pingtung2026-complete-original-source.test.cjs tests/history-yilan2026-township-original-source.test.cjs tests/history-taitung2026-township-original-source.test.cjs tests/history-yunlin2026-complete-original-source.test.cjs tests/yunlin-village-assets-version.test.cjs tests/history-coverage-2012-thirteen-short-entry.test.cjs tests/history-coverage-2012-twenty-one-legislative-composite.test.js tests/history-coverage-2012-southcentral-three-legislative-source.test.js tests/history-coverage-2012-tainan-city-legislative-source.test.js tests/history-coverage-2012-taichung-city-legislative-source.test.js tests/history-coverage-2012-kaohsiung-city-legislative-source.test.js tests/history-coverage-2012-taipei-city-legislative-source.test.js tests/history-coverage-2012-new-taipei-city-legislative-source.test.js tests/history-coverage-2012-central-three-legislative-source.test.js tests/history-coverage-2012-islands-legislative-source.test.js tests/history-coverage-2012-seven-legislative-source.test.js tests/history-coverage-2012-thirteen-legislative-composite.test.js tests/history-loader-short-entry.test.cjs tests/history-coverage-2016-thirteen-short-entry.test.cjs tests/history-coverage-2016-four-later-composite.test.js tests/history-2004-hsinchu-east44.test.cjs tests/history-2004-taitung-city46.test.cjs tests/history-2004-xinying-march-december-reference-inverse.test.cjs tests/history-2004-xinying-stable26.test.cjs tests/history-2005-tainan-county-stable53-four-ballots.test.cjs tests/history-2004-116-original-vote-links.test.cjs tests/history-2004-2005-mc122-original-vote-links.test.cjs tests/2022-town13-council52-source.test.cjs tests/2026-council-workbook-rows.test.cjs tests/history-coverage-2012-new-taipei-li-qianlong-audit-glyph.test.cjs
  git add -- history-coverage.js history-loader.js index.html map-v60.html
fi
# Explicit opt-in for the reviewed ten-source/1042 Taoyuan release, no default materialization.
if python3 -c 'import json,os,sys; r=json.load(open("reports/release-preparation-request.json")); sys.exit(0 if r.get("apply20162020TenMetroLegislativeComposite") is True and r.get("release")==os.environ.get("GITHUB_REF_NAME") else 1)'; then
  python3 scripts/materialize_2016_2020_ten_metro_legislative.py
  node --test tests/history-coverage-2020-taoyuan-city-legislative-source.test.js tests/history-coverage-2020-kaohsiung-city-legislative-source.test.js tests/history-coverage-2020-taipei-city-legislative-source.test.js tests/history-coverage-2020-new-taipei-city-legislative-source.test.js tests/history-coverage-2020-tainan-city-legislative-source.test.js tests/history-coverage-2020-taichung-city-legislative-source.test.js tests/history-coverage-2020-twenty-two-legislative-composite.test.js tests/history-coverage-2016-taipei-city-legislative-source.test.js tests/history-coverage-2016-new-taipei-city-legislative-source.test.js tests/history-coverage-2016-kaohsiung-city-legislative-source.test.js tests/history-coverage-2016-taichung-city-legislative-source.test.js tests/history-coverage-2016-twenty-one-legislative-composite.test.js tests/history-1998-kinmen-township-source.test.cjs tests/history-1990-nantou-township-yearbook-gender-summary.test.cjs tests/closed-pr291-jianshi1998-shared-cache.test.cjs tests/history-2009-miaoli-penghu-cache.test.cjs tests/history-assembly-1996-yunlin-cache.test.cjs tests/history-2024-kaohsiung-legislative-source.test.cjs tests/history-2024-tainan-legislative-source.test.cjs tests/history-2024-2012-scoped-cache-revisions.test.cjs tests/history-penghu2026-township-original-source.test.cjs tests/history-2024-taoyuan-legislative-source.test.cjs tests/history-kinmen2026-township-original-source.test.cjs tests/history-2024-taichung-legislative-source.test.cjs tests/history-lienchiang1998-council-township-source.test.cjs tests/history-yilan2026-township-original-source.test.cjs tests/history-council-town-coverage-count.test.cjs tests/history-city-council-1989-incumbency.test.cjs tests/history-pingtung2026-complete-original-source.test.cjs tests/history-hsinchu-county2026-complete-original-source.test.cjs tests/history-taitung2026-township-original-source.test.cjs tests/history-yunlin2026-complete-original-source.test.cjs tests/history-taitung2026-complete-original-source.test.cjs tests/yunlin-village-assets-version.test.cjs tests/history-coverage-2012-thirteen-short-entry.test.cjs tests/history-coverage-2016-2020-metropolitan-original-glyph-audit.test.cjs tests/history-2022-council-three-cec-source.test.cjs tests/history-2024-central-counties-legislative-source.test.cjs tests/history-2024-east-counties-legislative-source.test.cjs tests/history-2022-council-penghu-cec-source.test.cjs tests/history-2024-keelung-president-source-verification.test.cjs tests/history-1989-penghu-map-replay-cache.test.cjs tests/history-2024-northern-split-counties-legislative-source.test.cjs tests/history-2024-newtaipei-legislative-source.test.cjs tests/history-2024-western-counties-legislative-source.test.cjs tests/kaohsiung-2026-mountain161-assets-version.test.cjs tests/taoyuan-2026-bade-assets-version.test.cjs tests/taoyuan-2026-mountain137-assets-version.test.cjs tests/kaohsiung-2026-plains112-assets-version.test.cjs tests/tainan-2026-eight-assets-version.test.cjs tests/history-1994-taoyuan-dated-attendance.test.cjs tests/history-2010-metro-glyph18.test.cjs tests/history-2020-taipei-newtaipei-stable-unlisted-villages.test.cjs tests/history-2008-metro-stable-roster-reference.test.cjs tests/history-kaohsiung-2026-mountain-862-tongde.test.cjs tests/history-yilan1998-incumbency-note.test.cjs tests/history-by-election-legislative-original-notices.test.cjs tests/history-nantou1994-shueili-single-candidate-gender.test.cjs tests/history-assembly-1996-changhua-current-occupation.test.cjs tests/taoyuan-2014-name-display.test.cjs tests/history-taoyuan2012-stable-roster-reference.test.cjs tests/history-taitung-lugu-retrospective-winners.test.cjs tests/2022-town13-council52-source.test.cjs tests/2026-council-workbook-rows.test.cjs tests/history-coverage-2012-new-taipei-li-qianlong-audit-glyph.test.cjs tests/history-2026-taoyuan-indigenous-ris-official-code.test.cjs tests/history-2004-2005-regional-mayor-glyph8.test.cjs tests/history-dated-village-map.test.cjs tests/history-president2004-december-map-lineage.test.cjs tests/history-loader-short-entry.test.cjs
  git add -- history-coverage.js history-loader.js index.html map-v60.html
fi
# Explicit reviewed two-islands council source opt-in after 137 reference/partial-boundary display preimage.
if python3 -c 'import json,os,sys; r=json.load(open("reports/release-preparation-request.json")); sys.exit(0 if r.get("apply2018IslandsCouncilNextComposite") is True and r.get("release")==os.environ.get("GITHUB_REF_NAME") else 1)'; then
  python3 scripts/materialize_2018_islands_council_next_composite.py
  node --test tests/closed-pr291-jianshi1998-shared-cache.test.cjs tests/history-1998-kinmen-township-source.test.cjs tests/history-1989-penghu-map-replay-cache.test.cjs tests/history-2009-miaoli-penghu-cache.test.cjs tests/history-2022-council-penghu-cec-source.test.cjs tests/history-2022-council-three-cec-source.test.cjs tests/history-2024-east-counties-legislative-source.test.cjs tests/history-2024-central-counties-legislative-source.test.cjs tests/history-2024-2012-scoped-cache-revisions.test.cjs tests/history-2024-keelung-president-source-verification.test.cjs tests/history-2024-northern-split-counties-legislative-source.test.cjs tests/history-2024-kaohsiung-legislative-source.test.cjs tests/history-2024-taichung-legislative-source.test.cjs tests/history-2024-western-counties-legislative-source.test.cjs tests/history-2024-tainan-legislative-source.test.cjs tests/history-2024-taoyuan-legislative-source.test.cjs tests/history-2024-newtaipei-legislative-source.test.cjs tests/history-assembly-1996-yunlin-cache.test.cjs tests/history-hsinchu-county2026-complete-original-source.test.cjs tests/history-kinmen2026-township-original-source.test.cjs tests/history-lienchiang1998-council-township-source.test.cjs tests/history-pingtung2026-complete-original-source.test.cjs tests/history-yilan2026-township-original-source.test.cjs tests/history-penghu2026-township-original-source.test.cjs tests/history-yunlin2026-complete-original-source.test.cjs tests/history-taitung2026-township-original-source.test.cjs tests/history-taitung2026-complete-original-source.test.cjs tests/kaohsiung-2026-plains112-assets-version.test.cjs tests/kaohsiung-2026-mountain161-assets-version.test.cjs tests/tainan-2026-eight-assets-version.test.cjs tests/taoyuan-2026-bade-assets-version.test.cjs tests/taoyuan-2026-mountain137-assets-version.test.cjs tests/yunlin-village-assets-version.test.cjs tests/history-1990-nantou-township-yearbook-gender-summary.test.cjs tests/history-1994-taoyuan-dated-attendance.test.cjs tests/history-2008-metro-stable-roster-reference.test.cjs tests/history-2010-metro-glyph18.test.cjs tests/history-2020-taipei-newtaipei-stable-unlisted-villages.test.cjs tests/history-assembly-1996-changhua-current-occupation.test.cjs tests/history-by-election-legislative-original-notices.test.cjs tests/history-city-council-1989-incumbency.test.cjs tests/history-council-town-coverage-count.test.cjs tests/history-kaohsiung-2026-mountain-862-tongde.test.cjs tests/history-nantou1994-shueili-single-candidate-gender.test.cjs tests/history-taitung-lugu-retrospective-winners.test.cjs tests/history-taoyuan2012-stable-roster-reference.test.cjs tests/history-yilan1998-incumbency-note.test.cjs tests/taoyuan-2014-name-display.test.cjs tests/history-2004-keelung-stable59.test.cjs tests/history-2004-tainan-city-stable78.test.cjs tests/history-villages-ntpc-2026-partial-transfer-notice.test.cjs tests/history-2018-kinmen-council-complete-source.test.cjs tests/history-2018-lienchiang-council-complete-source.test.cjs tests/history-dated-village-map.test.cjs tests/history-2005-tainan-city-stable85-three-ballots.test.cjs tests/history-2004-2005-regional-mayor-glyph8.test.cjs tests/history-president2004-december-map-lineage.test.cjs tests/history-2004-116-original-vote-links.test.cjs tests/history-2004-2005-mc122-original-vote-links.test.cjs tests/history-loader-short-entry.test.cjs tests/history-coverage-2012-thirteen-short-entry.test.cjs tests/taoyuan-790-dated-reference.test.cjs tests/history-combined-dialog-scope.test.cjs tests/2022-town13-council52-source.test.cjs tests/2026-council-workbook-rows.test.cjs tests/history-coverage-2012-new-taipei-li-qianlong-audit-glyph.test.cjs
  git add -- history-coverage.js history-loader.js index.html map-v60.html
fi
# Explicit reviewed four 2014 council original source opt-in after exact 714 code and glyph display preimage.
if python3 -c 'import json,os,sys; r=json.load(open("reports/release-preparation-request.json")); sys.exit(0 if r.get("apply2014FourCouncilSourceNext714Composite") is True and r.get("release")==os.environ.get("GITHUB_REF_NAME") else 1)'; then
  python3 scripts/materialize_2014_four_council_source_next714_composite.py
  node --test tests/history-2026-miaoli-indigenous-ris-official-code.test.cjs tests/history-2026-yunlin-indigenous-ris-official-code.test.cjs tests/history-2026-chiayi-mountain-ris-official-village-code.test.cjs tests/history-2026-chiayi-mountain-zero9-official-code.test.cjs tests/history-candidate-hsinchu-linxia2026-display.test.cjs tests/closed-pr291-jianshi1998-shared-cache.test.cjs tests/history-2009-miaoli-penghu-cache.test.cjs tests/history-1994-taoyuan-dated-attendance.test.cjs tests/history-1990-nantou-township-yearbook-gender-summary.test.cjs tests/history-2022-islands-township-source.test.cjs tests/history-2008-metro-stable-roster-reference.test.cjs tests/history-1989-penghu-map-replay-cache.test.cjs tests/history-2022-council-three-cec-source.test.cjs tests/history-2010-metro-glyph18.test.cjs tests/history-1998-kinmen-township-source.test.cjs tests/history-2020-taipei-newtaipei-stable-unlisted-villages.test.cjs tests/history-2024-central-counties-legislative-source.test.cjs tests/history-2024-northern-split-counties-legislative-source.test.cjs tests/history-2024-kaohsiung-legislative-source.test.cjs tests/history-2022-council-penghu-cec-source.test.cjs tests/history-assembly-1996-yunlin-cache.test.cjs tests/history-2024-east-counties-legislative-source.test.cjs tests/history-2024-2012-scoped-cache-revisions.test.cjs tests/history-2024-taichung-legislative-source.test.cjs tests/history-assembly-1996-changhua-current-occupation.test.cjs tests/history-2024-tainan-legislative-source.test.cjs tests/history-kinmen2026-township-original-source.test.cjs tests/history-2024-western-counties-legislative-source.test.cjs tests/history-2024-keelung-president-source-verification.test.cjs tests/history-city-council-1989-incumbency.test.cjs tests/history-2024-newtaipei-legislative-source.test.cjs tests/history-kaohsiung-2026-mountain-862-tongde.test.cjs tests/history-by-election-legislative-original-notices.test.cjs tests/history-council-town-coverage-count.test.cjs tests/history-2024-taoyuan-legislative-source.test.cjs tests/history-hsinchu-county2026-complete-original-source.test.cjs tests/history-taoyuan2012-stable-roster-reference.test.cjs tests/history-taitung2026-complete-original-source.test.cjs tests/history-pingtung2026-complete-original-source.test.cjs tests/history-penghu2026-township-original-source.test.cjs tests/history-lienchiang1998-council-township-source.test.cjs tests/history-nantou1994-shueili-single-candidate-gender.test.cjs tests/history-taitung-lugu-retrospective-winners.test.cjs tests/history-taitung2026-township-original-source.test.cjs tests/history-yilan2026-township-original-source.test.cjs tests/history-yilan1998-incumbency-note.test.cjs tests/kaohsiung-2026-plains112-assets-version.test.cjs tests/history-yunlin2026-complete-original-source.test.cjs tests/tainan-2026-eight-assets-version.test.cjs tests/yunlin-village-assets-version.test.cjs tests/taoyuan-2026-bade-assets-version.test.cjs tests/taoyuan-2026-mountain137-assets-version.test.cjs tests/taoyuan-2014-name-display.test.cjs tests/kaohsiung-2026-mountain161-assets-version.test.cjs tests/history-2014-chiayi-city-council-complete-source.test.cjs tests/history-2014-hsinchu-city-council-complete-source.test.cjs tests/history-2014-keelung-council-complete-source.test.cjs tests/history-2014-yunlin-council-complete-source.test.cjs tests/history-2004-keelung-stable59.test.cjs tests/history-2004-tainan-city-stable78.test.cjs tests/history-villages-ntpc-2026-partial-transfer-notice.test.cjs tests/history-2018-kinmen-council-complete-source.test.cjs tests/history-2018-lienchiang-council-complete-source.test.cjs tests/history-dated-village-map.test.cjs tests/history-2005-tainan-city-stable85-three-ballots.test.cjs tests/history-loader-short-entry.test.cjs tests/history-combined-dialog-scope.test.cjs tests/taoyuan-790-dated-reference.test.cjs
  git add -- history-coverage.js history-loader.js index.html map-v60.html
fi
node scripts/audit_data_completeness.cjs
python3 - "$before" <<'PY'
import json,pathlib,sys
p=pathlib.Path('reports/data-completeness.md')
marker='## 人工复核与下一阶段优先级'
old=pathlib.Path(sys.argv[1]).read_text('utf-8')
new=p.read_text('utf-8')
if marker in old:
    assert marker not in new, 'manual history would duplicate; review'
    p.write_text(new.rstrip()+'\n\n'+old[old.index(marker):].rstrip()+'\n','utf-8')
assert not json.loads(pathlib.Path('reports/data-completeness.json').read_text('utf-8'))['errors']
PY
node - <<'NODE'
const fs=require('node:fs'),m=require('./reports/data-completeness.matrix.json');const a=[];
for(const [office,t] of Object.entries(m.offices))for(const r of t.rows)for(const c of r.years)if(!['core','recorded','na'].includes(c.status))a.push({office,county:r.county,year:c.year,status:c.status,coreGaps:(c.metrics||[]).filter(x=>x.group==='core'&&x.complete<x.total).map(x=>[x.key,x.complete,x.total]),rosterVerified:c.rosterVerified});
fs.writeFileSync('reports/core-completeness-remaining-20261202.json',JSON.stringify({revision:m.revision,remaining:a},null,2)+'\n');
NODE
node scripts/export_core_gap_diagnostics.cjs
node scripts/build_data_backfill_priority.cjs
node scripts/build_backfill_task_library.cjs
node scripts/build_by_election_backfill_queue.cjs
node scripts/audit_legacy_legislative_boundaries.cjs
node scripts/audit_village_elections.cjs
node scripts/village-audit-shards.cjs reports --verify
node scripts/build_history_trend_summaries.cjs
node scripts/build_history_trend_summaries.cjs --check
node --test tests/history-election-data-standard.test.cjs tests/election-queue-isolation.test.cjs tests/village-election-core.test.cjs tests/village-evaluation.test.cjs tests/history-trend-summary.test.cjs
git add -f reports/data-completeness.json reports/data-completeness.csv reports/data-completeness.md reports/data-completeness.matrix.json reports/core-aggregate-completeness-20261202.json reports/core-completeness-remaining-20261202.json reports/core-gap-diagnostics-20261202.json reports/data-backfill-priority.json reports/backfill-task-library.json reports/backfill-task-library.csv reports/by-election-completeness.json reports/by-election-backfill-queue.json reports/by-election-backfill-queue.csv reports/village-completeness.json reports/village-completeness-issues/ reports/village-completeness.md reports/village-evaluation.json reports/village-backfill-queue.json reports/village-by-election-queue.json assets/history-trend-summary-v1
