"""Replay all production rows from the reviewed source tables."""
import hashlib
import json
import sys
import subprocess
import copy
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
from build_village_2026_precincts import AREAS, INDEX, OFFICES, OUT, build, read


# The legacy builder intentionally replays the pre-code printed source.  Only
# these three exact later Miaoli shards may restore that older representation:
# authenticate the new original-source proof and remove just its three fields.
MIAOLI_PROOF='sources/history-expansion/research/2026-miaoli-ris-cec-official-village-code-831/evidence.json'
MIAOLI_ORIGINAL={'mayor':'afdb6a3e72aed098c29a05fd06b67f2663fe4131','council':'31a94ff249b78a75c436da3dd1b36fe4ef9fb297','township':'3feeaca61691afbfbca3edc66a2cbb8b66032280'}

def miaoli_original_after_proof(data,office):
    proof_bytes=(ROOT/MIAOLI_PROOF).read_bytes()
    assert hashlib.sha1(b'blob '+str(len(proof_bytes)).encode()+b'\0'+proof_bytes).hexdigest()=='dc122fd653982c0706c7c85ec49b7d71e5eb6a1c'
    assert data['countyCode']=='10005' and data['office']==office and data['ballot']=='regional' and data['year']==2026 and data['electionDate']=='2026-11-28'
    spec,=[p for p in json.loads(proof_bytes)['shards'] if p['office']==office]
    assert spec['path']==f'assets/village-elections/2026-{office}-regional/10005.json' and spec['oldBlob']==MIAOLI_ORIGINAL[office]
    codes={r['id']:r for r in spec['good']};assert len(codes)==len(data['units'])==277 and not spec['hold']
    old=copy.deepcopy(data)
    for u in old['units']:
        row=codes[u['id']]
        assert (u['countyOfficial'],u['townOfficial'],u['nameOfficial'],u['stationIds'])==(row['county'],row['town'],row['village'],row['stationIds'])
        assert u['sourceCode']==row['code'] and u['sourceCodeStatus']=='official_ris_election_period_corroborated'
        assert u['sourceCodeEvidence']=={'kind':'official_ris_cec_election_period','proofFile':MIAOLI_PROOF,'risMonths':['11509','11510','11511'],'electionDate':'2026-11-28'}
        u['sourceCode']=None
        u['sourceCodeStatus']='not_in_source_pending'
        del u['sourceCodeEvidence']
    raw=(json.dumps(old,ensure_ascii=False,separators=(',',':'))+'\n').encode()
    assert hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()==MIAOLI_ORIGINAL[office]
    return old

# Yunlin has five intentionally held glyph variants.  Verify their exact old
# null representation as well as all 387 independently corroborated units.
YUNLIN_PROOF='sources/history-expansion/research/2026-yunlin-ris-cec-official-village-code-1161/evidence.json'
YUNLIN_ORIGINAL={'mayor':'8ab2f771874e386625d174100e24708434a58032','council':'6cd9c686444570834467b1fae1cd738cddf069c7','township':'89e7f4cfe39404aece3547dd811fdcd0914877b5'}
YUNLIN_HOLD={'10009130003','10009170018','10009180016','10009180021','10009200021'}

