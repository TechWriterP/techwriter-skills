'use strict';
const OrganizationProfiles=(()=>{
 const version=1,defaultName='Default house conventions';
 function validate(value,db){
  const fail=()=>{throw Error('Invalid organization profile. Use version 1, a name, enabledRules, and protectedTerms only.')};
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).sort().join(',')!=='enabledRules,name,protectedTerms,version'||value.version!==version)fail();
  if(typeof value.name!=='string'||!value.name.trim()||value.name.length>80||/[\x00-\x1f\x7f]/.test(value.name))fail();
  if(!Array.isArray(value.enabledRules)||value.enabledRules.length>10||value.enabledRules.some(id=>typeof id!=='string'||!/^ORG-\d{3}$/.test(id)||!Object.hasOwn(db.rules,id))||new Set(value.enabledRules).size!==value.enabledRules.length)fail();
  if(!Array.isArray(value.protectedTerms)||value.protectedTerms.length>100||value.protectedTerms.some(t=>typeof t!=='string'||!t.trim()||t.length>120||/[\x00-\x1f\x7f]/.test(t)))fail();
  const profile={version,name:value.name.trim(),enabledRules:[...value.enabledRules].sort(),protectedTerms:[...new Set(value.protectedTerms.map(t=>t.trim()))]};
  if(new TextEncoder().encode(JSON.stringify(profile,null,2)).length>32768)throw Error('Keep the exported profile within 32 KiB.');
  return profile;
 }
 function defaults(db){return validate({version,name:defaultName,enabledRules:Object.keys(db.rules).filter(id=>id.startsWith('ORG-')),protectedTerms:[]},db)}
 function parse(text,db){if(typeof text!=='string'||new TextEncoder().encode(text).length>32768)throw Error('Choose a profile JSON file no larger than 32 KiB.');let value;try{value=JSON.parse(text)}catch{throw Error('The profile file isn’t valid JSON. Export the profile again, or fix the file in a text editor.')}return validate(value,db)}
 function run(input,db,options={}){
  const {organizationProfile,...rest}=options;
  const config=organizationProfile===undefined?null:validate(organizationProfile,db);
  const enabled=rest.team!==false&&config;
  const engine=typeof review==='function'?review:require('./engine');
  const report=engine(input,db,{...rest,protectedTerms:[...(rest.protectedTerms||[]),...(enabled?config.protectedTerms:[])]});
  if(enabled){
   const excluded=id=>id.startsWith('ORG-')&&!config.enabledRules.includes(id);
   report.findings=report.findings.filter(f=>!excluded(f.id));
   report.checks=report.checks.filter(id=>!excluded(id));report.inactive=Object.keys(db.rules).filter(id=>!report.checks.includes(id));
   for(const row of report.execution)if(excluded(row.id)){row.status='Not applicable';row.reason='Organization profile excluded';row.count=0}
   report.organizationProfile={...config,applied:true};
  }else if(config)report.organizationProfile={...config,applied:false};
  return report;
 }
 return {validate,defaults,parse,run,defaultName};
})();
if(typeof module!=='undefined')module.exports=OrganizationProfiles;
