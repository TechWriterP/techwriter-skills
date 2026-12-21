'use strict';
const fs=require('node:fs'),path=require('node:path');
const data=path.join(__dirname,'..','data');
const rules=JSON.parse(fs.readFileSync(path.join(data,'rules.json'),'utf8'));
const checklist=JSON.parse(fs.readFileSync(path.join(data,'checklist.json'),'utf8'));
const {importFile}=require('./engine/formats');
const profiles=require('./engine/profiles'),editorial=require('./engine/editorial');

// Returns {flags, values, files}. Unknown options stop the run, so that a typo is never ignored.
function parseArgs(argv,flagNames,valueNames){
 const out={flags:new Set(),values:{},files:[]};
 for(const a of argv){
  const m=a.match(/^--([\w-]+)(?:=([\s\S]*))?$/);
  if(!m){out.files.push(a);continue}
  if(m[2]===undefined&&flagNames.includes(m[1]))out.flags.add(m[1]);
  else if(m[2]!==undefined&&valueNames.includes(m[1]))out.values[m[1]]=m[2];
  else throw Error('Unknown option: '+a+'. Use --help.');
 }
 return out;
}
async function load(file){
 return importFile(file==='-'?'stdin.md':file,fs.readFileSync(file==='-'?0:file),{});
}
function review(doc,{microsoft=false,general=false,provider='All',profile,names=[]}={}){
 const organizationProfile=profile?profiles.parse(fs.readFileSync(profile,'utf8'),rules):undefined;
 const report=profiles.run(doc.text,rules,{organizationProfile,documentInfo:doc,provider,protectedTerms:names,audience:general?'general':'technical',team:!microsoft});
 editorial.scan(report,rules,doc.text,doc);
 return report;
}
const splitNames=s=>(s||'').split(';').map(x=>x.trim()).filter(Boolean);
const profileNames=file=>file?profiles.parse(fs.readFileSync(file,'utf8'),rules).protectedTerms:[];
function rule(id){
 id=id.toUpperCase();
 const c=checklist.find(x=>x.id===id);
 if(c)return c.mergedInto?{...rule(c.mergedInto),requested:id}:{kind:'checklist',...c};
 return Object.hasOwn(rules.rules,id)?{kind:'rule',...rules.rules[id]}:null;
}
module.exports={rules,checklist,parseArgs,load,review,rule,splitNames,profileNames};