def yunlin_original_after_proof(data,office):
    proof_bytes=(ROOT/YUNLIN_PROOF).read_bytes()
    assert hashlib.sha1(b'blob '+str(len(proof_bytes)).encode()+b'\0'+proof_bytes).hexdigest()=='25eb864edf1dc17a0e0a27b217ed726701bee342'
    assert data['countyCode']=='10009' and data['office']==office and data['ballot']=='regional' and data['year']==2026 and data['electionDate']=='2026-11-28'
    proof=json.loads(proof_bytes)
    spec,=[p for p in proof['shards'] if p['office']==office]
    assert spec['path']==f'assets/village-elections/2026-{office}-regional/10009.json' and spec['oldBlob']==YUNLIN_ORIGINAL[office]
    codes={r['id']:r for r in spec['good']};held={r['id']:r for r in spec['hold']}
    assert len(codes)==387 and len(held)==5 and len(data['units'])==392 and set(codes).isdisjoint(held)
    assert {r['code'] for r in held.values()}==YUNLIN_HOLD
    assert {'0475','0476'}<=set(next(r for r in codes.values() if r['code']=='10009010039')['stationIds'])
    assert proof['signed0475']['ordinaryNeighborhoodPrinted']=='1月12日' and '0475' not in proof['onlineScopeRows']
    old=copy.deepcopy(data)
    for u in old['units']:
        row=codes.get(u['id']) or held[u['id']]
        assert (u['countyOfficial'],u['townOfficial'],u['nameOfficial'],u['stationIds'])==(row['county'],row['town'],row['village'],row['stationIds'])
        if u['id'] in held:
            assert u['sourceCode'] is None and u['sourceCodeStatus']=='not_in_source_pending' and 'sourceCodeEvidence' not in u
            assert row['risVillage']!=row['village']
            continue
        assert u['sourceCode']==row['code'] and u['sourceCodeStatus']=='official_ris_election_period_corroborated'
        assert u['sourceCodeEvidence']=={'kind':'official_ris_cec_election_period','proofFile':YUNLIN_PROOF,'risMonths':['11509','11510','11511'],'electionDate':'2026-11-28'}
        u['sourceCode']=None
        u['sourceCodeStatus']='not_in_source_pending'
        del u['sourceCodeEvidence']
    raw=(json.dumps(old,ensure_ascii=False,separators=(',',':'))+'\n').encode()
    assert hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()==YUNLIN_ORIGINAL[office]
    return yunlin_builder_before_supplement(old,office)

def yunlin_builder_before_supplement(data,office):
    # #885 is earlier adopted evidence, not a new result from this code batch.
    # Authenticate the two complete existing records plus the fixed pre-885
    # original bytes before projecting the old 12-12 comparison fixture.
    prefix='sources/history-expansion/research/2026-yunlin-public-query-scope-crosscheck/'
    fixed={}
    for filename,expected in [('exceptions.json','d889ebe324f67a6a8debb8199a27ad82abc31cdd'),('sources.json','dedb90643656d387212ce6ca8d03cc24f5e87da3')]:
        b=(ROOT/(prefix+filename)).read_bytes()
        assert hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()==expected
        fixed[filename]=json.loads(b)
    proof=fixed['exceptions.json']
    sources=fixed['sources.json']
    assert proof['doesNotSplitVillageVotes'] is True
    expected={}
    for sid,doc,village,neighbors in [('0061','taixi.pdf','和豐村','21-27,32-37'),('0475','county-bulletin.pdf','文化里','1-12')]:
        assert proof['scopedBulletinTranscription'][sid]==dict(document=doc,page=2,village=village,neighbors=neighbors)
        e=dict(id=sid,sourcePR=885,sourceCommit='017fbcc92f68f5310fcf55287e86c6553312c041',sourceFile=prefix+'exceptions.json',sourceURL=sources[doc]['url'],pages=[2],neighborhoodsOfficial=neighbors,scope='ordinary_ballot_only',sourceReview='official_bulletin_text_rechecked',sourceEvidenceCoverage='supplemental_station_scope_not_full_station_evidence')
        if sid=='0061':e['neighborhoodsOfficialOriginal']='21-27,32-'
        else:e['onlineOrdinaryScopeStatus']='not_listed_in_research_snapshot'
        expected[sid]=(village,e)
    old=copy.deepcopy(data)
    observed=set()
    for u in old['units']:
        if 'stationEvidence' not in u:continue
        assert len(u['stationEvidence'])==1
        e=u['stationEvidence'][0];sid=e['id']
        assert sid in expected and sid not in observed and sid in u['stationIds']
        village,row=expected[sid]
        assert u['nameOfficial']==village and e==row
        if sid=='0061':assert u['townOfficial']=='臺西鄉'
        else:
            assert u['townOfficial']=='斗六市'
            actual,=[x for x in proof['douliu0475ReturnEvidence'] if x['ballot']==office]
            assert actual['printedScope']==village and actual['currentVillageUnit']==u['id']
        observed.add(sid)
        del u['stationEvidence']
    assert observed=={'0061','0475'}
    expected_provenance=[dict(id='885:'+doc,url=sources[doc]['url'],sha256=sources[doc]['sha256'],file=prefix+'sources.json',locator='物理第2页；主Chat复阅正式公报文字层，研究原始字节指纹未独立重算',delivery='official_original',access='record') for doc in ['taixi.pdf','county-bulletin.pdf']]
    assert len(old['provenance'])==3 and old['provenance'][1:]==expected_provenance
    old['provenance']=old['provenance'][:1]
    raw=(json.dumps(old,ensure_ascii=False,separators=(',',':'))+'\n').encode()
    previous=sources['2026-'+office+'-regional.json']
    assert previous['url']==f'https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/e3c815cf37d0e1ef74c447db9e05a44b18cede09/assets/village-elections/2026-{office}-regional/10009.json'
    assert hashlib.sha256(raw).hexdigest()==previous['sha256']
    return old

