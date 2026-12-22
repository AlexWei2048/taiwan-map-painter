'use strict';
const test=require('node:test'),a=require('node:assert/strict'),report=require('../reports/data-completeness.json'),diagnostics=require('../reports/core-gap-diagnostics-20261202.json');
test('Prepared 1991 assembly audit replaces provisional list seat input only, retaining the separate original quota announcement review',()=>{
 const rows=report.issues.filter(x=>x[0]===1991&&x[1]==='national-assembly'&&x[4]==='全部地区'&&String(x[9]).startsWith('reserved_seats_list'));
 a.equal(rows.length,1);a.equal(rows[0][6],'reserved_seats_list_original');a.equal(rows[0][8],'unverified');a.equal(rows[0][9],'reserved_seats_list_original');a.match(rows[0][11],/0 \/ 4/);
 a.ok(!report.issues.some(x=>x[0]===1991&&x[1]==='national-assembly'&&x[9]==='reserved_seats_list'));
 a.equal(report.issues.filter(x=>x[0]===1996&&x[1]==='national-assembly'&&x[9]==='reserved_seats_list_original').length,1);
 a.deepEqual(report.errors,[]);
});
test('Prepared Yilan audit retains the conflicting first district and both missing exact boundary and turnout fields',()=>{
 const y=diagnostics.remaining.find(x=>x.year===1991&&x.office==='national-assembly'&&x.county==='宜兰县');
 a.ok(y);
 const metric=label=>y.metrics.find(x=>x.label===label);
 a.deepEqual([metric('宜兰官方乡镇票与选区总票一致').complete,metric('宜兰官方乡镇票与选区总票一致').total],[1,2]);
 for(const label of ['区域选区投票统计','当届原始选区边界'])a.deepEqual([metric(label).complete,metric(label).total],[0,2]);
});
