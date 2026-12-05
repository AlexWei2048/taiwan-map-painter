const test=require('node:test');
const assert=require('node:assert/strict');
const Core=require('../history-core.js');
const Legislative=require('../history-legislative.js');

test('legacy countywide legislative districts use the same zero key as their map geometry',()=>{
  for(const label of ['南投县','南投县选举区','南投县选区','台北市','金门县选举区']){
    assert.equal(Core.districtNumber(label),'0',label);
    assert.equal(Core.districtNumber(label),String(Legislative.districtNumber(label)),label+' geometry key');
  }
  assert.equal(Core.districtNumber('南投县第1选区'),'1');
  assert.equal(Core.districtNumber('第2选举区'),'2');
  assert.equal(Core.districtNumber('第十一选区'),'11');
});

test('1992–2004 regional district result keys reconcile with the historical map adapter',()=>{
  for(const year of [1992,1995,1998,2001,2004]){
    const snapshot=require('../assets/history-legislative-'+year+'.json');
    const districts=new Map();
    for(const row of snapshot.rows){
      if(row.electorate!=='regional'||row.level!=='district')continue;
      districts.set(row.county+'|'+row.district,row);
    }
    assert.ok(districts.size>0,String(year)+' has regional district records');
    for(const [key,row] of districts){
      const resultKey=Core.districtNumber(row.district);
      const geometryKey=String(Legislative.districtNumber(row.district));
      assert.equal(resultKey,geometryKey,String(year)+' '+key+' result/map key mismatch');
      assert.notEqual(resultKey,'',String(year)+' '+key+' must not be treated as unmatched');
    }
  }
});

test('2004 Nantou countywide district resolves to the map feature number 0',()=>{
  const snapshot=require('../assets/history-legislative-2004.json');
  const row=snapshot.rows.find(r=>r.electorate==='regional'&&r.level==='district'&&r.county==='南投县');
  assert.ok(row);
  assert.equal(row.district,'南投县选举区');
  assert.equal(Core.districtNumber(row.district),'0');
  assert.equal(Legislative.districtNumber(row.district),0);
});
