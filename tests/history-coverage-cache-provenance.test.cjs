'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),path=require('node:path'),L=require('../history-loader.js'),H=require('./helpers/history-coverage-cache-provenance.cjs');
test('projection rejects invalid coverage requests and preserves actual noncoverage URLs',async()=>{
 const root=path.resolve(__dirname,'..'),v=H.coverageVersions(root),loaded=[],preloaded=[],doc={querySelector:()=>null,createElement:()=>({dataset:{}}),head:{append:n=>preloaded.push(n.href)},body:{append:n=>{loaded.push(n.src);n.onload()}}};
 L.domScriptPreloader(doc)(['history-coverage.js','history-local.js']);for(const name of ['history-coverage.js','history-local.js'])await L.domScriptLoader(doc)(name);
 A.deepEqual(loaded,preloaded);A.equal(loaded[0],v.actual);A.equal(preloaded[0],v.actual);A.equal(H.projectCoverageURL(loaded[0],root),v.semantic);A.equal(H.projectCoverageURL(preloaded[0],root),v.semantic);
 A.equal(H.projectCoverageURL(loaded[1],root),loaded[1]);
 for(const bad of ['history-coverage.js','history-coverage.js?v=coverage-'+ '0'.repeat(40),v.semantic,v.actual+'&x=1'])A.throws(()=>H.projectCoverageURL(bad,root));
});