# Pingtung's one different literal village glyph remains outside the accepted
# code set. Restore only the 442 exact fields after checking the pinned proof.
PINGTUNG_PROOF='sources/history-expansion/research/2026-pingtung-ris-cec-official-village-code-1326/evidence.json'
PINGTUNG_ORIGINAL={'mayor':'086071b8e493d3d98d488da71ab9684e39b4638f','council':'a1aa3dba6b4cc781a7b145ef6961a2c6e4125553','township':'49eacebf0c6da5cd29cfafd54ba351f916c344ae'}

def pingtung_original_after_proof(data,office):
    proof_bytes=(ROOT/PINGTUNG_PROOF).read_bytes()
    assert hashlib.sha1(b'blob '+str(len(proof_bytes)).encode()+b'\0'+proof_bytes).hexdigest()=='a355973e169e1c5741570ccc354b3876cc24676b'
    assert data['countyCode']=='10013' and data['office']==office and data['ballot']=='regional' and data['year']==2026 and data['electionDate']=='2026-11-28'
    proof=json.loads(proof_bytes)
    spec,=[p for p in proof['shards'] if p['office']==office]
    assert spec['path']==f'assets/village-elections/2026-{office}-regional/10013.json' and spec['oldBlob']==PINGTUNG_ORIGINAL[office]
    codes={r['id']:r for r in spec['good']};held={r['id']:r for r in spec['hold']}
    assert len(codes)==442 and len(held)==1 and len(data['units'])==443 and set(codes).isdisjoint(held)
    h,=held.values();assert h['code']=='10013170001' and h['town']=='新園鄉' and h['village']=='瓦磘村' and h['risVillage']=='瓦\U000fffa8村'
    assert proof['holdCodes']==['10013170001'] and len(proof['separateIndigenousScopeDifferences'])==64
    old=copy.deepcopy(data)
    for u in old['units']:
        row=codes.get(u['id']) or held[u['id']]
        assert (u['countyOfficial'],u['townOfficial'],u['nameOfficial'],u['stationIds'])==(row['county'],row['town'],row['village'],row['stationIds'])
        if u['id'] in held:
            assert u['sourceCode'] is None and u['sourceCodeStatus']=='not_in_source_pending' and 'sourceCodeEvidence' not in u
            continue
        assert u['sourceCode']==row['code'] and u['sourceCodeStatus']=='official_ris_election_period_corroborated'
        assert u['sourceCodeEvidence']=={'kind':'official_ris_cec_election_period','proofFile':PINGTUNG_PROOF,'risMonths':['11509','11510','11511'],'electionDate':'2026-11-28'}
        u['sourceCode']=None
        u['sourceCodeStatus']='not_in_source_pending'
        del u['sourceCodeEvidence']
    raw=(json.dumps(old,ensure_ascii=False,separators=(',',':'))+'\n').encode()
    assert hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()==PINGTUNG_ORIGINAL[office]
    return old

