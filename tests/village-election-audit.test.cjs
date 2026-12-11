'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {scopeAudit,validateScope,applicable}=require('../scripts/audit_village_completeness.cjs');
const config=require('../config/election-data-requirements.json');
const fixture={
  "id": "s",
  "nature": "regular",
  "year": 2024,
  "office": "president",
  "county": "C",
  "contestId": "e",
  "pollingDate": "2024-01-13",
  "electorate": "regional",
  "optionIds": [
    "a"
  ],
  "optionEvidence": {
    "url": "fixture",
    "locator": "row 1"
  },
  "rosterComplete": true,
  "rosterEvidence": {
    "url": "fixture",
    "locator": "row 1"
  },
  "villages": [
    {
      "id": "v",
      "townId": "t",
      "validFrom": "2020-01-01",
      "historyEvidence": {
        "url": "fixture",
        "locator": "row 1"
      },
      "contestEvidence": {
        "url": "fixture",
        "locator": "row 1"
      }
    }
  ],
  "units": [
    {
      "id": "u",
      "villageIds": [
        "v"
      ],
      "method": "direct_village",
      "evidence": {
        "url": "fixture",
        "locator": "row 1"
      },
      "review": {
        "reviewer": "r",
        "date": "2026-12-12",
        "reason": "fixture"
      },
      "registered_voters": 3,
      "ballots_cast": 2,
      "valid_votes": 2,
      "invalid_votes": 0,
      "votes": {
        "a": 2
      }
    }
  ],
  "parents": [
    {
      "level": "town",
      "id": "t",
      "scopeId": "s",
      "evidence": {
        "url": "fixture",
        "locator": "row 1"
      },
      "registered_voters": 3,
      "ballots_cast": 2,
      "valid_votes": 2,
      "invalid_votes": 0,
      "votes": {
        "a": 2
      }
    },
    {
      "level": "county",
      "id": "C",
      "scopeId": "s",
      "evidence": {
        "url": "fixture",
        "locator": "row 1"
      },
      "registered_voters": 3,
      "ballots_cast": 2,
      "valid_votes": 2,
      "invalid_votes": 0,
      "votes": {
        "a": 2
      }
    },
    {
      "level": "contest",
      "id": "e",
      "scopeId": "s",
      "evidence": {
        "url": "fixture",
        "locator": "row 1"
      },
      "registered_voters": 3,
      "ballots_cast": 2,
      "valid_votes": 2,
      "invalid_votes": 0,
      "votes": {
        "a": 2
      }
    },
    {
      "level": "all",
      "id": "regional",
      "scopeId": "s",
      "evidence": {
        "url": "fixture",
        "locator": "row 1"
      },
      "registered_voters": 3,
      "ballots_cast": 2,
      "valid_votes": 2,
      "invalid_votes": 0,
      "votes": {
        "a": 2
      }
    }
  ]
};
const matrix={
  "revision": "fixture",
  "offices": {
    "president": {
      "rows": [
        {
          "county": "C",
          "years": [
            {
              "year": 2024,
              "status": "core"
            },
            {
              "year": 2020,
              "status": "na"
            }
          ]
        }
      ]
    }
  }
};
// Use three-source agreement in the synthetic fixture; no source review is presumed.
for(const u of fixture.units){
 const vals={registered_voters:u.registered_voters,ballots_cast:u.ballots_cast,valid_votes:u.valid_votes,invalid_votes:u.invalid_votes,...Object.fromEntries(Object.entries(u.votes).map(([k,v])=>['votes:'+k,v]))};
 u.sourceReviews=Object.fromEntries(Object.entries(vals).map(([k,value])=>[k,{primary:Object.fromEntries(['nccu','taiwanvotes','cec'].map(id=>[id,{state:'record',url:'fixture',locator:'row',value}]))}]));
}
fixture.parents=fixture.parents.filter(p=>p.level!=='contest');
fixture.parents.find(p=>p.level==='county').level='county_contest_intersection';
fixture.fullContestAndAllScope=true;
fixture.fullScopeEvidence=fixture.rosterEvidence;
test('village requirements do not change the eight election categories, upper-level core rules or source order',()=>{
 assert.equal(Object.keys(config.rules).length,8);assert.equal(config.sourceVerification.sourceOrdering,'none');
 assert.ok(!config.excludedGeography.includes('village'));
 assert.deepEqual(config.rules['provincial-council'].plains.levels,['all','county','district','town']);
 assert.equal(config.rules.legislative.party_before_2008.villageLevel,'derived_direct_votes_only');
 assert.ok(!applicable(config,'legislative',2004).includes('party_since_2008'));
 assert.ok(!applicable(config,'legislative',1989).includes('occupational_1989'));
 assert.deepEqual(applicable(config,'village-chief',2026),[]);
});
test('unknown historical denominator and regular/by-election isolation',()=>{
 const old=JSON.stringify(matrix),a=scopeAudit(matrix,null,config,{schemaVersion:1,scopes:[]},{},'regular');
 assert.equal(a.scopeCount,1);assert.equal(a.expectedVillages,null);assert.equal(a.taskCount,9);assert.equal(JSON.stringify(matrix),old);
 const b=scopeAudit(null,{nature:'by-election',records:[{id:'by:1',office:'township',date:'2024-01-13',year:2024,county:'C',district:'T'}]},config,{schemaVersion:1,scopes:[]},{},'by-election');
 assert.equal(b.scopeCount,1);assert.ok(b.tasks.every(t=>t.contestId==='by:1'));assert.notEqual(b.tasks[0].taskId,a.tasks[0].taskId);
});
test('direct village rows, arithmetic and boundary proof are separate',()=>{
 const a=validateScope(fixture,config);assert.equal(a.dimensions.village_votes,'complete');assert.equal(a.dimensions.village_boundary,'partial');assert.equal(a.dimensions.reconciliation,'complete');assert.equal(a.dimensions.precinct_mapping,'na');
 const x=structuredClone(fixture);x.units[0].votes.a=3;assert.equal(validateScope(x,config).dimensions.reconciliation,'conflict');
 const y=structuredClone(fixture);y.units[0].invalid_votes=null;assert.equal(validateScope(y,config).dimensions.village_statistics,'unknown');
 const z=structuredClone(fixture);z.parents[0].registered_voters=4;assert.equal(validateScope(z,config).dimensions.reconciliation,'conflict');
});
test('combined reporting unit never credits individual villages or duplicates votes',()=>{
 const x=structuredClone(fixture);x.villages.push({id:'w',townId:'t'});x.units[0].method='combined_reporting_unit';x.units[0].villageIds.push('w');
 const a=validateScope(x,config);assert.equal(a.acceptedCombinedUnits,1);assert.equal(a.acceptedSingleVillages,0);assert.notEqual(a.dimensions.village_votes,'complete');
 x.units.push({...x.units[0],id:'duplicate'});assert.equal(validateScope(x,config).dimensions.village_votes,'conflict');
});
test('precinct mapping must carry same-scope evidence and match exact counts',()=>{
 const x=structuredClone(fixture);x.units[0].method='verified_precinct_aggregation';assert.equal(validateScope(x,config).dimensions.precinct_mapping,'conflict');
 x.units[0].mappingEvidence=fixture.rosterEvidence;x.units[0].precincts=[{...fixture.units[0],id:'p',mappingEvidence:fixture.rosterEvidence}];assert.equal(validateScope(x,config).dimensions.precinct_mapping,'complete');
 x.units[0].precincts[0].villageIds=['other'];assert.equal(validateScope(x,config).dimensions.precinct_mapping,'conflict');
});
test('unreviewed numbers are not accepted and canvas boundaries never count as historical',()=>{
 const x=structuredClone(fixture);delete x.units[0].sourceReviews;assert.equal(validateScope(x,config).acceptedSingleVillages,0);
 const y=structuredClone(fixture);y.villages[0].geometry={historical:true,asset:'assets/map-villages-current-1.json',version:'2026',validFrom:'2020-01-01',evidence:y.rosterEvidence,validation:{status:'passed',evidence:y.rosterEvidence}};assert.notEqual(validateScope(y,config).dimensions.village_boundary,'complete');
 const z=structuredClone(fixture);delete z.fullScopeEvidence;assert.equal(validateScope(z,config).dimensions.reconciliation,'partial');
});
