'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p)),blob=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const newer='-legislative2012-islands-four-ballots-source-v1-legislative2012-seven-four-ballots-source-v1-legislative2012-central-three-four-ballots-source-v1';
const priorSeven=['islands','east-chiayi','north-three','hsinchu-county','nantou-county','miaoli-county','yunlin-county'].map(x=>'-legislative2016-'+x+'-four-ballots-source-v1').join('');
const priorFour=['chiayi-county','pingtung-county','changhua-county','tainan-city'].map(x=>'-legislative2016-'+x+'-four-ballots-source-v1').join('');
const metro2016='-legislative2016-taipei-city-four-ballots-source-v1-legislative2016-new-taipei-city-four-ballots-source-v1-legislative2016-taichung-city-four-ballots-source-v1-legislative2016-kaohsiung-city-four-ballots-source-v1';
const metro2020='-taipei-city2020-four-ballots-source-v1-new-taipei-city2020-four-ballots-source-v1-taoyuan-city2020-four-ballots-source-v1-taichung-city2020-four-ballots-source-v1-tainan-city2020-four-ballots-source-v1-kaohsiung-city2020-four-ballots-source-v1';
const latest='-legislative2012-southcentral-three-four-ballots-source-v1-legislative2012-tainan-city-four-ballots-source-v1-legislative2012-taichung-city-four-ballots-source-v1-legislative2012-kaohsiung-city-four-ballots-source-v1-legislative2012-taipei-city-four-ballots-source-v1-legislative2012-new-taipei-city-four-ballots-source-v1';
const prior2020=['nantou','yunlin','pingtung','changhua','chiayi','hsinchu'].map(x=>'-'+x+'-county2020-four-ballots-source-v1').join('');
test('2012 three source revision groups preserve distinct prior thirteen+four 2016 counties and six 2020 source semantics',()=>{
 const source=read('history-loader.js').toString(),anchor='return{HISTORY_STYLES,',module={exports:{}};
 A.equal(source.split(anchor).length,2);for(const chain of [newer,priorSeven,priorFour,latest,prior2020,metro2016,metro2020])A.equal(source.split(chain).length,2);
 vm.runInNewContext(source.replace(anchor,'return{semantic:versions["history-coverage.js"],HISTORY_STYLES,'),{module},{filename:'history-loader.js',timeout:2500});
 A.ok(module.exports.semantic.endsWith(priorSeven+priorFour+metro2016+newer+latest+prior2020+metro2020));
 const expected='history-loader.js?v=loader-'+blob(Buffer.from(source));
 for(const f of ['index.html','map-v60.html']){const html=read(f).toString(),tags=[...html.matchAll(/<script\b[^>]*\bsrc="history-loader\.js\?v=[^"]+"[^>]*>/g)];A.equal(tags.length,1);
  for(const [attr,val] of [['src',expected],['data-history-coverage-2012-source-chain',newer],['data-history-coverage-2012-later-source-chain',latest],['data-history-coverage-2016-source-chain',priorSeven],['data-history-coverage-2016-later-source-chain',priorFour],['data-history-coverage-2016-metro-source-chain',metro2016],['data-history-coverage-source-chain',prior2020],['data-history-coverage-2020-metro-source-chain',metro2020]])A.ok(tags[0][0].includes(attr+'="'+val+'"'),f+' '+attr);
 }
 A.deepEqual(read('index.html'),read('map-v60.html'));
});
test('2012 source coverage is fetched only under exact current short Git-content address and both loaders agree',async()=>{
 const L=require('../history-loader.js'),bytes=read('history-coverage.js'),expected='history-coverage.js?v=coverage-'+blob(bytes),loaded=[],pre=[];
 const doc={querySelector:()=>null,createElement:()=>({dataset:{}}),head:{append:n=>pre.push(n.href)},body:{append:n=>{loaded.push(n.src);n.onload()}}};
 L.domScriptPreloader(doc)(['history-coverage.js']);await L.domScriptLoader(doc)('history-coverage.js');
 A.deepEqual(loaded,[expected]);A.deepEqual(pre,[expected]);A.ok(expected.length<128);
 A.notEqual(blob(bytes),blob(Buffer.concat([bytes,Buffer.from('x')])));
});
