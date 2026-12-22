'use strict';
// Run from the repository root: node tests/ms-style-reviewer/test.js
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const root=path.join(__dirname,'..','..'),skill=path.join(root,'plugins/ms-style-reviewer/skills/ms-style-reviewer');
const {review,rule,rules,checklist}=require(path.join(skill,'scripts/common.js')),{compare,checkReport}=require(path.join(skill,'scripts/verify.js'));
const verbs=(text,o)=>review({text,format:'Markdown'},o).findings.filter(f=>['ORG-001','ORG-002','ORG-003','MSWSG-RULE-0007'].includes(f.id)).map(f=>f.line+' '+f.before+'>'+f.change);
let n=0;const test=(name,run)=>{try{run();n++}catch(e){console.error('Failed: '+name);throw e}};

test('click is the default',()=>{
 assert.deepEqual(verbs('Select **Save**.'),['1 Select>Click']);
 assert.deepEqual(verbs('Click on **Save**.'),['1 Click on>Click']);
 assert.deepEqual(verbs('Click **Save**.'),[]);
});
test('touch only uses select',()=>{
 assert.deepEqual(verbs('On a touch screen, click **Save**.'),['1 click>select']);
 assert.deepEqual(verbs('On a touchscreen, click **Save**.'),['1 click>select']);
 assert.deepEqual(verbs('On your tablet, tap **Next**.'),['1 tap>select']);
 assert.deepEqual(verbs('On a touchscreen, select **Save**.'),[]);
 assert.deepEqual(verbs('On a touchscreen:\n\n1. Click **Save**.\n2. Select **Next**.'),['3 Click>Select']);
 assert.deepEqual(verbs('## Use the tablet app\n\n1. Click **Save**.\n\n## Use the desktop app\n\n1. Select **Save**.'),['3 Click>Select','7 Select>Click']);
});
test('mouse and touch together use click',()=>{
 assert.deepEqual(verbs('On a computer or a touchscreen, select **Save**.'),['1 select>click']);
 assert.deepEqual(verbs('On a computer or a touchscreen, click **Save**.'),[]);
 assert.deepEqual(verbs('On a computer, click **Save**, or on a touchscreen, select **Save**.'),[]);
 assert.deepEqual(verbs('On a computer, click **Save**, or on a touchscreen, click **Save**.'),['1 click>select']);
});
test('exceptions are left alone',()=>{
 for(const s of ['Select the **Backup** checkbox.','On a touchscreen, tap and hold the file.','Right-click the file.','On your tablet, open the app. Select **Save**.','The mobile app supports dark mode. To turn it on, select **Settings**.','Select the rows that you want to copy.','Verify your phone number, and then click **Next**.','Tap the keg.','Use `click Save` in the script.'])assert.deepEqual(verbs(s),[],s);
});
test('Microsoft only uses select',()=>{
 assert.deepEqual(verbs('Click **Save**.',{microsoft:true}),['1 Click>Select']);
 assert.deepEqual(verbs('Select **Save**. On a touchscreen, tap **Save**.',{microsoft:true}),[]);
 assert(!review({text:'Select **Save**.',format:'Markdown'},{microsoft:true}).findings.some(f=>f.id.startsWith('ORG')));
});
test('touchscreen is one word',()=>{
 const hits=t=>review({text:t,format:'Markdown'}).findings.filter(f=>f.id==='MSWSG-WORD-0164').map(f=>f.before);
 assert.deepEqual(hits('On a touch screen, select **Save**.'),['touch screen']);
 assert.deepEqual(hits('On a touchscreen, select **Save**.'),[]);
 const text=[JSON.stringify(checklist),JSON.stringify(Object.values(rules.rules).filter(r=>r.id!=='MSWSG-WORD-0164')),fs.readFileSync(path.join(skill,'SKILL.md'),'utf8')].join(' ');
 assert(!/touch screen/i.test(text),'The skill still says "touch screen".');
});
test('rows without a guide source are labeled',()=>{
 const general=checklist.filter(x=>x.source==='general');
 assert(general.length>=40&&general.every(x=>['general'].includes(x.source)&&!x.mergedInto));
 assert(checklist.every(x=>x.source===undefined||x.source==='general'));
 const core=fs.readFileSync(path.join(skill,'references/checklist-core.md'),'utf8');
 assert.match(core,/- MS-033 \*\(General guidance, not in the Microsoft guide\.\)\*/);
 assert.doesNotMatch(core,/- MS-001 \*\(General/);
 assert.match(execFileSync('node',[path.join(skill,'scripts/rules.js'),'MS-033'],{encoding:'utf8'}),/General guidance, not in the Microsoft guide/);
 assert(!/sign-in \(adjective|"sign-in" \(adjective/.test(JSON.stringify(checklist)),'A row still recommends sign-in as a noun.');
});
test('protected names are not flagged',()=>{
 const hits=o=>review({text:'Open the multi-cloud console.',format:'Markdown'},o).findings.filter(f=>f.id==='MSWSG-WORD-0117').length;
 assert.equal(hits({}),1);assert.equal(hits({names:['multi-cloud console']}),0);
});
test('every scripted rule still finds its own example',()=>{
 // Word choice examples are short and literal, so each one must be found, and its correction must not be.
 let checked=0;
 for(const r of Object.values(rules.rules).filter(r=>/^MSWSG-WORD-0(?:04[2-9]|05\d|06\d|13\d|14\d|15\d|11[46789]|12[0-9])$/.test(r.id))){
  const has=t=>review({text:'Use '+t+'.',format:'Markdown'}).findings.some(f=>f.id===r.id);
  if(['MSWSG-WORD-0133','MSWSG-WORD-0135'].includes(r.id))continue; // These need a following noun.
  assert(has(r.tests.flag),r.id+' flag');assert(!has(r.tests.accept),r.id+' accept');checked++;
 }
 assert(checked>60,'checked '+checked);
});
test('checklist data is consistent',()=>{
 assert.equal(checklist.length,551);assert.equal(new Set(checklist.map(x=>x.id)).size,551);
 for(const x of checklist){assert(x.rule&&x.category&&x.topic,x.id);if(x.mergedInto)assert(!checklist.find(y=>y.id===x.mergedInto).mergedInto,x.id)}
 const text=JSON.stringify(checklist);
 for(const bad of [/check box/,/drop-down/,/\ba\.m\./,/allowlist(?!\W*$)/i,/\buser name\b/])assert(!checklist.some(x=>!x.mergedInto&&bad.test(x.rule+' '+(x.do||''))),String(bad));
 assert(rule('ms-334').id==='MS-318'&&rule('MS-999')===null&&text.length>1000);
});
// Private names are listed in .blocked-names, one per line. Git ignores that file, so the names are never published.
const namesFile=path.join(root,'.blocked-names');
if(fs.existsSync(namesFile))test('no file that Git would publish has a blocked name',()=>{
 const names=fs.readFileSync(namesFile,'utf8').split('\n').map(x=>x.trim().toLowerCase()).filter(Boolean);
 assert(names.length,'.blocked-names is empty');
 const files=execFileSync('git',['ls-files','-z','--cached','--others','--exclude-standard'],{cwd:root,encoding:'utf8'}).split('\0').filter(Boolean);
 assert(files.length>20&&!files.includes('.blocked-names'));
 for(const f of files){
  const p=path.join(root,f);if(!fs.existsSync(p))continue;
  const text=(f+'\n'+fs.readFileSync(p,'utf8')).toLowerCase();
  names.forEach((x,k)=>assert(!text.includes(x),f+' contains the name on line '+(k+1)+' of .blocked-names'));
 }
});
else console.log('Skipped the blocked name check: there is no .blocked-names file.');
test('verify finds lost facts',()=>{
 const a='---\ntitle: X\n---\n\nRun `az login`, open [the guide](https://example.com/a), wait 5 minutes, and click **Save**.\n\n```sh\ncurl {id}\n```\n\n1. Email <me@example.com>.\n';
 assert.deepEqual(compare(a,a,[]),{must:[],check:[]});
 assert.deepEqual(compare(a,a.replace('5 minutes','five minutes'),[]),{must:[],check:[]});
 const lost=compare(a,a.replace('curl {id}','curl <id>').replace('az login','az signin').replace('/a)','/b)').replace('5','7').replace('**Save**','**Store**').replace('title: X','title: Y'),['the guide']);
 assert.equal(lost.must.length,4);assert.equal(lost.check.length,5);
 assert.equal(compare('Use Migration Plan.','Use the plan.',['Migration Plan']).must.length,1);
 assert.deepEqual(compare('Open the file.\n\n    1. Go.','1. Open the file.\n2. Go.',[]),{must:[],check:[]});
});
test('verify checks the issues table',()=>{
 const draft='Click on **Save** in order to finish. Use A | B.';
 const row=(q,r)=>'| 1 | '+q+' | '+r+' | x |';
 assert.deepEqual(checkReport(row('Click on Save … finish.<br>A \\| B','MS-222'),draft),[]);
 assert.equal(checkReport(row('Press Save','MS-222'),draft).length,1);
 assert.equal(checkReport(row('Click on','MS-900'),draft).length,1);
 assert.equal(checkReport(row('Click on','Some rule'),draft).length,1);
 assert.deepEqual(checkReport(row('Click on','General guidance (no rule)'),draft),[]);
 assert.equal(checkReport('None',draft).length,1);
});
test('commands run from another folder',()=>{
 const run=(...a)=>execFileSync('node',[path.join(skill,'scripts',a[0]),...a.slice(1)],{encoding:'utf8',cwd:'/',input:'Click on **Save**.'});
 assert.match(run('scan.js','-'),/ORG-001/);assert.match(run('scan.js','-','--microsoft'),/MSWSG-RULE-0007/);
 assert.match(run('rules.js','--search=table caption'),/MS-392/);
 assert.throws(()=>execFileSync('node',[path.join(skill,'scripts/scan.js'),'-','--bogus'],{input:'x',stdio:'pipe'}));
 execFileSync('node',[path.join(root,'tools/build-ms-references.js'),'--check'],{stdio:'pipe'});
});
console.log(n+' tests passed.');
