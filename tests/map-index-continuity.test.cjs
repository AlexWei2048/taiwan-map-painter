'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const s=fs.readFileSync('app.js','utf8');
test('only successfully placed administrative reference numbers are compacted, not district numbers',()=>{
 const fn=s.slice(s.indexOf('function compactPlacedNumbers('),s.indexOf('// Highlight the exact'));
 const compact=new Function(fn+';return compactPlacedNumbers')();
 const labels=[{numeric:true,number:'9',text:'9'},{numeric:false,districtNumber:true,text:'12'},{numeric:true,number:'5',text:'5'},{numeric:true,number:'12',text:'12'}];
 assert.equal(compact(labels,3),labels);
 assert.equal(labels[0].number,'5');assert.equal(labels[1].text,'12');assert.equal(labels[2].number,'4');assert.equal(labels[3].number,'6');assert.equal(labels[0].text,labels[0].number);
});
test('index entries use the pooled minority category name instead of an internal identifier',()=>{
 const g=s.slice(s.indexOf('function mapNumberGroup('),s.indexOf('function mapNumberRecord('));
 const group=new Function('featureElectorate','electorateName',g+';return mapNumberGroup')(f=>f.electorate,id=>({indigenous:'少数民族（合设）'})[id]||id);
 assert.equal(group({county:'台北市',electorate:'indigenous'}),'台北市 · 少数民族（合设）');
 assert.equal(group({county:'台北市',electorate:'regional'}),'台北市');
});
