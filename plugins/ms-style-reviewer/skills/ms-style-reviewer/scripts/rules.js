#!/usr/bin/env node
'use strict';
const {rules,checklist,rule,parseArgs}=require('./common');
const HELP=`Look up rules by ID or by words.

  node rules.js MS-062 MSWSG-WORD-0117     Print these rules.
  node rules.js --search="table header"    Find rules that contain every word.`;
function print(r){
 if(r.kind==='checklist'){
  console.log(r.id+(r.requested?' (replaces '+r.requested+')':'')+' | '+r.category+' > '+r.topic+' | '+(r.source==='general'?'General guidance, not in the Microsoft guide | ':'')+r.rule);
  if(r.microsoftOnly)console.log('  Microsoft only: '+r.microsoftOnly);
  if(r.do)console.log('  Do: '+r.do);if(r.dont)console.log("  Don't: "+r.dont);
 }else{
  console.log(r.id+' | '+r.authority+' | '+r.title+' | '+r.guidance);
  if(r.exception)console.log('  Exception: '+r.exception);if(r.reference)console.log('  '+r.reference);
 }
}
try{
 const args=parseArgs(process.argv.slice(2),['help'],['search']);
 if(args.flags.has('help')||!args.files.length&&!args.values.search){console.log(HELP);process.exit(args.flags.has('help')?0:2)}
 for(const id of args.files){const r=rule(id);if(r)print(r);else{console.log(id+' | No such rule. Do not cite it.');process.exitCode=1}}
 if(args.values.search){
  const words=args.values.search.toLowerCase().split(/\s+/).filter(Boolean);
  const all=[...checklist.filter(c=>!c.mergedInto).map(c=>({kind:'checklist',...c})),...Object.values(rules.rules).map(r=>({kind:'rule',...r}))];
  const text=r=>[r.category,r.topic,r.rule,r.microsoftOnly,r.do,r.dont,r.title,r.guidance,r.exception].join(' ').toLowerCase();
  const hits=all.filter(r=>words.every(w=>text(r).includes(w)));
  hits.slice(0,25).forEach(print);
  console.log(hits.length?hits.length+' found'+(hits.length>25?', first 25 shown':'')+'.':'No matching rule.');
 }
}catch(e){console.error(e.message);process.exitCode=1}