# Taitung exact 139 active village IDs in each ordinary ballot. The official
# directory separately retains eleven disabled labels; they are not units.
TAITUNG_PROOF='sources/history-expansion/research/2026-taitung-ris-cec-official-village-code-417/evidence.json'
TAITUNG_ORIGINAL={'mayor':'c55a10cc50af9ebcf786d721156531223063b0ce','council':'32ce1f2c1e2728d89521202198ad81801ebd16f5','township':'01433d55d9779fab001c0027e03d86127ef48ca5'}

def taitung_original_after_proof(data,office):
    proof_bytes=(ROOT/TAITUNG_PROOF).read_bytes()
    assert hashlib.sha1(b'blob '+str(len(proof_bytes)).encode()+b'\0'+proof_bytes).hexdigest()=='f9970455be0888075b20ecbcd791657873dd4f63'
    assert data['countyCode']=='10014' and data['office']==office and data['ballot']=='regional' and data['year']==2026 and data['electionDate']=='2026-11-28'
    proof=json.loads(proof_bytes)
    spec,=[p for p in proof['shards'] if p['office']==office]
    assert spec['path']==f'assets/village-elections/2026-{office}-regional/10014.json' and spec['oldBlob']==TAITUNG_ORIGINAL[office]
    codes={r['id']:r for r in spec['good']}
    assert len(codes)==len(data['units'])==139 and not spec['hold'] and not proof['holdCodes']
    assert len(proof['disabledDirectoryLabels'])==11 and len(proof['separateMountainNoticeExceptions'])==2
    old=copy.deepcopy(data)
    for u in old['units']:
        row=codes[u['id']]
        assert (u['countyOfficial'],u['townOfficial'],u['nameOfficial'],u['stationIds'])==(row['county'],row['town'],row['village'],row['stationIds'])
        assert u['sourceCode']==row['code'] and u['sourceCodeStatus']=='official_ris_election_period_corroborated'
        assert u['sourceCodeEvidence']=={'kind':'official_ris_cec_election_period','proofFile':TAITUNG_PROOF,'risMonths':['11509','11510','11511'],'electionDate':'2026-11-28'}
        u['sourceCode']=None
        u['sourceCodeStatus']='not_in_source_pending'
        del u['sourceCodeEvidence']
    raw=(json.dumps(old,ensure_ascii=False,separators=(',',':'))+'\n').encode()
    assert hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()==TAITUNG_ORIGINAL[office]
    return old


# Yilan's 2026 ordinary three ballots have a later independent, code-only
# RIS/CEC confirmation. Ten Datong township post-recount precinct labels
# remain explicitly held; the original builder must reproduce the old shard.
YILAN_CODE_PROOF='sources/history-expansion/research/2026-yilan-ordinary-ris-cec-official-code-701/evidence.json'
YILAN_ORIGINAL={'mayor':'80e4772579b77401d789539c004c537e4c1475c9','council':'1af4d3889d4dc3cff49a463a8f7029f738c7f503','township':'aea05355d265a2c659fbbce051f359307a734429'}

