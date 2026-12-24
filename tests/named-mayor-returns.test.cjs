const test=require('node:test'),a=require('node:assert/strict');
const verify=require('../scripts/check-named-mayor-returns.cjs');
test('1997 and 2001 town mayor returns agree by name and candidate number with the pinned official tuples',async()=>{
 a.deepEqual(await verify(),{scopes:9,towns:89,votes:301,stats:356});
});
