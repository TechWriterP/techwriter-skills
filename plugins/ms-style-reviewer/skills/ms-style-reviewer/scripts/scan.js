#!/usr/bin/env node
'use strict';
const {parseArgs,load,review,splitNames}=require('./common');
const HELP=`Scan a draft with the scripted style checks. Runs offline and never changes the file.

  node scan.js FILE [options]     FILE is .md, .markdown, .mdx, .txt, or .docx. Use - for text from stdin.

  --microsoft          Follow Microsoft guidance only. Turns off the house conventions.
  --profile=FILE       Use an organization profile (JSON).
  --names="A;B"        Leave these exact names alone.
  --general            Review for a general audience instead of a technical one.
  --provider=NAME      Check cloud names for one provider: AWS, Azure, Google Cloud, or VMware.
  --text               Print the draft as numbered lines and stop. Use it to read a Word file.
  --json               Print the findings as JSON.`;
const clip=(s,n)=>{s=s.replace(/\s+/g,' ').trim();return s.length>n?s.slice(0,n-1)+'…':s};
async function main(){
 const args=parseArgs(process.argv.slice(2),['microsoft','general','text','json','help'],['profile','names','provider']);
 if(args.flags.has('help')||args.files.length!==1){console.log(HELP);process.exitCode=args.flags.has('help')?0:2;return}
 const provider=args.values.provider||'All';
 if(!['All','AWS','Azure','Google Cloud','VMware'].includes(provider))throw Error('Unknown provider: '+provider);
 const doc=await load(args.files[0]);
 if(args.flags.has('text')){
  console.log(doc.text.split('\n').map((l,i)=>(i+1)+'\t'+l).join('\n'));
  for(const w of doc.warnings||[])console.log('Import warning: '+w);
  return;
 }
 const r=review(doc,{microsoft:args.flags.has('microsoft'),general:args.flags.has('general'),provider,profile:args.values.profile,names:splitNames(args.values.names)});
 const findings=r.findings.map(f=>({line:f.line,column:f.column,location:f.location,id:f.id,authority:f.authority,severity:f.severity,before:f.before,change:f.change,why:f.why}));
 const skipped={};for(const s of r.skips)(skipped[s.reason]??=[]).push(s.line);
 const warnings=[...(r.parseWarnings||[]),...(doc.warnings||[])];
 if(args.flags.has('json')){console.log(JSON.stringify({conventions:r.profile,profile:r.organizationProfile?.name,lines:r.lines,skipped,warnings,findings},null,1));return}
 console.log('Conventions: '+(r.profile==='Default'?'default (Microsoft guidance plus house conventions)':'Microsoft only')+(r.organizationProfile?.applied?'. Profile: '+r.organizationProfile.name:'')+'. Lines: '+r.lines+'.');
 for(const [reason,lines] of Object.entries(skipped))console.log('Not scanned: '+reason+', '+lines.length+(lines.length===1?' line':' lines')+' (from line '+lines[0]+').');
 for(const w of warnings)console.log('Warning: '+w);
 console.log('Findings: '+findings.length+'. Each one needs a judgment in context.\n');
 const groups=new Map();
 for(const f of findings){const k=f.id+'\0'+f.change+'\0'+f.why;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(f)}
 for(const g of groups.values()){
  const f=g[0];
  console.log(f.id+' ['+(f.severity||'Suggestion')+', '+f.authority+'] '+clip(f.change,200)+(f.why&&f.why!==f.change?' | '+clip(f.why,240):''));
  for(const x of g)console.log('  line '+x.line+(x.location?' ('+x.location+')':'')+': '+clip(x.before,110));
 }
 if(!findings.length)console.log('No matches found. This does not mean that the draft follows every guideline.');
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