def yilan_original_after_proof(data,office):
    def hashes(raw):
        return {'bytes':len(raw),'sha256':hashlib.sha256(raw).hexdigest(),
                'gitBlob':hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()}
    def pack(value):
        return (json.dumps(value,ensure_ascii=False,separators=(',',':'))+'\n').encode()
    raw=(ROOT/YILAN_CODE_PROOF).read_bytes()
    assert hashes(raw)['gitBlob']=='b0d7081a70106b4be5f7ed8afbf71bafe8ea2b27'
    proof=json.loads(raw)
    assert proof['administrativeIdentityOnly'] is True and proof['electionDayLegalBoundary'] is False
    spec=proof['ballots'][office]
    assert data['countyCode']=='10002' and data['office']==office and data['ballot']=='regional' and data['year']==2026 and data['electionDate']=='2026-11-28'
    assert spec['path']==f'assets/village-elections/2026-{office}-regional/10002.json'
    assert hashes((ROOT/spec['path']).read_bytes())==spec['new']==hashes(pack(data))
    accepted={r[0]:r for r in spec['acceptedRows']};held=dict(spec['heldRows'])
    assert len(accepted)==len(spec['acceptedRows'])==(227 if office=='township' else 237)
    assert len(held)==len(spec['heldRows'])==(10 if office=='township' else 0)
    assert not set(accepted)&set(held) and set(accepted)|set(held)=={u['id'] for u in data['units']}
    assert all(reason==['post_recount_precinct_unavailable'] and ':10002110:大同鄉:' in uid for uid,reason in held.items())
    old=copy.deepcopy(data)
    identity={'kind':'official_ris_cec_election_period','proofFile':YILAN_CODE_PROOF,'risMonths':['11509','11510','11511'],'electionDate':'2026-11-28'}
    for unit in old['units']:
        uid=unit['id']
        if uid in held:
            assert unit['sourceCode'] is None and unit['sourceCodeStatus']=='not_in_source_pending' and 'sourceCodeEvidence' not in unit
            continue
        row=accepted[uid]
        assert [uid,unit['sourceCode'],unit['sourceCodeStatus'],unit['stationIds'],unit['sourceCodeEvidence']]==[row[0],row[1],'official_ris_election_period_corroborated',row[3],identity]
        assert unit['sourceCode'][:8]==unit['townCode']
        unit['sourceCode']=None
        unit['sourceCodeStatus']=row[2]
        del unit['sourceCodeEvidence']
    assert hashes(pack(old))==spec['prior'] and spec['prior']['gitBlob']==YILAN_ORIGINAL[office]
    return old

HUALIEN_CODE_PROOF='sources/history-expansion/research/2026-hualien-ordinary-ris-cec-official-code-534/evidence.json'
HUALIEN_ORIGINAL={'mayor':'c993258051afee78215ae042ef1008477ea8b7a6','council':'8c0053ed02ac1dcb1fb828e819802b7d29c1ec03','township':'e04f62bffa904071c757c42fe7f5ba8dd9d473ac'}

def hualien_original_after_proof(data,office):
    def hashes(raw):
        return {'bytes':len(raw),'sha256':hashlib.sha256(raw).hexdigest(),
                'gitBlob':hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()}
    def pack(value):
        return (json.dumps(value,ensure_ascii=False,separators=(',',':'))+'\n').encode()
    raw=(ROOT/HUALIEN_CODE_PROOF).read_bytes()
    assert hashes(raw)['gitBlob']=='f862f6daff537f7de85ac900e1db7ebf60d11269'
    proof=json.loads(raw)
    assert proof['administrativeIdentityOnly'] is True and proof['electionDayLegalBoundary'] is False
    spec=proof['ballots'][office]
    assert data['countyCode']=='10015' and data['office']==office and data['ballot']=='regional' and data['year']==2026 and data['electionDate']=='2026-11-28'
    assert spec['path']==f'assets/village-elections/2026-{office}-regional/10015.json'
    assert hashes((ROOT/spec['path']).read_bytes())==spec['new']==hashes(pack(data))
    accepted={r[0]:r for r in spec['acceptedRows']};held=dict(spec['heldRows'])
    assert len(accepted)==len(spec['acceptedRows'])==178
    assert len(held)==len(spec['heldRows'])==0
    assert not set(accepted)&set(held) and set(accepted)|set(held)=={u['id'] for u in data['units']}
    old=copy.deepcopy(data)
    identity={'kind':'official_ris_cec_election_period','proofFile':HUALIEN_CODE_PROOF,'risMonths':['11509','11510','11511'],'electionDate':'2026-11-28'}
    for unit in old['units']:
        uid=unit['id']
        if uid in held:
            assert unit['sourceCode'] is None and unit['sourceCodeStatus']=='not_in_source_pending' and 'sourceCodeEvidence' not in unit
            continue
        row=accepted[uid]
        assert [uid,unit['sourceCode'],unit['sourceCodeStatus'],unit['stationIds'],unit['sourceCodeEvidence']]==[row[0],row[1],'official_ris_election_period_corroborated',row[3],identity]
        assert unit['sourceCode'][:8]==unit['townCode']
        unit['sourceCode']=None
        unit['sourceCodeStatus']=row[2]
        del unit['sourceCodeEvidence']
    assert hashes(pack(old))==spec['prior'] and spec['prior']['gitBlob']==HUALIEN_ORIGINAL[office]
    return old

