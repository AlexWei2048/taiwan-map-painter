'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),vm=require('node:vm'),A=require('node:assert/strict');
const records=new Map();
function coverageVersions(root){
 root=path.resolve(root);
 if(records.has(root))return records.get(root);
 const bytes=fs.readFileSync(path.join(root,'history-coverage.js')),loader=fs.readFileSync(path.join(root,'history-loader.js'),'utf8'),anchor='return{HISTORY_STYLES,';
 const sha=crypto.createHash('sha1').update(Buffer.from('blob '+bytes.length+'\0')).update(bytes).digest('hex');
 A.equal(loader.split(anchor).length,2,'the exact production loader export anchor is required');
 const module={exports:{}};
 // Isolated test introspection of the existing, unmodified semantic version table.
 vm.runInNewContext(loader.replace(anchor,'return{coverageSemanticVersion:versions["history-coverage.js"],HISTORY_STYLES,'),{module},{filename:'history-loader.js',timeout:2500});
 const version=module.exports.coverageSemanticVersion;A.equal(typeof version,'string');A.ok(version.length>0);
 const result={actual:'history-coverage.js?v=coverage-'+sha,semantic:'history-coverage.js?v='+version};
 records.set(root,result);return result;
}
function projectCoverageURL(url,root){
 A.equal(typeof url,'string');
 if(!/^history-coverage\.js(?:[?#]|$)/.test(url))return url;
 const versions=coverageVersions(root);
 A.equal(url,versions.actual,'actual coverage request must reference exact current Git blob');
 return versions.semantic;
}
module.exports={coverageVersions,projectCoverageURL};