# Exact later code-only island admissions. Their original printed return and
# old builder scope remain byte-identical; combined units are never split.
ISLAND_CODE_PINS={'10016': {'proof': 'sources/history-expansion/research/2026-penghu-ordinary-ris-cec-official-code-285/evidence.json', 'proofBlob': '0bc2247e2b4350cfd2af40c8afd15cd304419139', 'accepted': 95, 'held': 1, 'ballots': {'mayor': ('cdbcddea4f0b127e94a34a43b517cb3c9208ef15', '2df0b3246a6cca998d50cca871a201969679c4b7'), 'council': ('fc80106e4ce331eaacdec76a70628c0dc6f96004', '76a90b633748a14009e1ef74328cb792846a3611'), 'township': ('1461b9bef8b26646a1afeb31549d260c8147c933', '3efbd10eac817873b10716153b5f74bad04d4b63')}}, '09020': {'proof': 'sources/history-expansion/research/2026-kinmen-ordinary-ris-cec-official-code-111/evidence.json', 'proofBlob': 'fd75f2ac5d6ac5721e065c3ccd795303975cf262', 'accepted': 37, 'held': 0, 'ballots': {'mayor': ('6796f2187e05d5b4d1a56695838c1d06a67a7306', '460342eac5d96bc96e7074994eb96bb1f8be7c51'), 'council': ('3fa14d20e803a78503425faeab68a45ce7351d3f', '9977d9d9aa90b613286212418f1139f189950e2a'), 'township': ('299695788fc3c8ac2b16418d41b7bf9f0074833e', '0e7a2703177e179bd12699436012ea8c430c10b2')}}, '09007': {'proof': 'sources/history-expansion/research/2026-lienchiang-ordinary-ris-cec-official-code-12/evidence.json', 'proofBlob': '19859fbcda7fdec09782af61059e49ee366f9b83', 'accepted': 4, 'held': 7, 'ballots': {'mayor': ('ae6aa8c9eb4730eefbc7cc626259306d6f535d83', '8c1b6258683189f865ec0b146815faafacefc62f'), 'council': ('42716ec10c29e6b33f8e32ab52adde1753b12380', '78a2e899516bb1dfe19010a3af763096e505f0be'), 'township': ('1891b73a812ed324fc990dad219d6e15fac53f12', '7a1274ff04db173b4b3b503c13b382a95b10486f')}}}

def island_original_after_proof(data,office):
    def blob(b):
        return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
    code=data['countyCode']
    p=ISLAND_CODE_PINS[code]
    assert data['office']==office and data['ballot']=='regional' and data['year']==2026 and data['electionDate']=='2026-11-28'
    bb=(ROOT/p['proof']).read_bytes()
    assert blob(bb)==p['proofBlob']
    spec=json.loads(bb)['ballots'][office]
    prior_blob,new_blob=p['ballots'][office]
    assert spec['path']==f'assets/village-elections/2026-{office}-regional/{code}.json'
    assert spec['prior']['gitBlob']==prior_blob and spec['new']['gitBlob']==new_blob
    assert blob((ROOT/spec['path']).read_bytes())==new_blob
    assert read(ROOT/spec['path'])==data
    codes={r[0]:r for r in spec['acceptedRows']}
    held={r[0]:r[1] for r in spec['heldRows']}
    assert len(codes)==len(spec['acceptedRows'])==p['accepted']
    assert len(held)==len(spec['heldRows'])==p['held']
    assert set(codes).isdisjoint(held)
    assert {u['id'] for u in data['units']}==set(codes)|set(held)
    old=copy.deepcopy(data)
    for u in old['units']:
        if u['id'] in held:
            assert u['sourceCode'] is None and u['sourceCodeStatus']=='not_in_source_pending' and 'sourceCodeEvidence' not in u
            if code=='10016':
                assert u['unitType']=='village' and u['nameOfficial']=='嵵裡里' and held[u['id']]==['ris']
            else:
                assert code=='09007' and u['unitType']=='combined' and held[u['id']]==['original_combined_unit_no_single_official_code']
            continue
        row=codes[u['id']]
        assert u['unitType']=='village' and u['stationIds']==row[3] and row[2]=='not_in_source_pending'
        assert u['sourceCode']==row[1] and u['sourceCodeStatus']=='official_ris_election_period_corroborated'
        assert u['sourceCodeEvidence']=={'kind':'official_ris_cec_election_period','proofFile':p['proof'],'risMonths':['11509','11510','11511'],'electionDate':'2026-11-28'}
        u['sourceCode']=None
        u['sourceCodeStatus']=row[2]
        del u['sourceCodeEvidence']
    raw=(json.dumps(old,ensure_ascii=False,separators=(',',':'))+'\n').encode()
    assert blob(raw)==prior_blob
    return old

class PrecinctBatches(unittest.TestCase):
    def test_pinned_research(self):
        self.assertEqual(len(INDEX),40)
        for package in INDEX.values():
            for name,digest in package['sha256'].items():
                path = ROOT/package['directory']/name
                self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(),digest,path)

    def test_replay(self):
        subprocess.run([sys.executable,str(ROOT/MIAOLI_PROOF.replace('evidence.json','verify.py'))],cwd=ROOT,check=True,stdout=subprocess.DEVNULL)
        subprocess.run([sys.executable,str(ROOT/YUNLIN_PROOF.replace('evidence.json','verify.py'))],cwd=ROOT,check=True,stdout=subprocess.DEVNULL)
        subprocess.run([sys.executable,str(ROOT/PINGTUNG_PROOF.replace('evidence.json','verify.py'))],cwd=ROOT,check=True,stdout=subprocess.DEVNULL)
        subprocess.run([sys.executable,str(ROOT/TAITUNG_PROOF.replace('evidence.json','verify.py'))],cwd=ROOT,check=True,stdout=subprocess.DEVNULL)
        for office in OFFICES:
            for code in AREAS:
                with self.subTest(office=office,code=code):
                    raw = build(code,office)
                    data = read(OUT/f'2026-{office}-regional/{code}.json')
                    if code=='10005':data=miaoli_original_after_proof(data,office)
                    if code=='10009':data=yunlin_original_after_proof(data,office)
                    if code=='10013':data=pingtung_original_after_proof(data,office)
                    if code=='10014':data=taitung_original_after_proof(data,office)
                    if code=='10002':data=yilan_original_after_proof(data,office)
                    if code=='10015':data=hualien_original_after_proof(data,office)
                    if code in ('10016','09007'):data=island_original_after_proof(data,office)
                    self.assertEqual(json.loads(json.dumps(raw)),data)
                    units = data['units']
                    stations = [s for u in units for s in u['stationIds']]
                    self.assertEqual(len(set(stations)),len(stations))
                    self.assertEqual(len(stations),AREAS[code][1])
                    self.assertEqual(sum(u['unitType']=='combined' for u in units),7 if code=='09007' else 0)
                    self.assertTrue(all(u['sourceCode'] is None and u['boundaryStatus']=='missing' for u in units))
                    self.assertEqual(data['verification']['taiwanvotes']['matchingCells'],sum(len(u['votes']) for u in units))


    def test_new_taipei_kinmen(self):
        import build_village_2026_ntp_km as new
        new.evidence_check()
        for code,office,ballot in new.PLANS:
            with self.subTest(code=code,office=office,ballot=ballot):
                s = new.build(code,office,ballot)
                data=read(OUT/f'2026-{office}-{ballot}/{code}.json')
                if code=='09020' and ballot=='regional':data=island_original_after_proof(data,office)
                self.assertEqual(s,data)
                for u in s['units']:
                    self.assertEqual(u['stationIds'],[e['id'] for e in u['stationEvidence']])
                    self.assertTrue(all(e['pages'] and min(e['pages'])>0 for e in u['stationEvidence']))
                self.assertEqual(sum(u['unitType']=='unresolved' for u in s['units']),
                                 {'plains':48,'mountain':86}.get(ballot,0))


if __name__=='__main__':
    unittest.main()
