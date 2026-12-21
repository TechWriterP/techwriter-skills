#!/usr/bin/env node
'use strict';
const fs=require('node:fs');
const {parseArgs,load,review,rule,splitNames,profileNames}=require('./common');
const HELP=`Check a rewrite against the original draft. Runs offline and never changes either file.

  node verify.js ORIGINAL REWRITE [options]

  --report=FILE        Also check that the issues table cites real rules and quotes the original.
  --microsoft, --general, --profile=FILE, --names="A;B", --provider=NAME    Use the same options as the scan.

Exit code 0: nothing is missing. Exit code 1: fix or explain every item under MUST FIX.`;
const WORDS=['zero','one','two','three','four','five','six','seven','eight','nine'];
const count=list=>{const m=new Map();for(const x of list)m.set(x,(m.get(x)||0)+1);return m};
const missing=(a,b)=>{const have=count(b),out=[];for(const [x,n] of count(a)){const d=n-(have.get(x)||0);if(d>0)out.push(x+(n>1&&d<n?' (used '+n+' times, now '+(n-d)+')':''))}return out};
const absent=(a,b)=>[...new Set(a)].filter(x=>!b.includes(x));

// Splits a Markdown draft into the facts that a rewrite must keep.
function facts(text){
 const blocks=[],lines=text.split('\n'),prose=[];let front='',i=0;
 if(/^(---|\+\+\+)\s*$/.test(lines[0]||'')){const j=lines.findIndex((l,k)=>k>0&&l.trim()===lines[0].trim());if(j>0){front=lines.slice(0,j+1).join('\n').trimEnd();i=j+1}}
 for(;i<lines.length;i++){
  const f=lines[i].match(/^\s*(?:(?:[-*+]|\d+[.)])\s+|>\s*)*(`{3,}|~{3,})/);
  if(!f){prose.push(lines[i]);continue}
  const body=[];i++;
  while(i<lines.length&&!new RegExp('^\\s*(?:>\\s*)?'+f[1][0]+'{'+f[1].length+',}\\s*$').test(lines[i]))body.push(lines[i++]);
  const pad=Math.min(...body.filter(l=>l.trim()).map(l=>l.match(/^\s*/)[0].length),Infinity);
  blocks.push(body.map(l=>l.slice(Number.isFinite(pad)?pad:0).trimEnd()).join('\n'));
 }
 let p=prose.join('\n');
 const code=[];p=p.replace(/(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/g,(m,t,c)=>{code.push(c.trim());return ' '});
 const comments=[];p=p.replace(/<!--[\s\S]*?-->/g,m=>{comments.push(m.trim());return ' '});
 const targets=[];
 p=p.replace(/(!?\[[^\]]*\])\(\s*<?([^)\s>]+)>?(?:\s+["'][^)]*["'])?\s*\)/g,(m,label,t)=>{targets.push(t);return label});
 p=p.replace(/^\s{0,3}\[([^\]]+)\]:\s*(\S+).*$/gm,(m,l,t)=>{targets.push(t);return ' '});
 p=p.replace(/<?\bhttps?:\/\/[^\s<>)\]]+/g,m=>{targets.push(m.replace(/^</,'').replace(/[.,;:!?*_]+$/,''));return ' '});
 const emails=[];p=p.replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g,m=>{emails.push(m);return ' '});
 const placeholders=(p.match(/\{\{[^}]+\}\}|\{\w+\}|<[a-z][\w]*(?:[-_ ][\w]+)+>/gi)||[]);
 const labels=[...p.matchAll(/\*\*([^*\n]+)\*\*/g)].map(m=>m[1].replace(/[.:,;]+$/,'').trim()).filter(Boolean);
 // List numbers are layout. A digit and its word form count as the same number.
 const plain=p.replace(/^(\s*(?:>\s*)*)\d+[.)]\s/gm,'$1');
 const numbers=(plain.match(/\d+(?:[.,:]\d+)*/g)||[]).map(x=>x.replace(/,(?=\d{3}\b)/g,'').replace(/^0+(?=\d)/,''));
 const words=(plain.toLowerCase().match(new RegExp('\\b(?:'+WORDS.join('|')+')\\b','g'))||[]).map(w=>String(WORDS.indexOf(w)));
 return {front,blocks,code,comments,targets,emails,placeholders,labels,numbers,words,text};
}
function compare(original,rewrite,names){
 const a=facts(original),b=facts(rewrite),must=[],check=[];
 const need=(label,list)=>list.forEach(x=>must.push(label+': '+x.replace(/\n/g,' ⏎ ').slice(0,160)));
 const ask=(label,list)=>list.forEach(x=>check.push(label+': '+x.replace(/\n/g,' ⏎ ').slice(0,160)));
 if(a.front&&a.front!==b.front)must.push('Front matter is missing or changed');
 need('Code block is missing or changed',missing(a.blocks,b.blocks));
 // Code moved between inline and block form, or repeated less often, is not lost.
 need('Inline code is missing',absent(a.code,rewrite));
 need('Link or image target is missing',absent(a.targets,rewrite));
 need('Email address is missing',absent(a.emails,rewrite));
 need('Placeholder is missing',absent(a.placeholders,rewrite));
 need('Protected name is missing',names.filter(n=>original.includes(n)&&!rewrite.includes(n)));
 need('Comment is missing',absent(a.comments,rewrite));
 ask('Bold label is gone or reworded',absent(a.labels,rewrite));
 const pool=[...b.numbers,...b.words],before=[...a.numbers,...a.words];
 ask('Number is gone or reformatted',[...new Set(a.numbers)].filter(x=>!pool.includes(x)));
 ask('Number is new',[...new Set(b.numbers)].filter(x=>!before.includes(x)));
 ask('Link target is new',absent(b.targets,original));
 ask('Inline code is new',absent(b.code,original));
 return {must,check};
}
const plainText=s=>s.replace(/<br\s*\/?>/gi,' ').replace(/\\\|/g,'|').replace(/[*_`“”"‘’']/g,'').replace(/…|\.\.\./g,' … ').replace(/\s+/g,' ').trim().toLowerCase();
function checkReport(report,original){
 const must=[],source=plainText(original);let rows=0;
 const ids=[...new Set(report.match(/\b(?:MSWSG-(?:RULE|WORD)-\d+|ORG-\d+|MS-\d+)\b/g)||[])];
 for(const id of ids)if(!rule(id))must.push('Cited rule does not exist: '+id);
 for(const line of report.split('\n')){
  if(!/^\s*\|\s*\d+\s*\|/.test(line))continue;
  rows++;
  const cells=line.trim().replace(/^\||\|$/g,'').split(/(?<!\\)\|/).map(c=>c.trim());
  if(!/\b(?:MSWSG-(?:RULE|WORD)-\d+|ORG-\d+|MS-\d+)\b/.test(cells[2]||'')&&!/General guidance/i.test(cells[2]||''))must.push('Row '+cells[0]+' has no rule ID and is not marked as general guidance');
  // A row can quote several examples, separated by <br>, and can shorten a quotation with an ellipsis.
  for(const q of (cells[1]||'').split(/<br\s*\/?>/i))for(const part of plainText(q).split(' … ')){
   const t=part.replace(/^…|…$/g,'').trim();
   if(t&&!source.includes(t))must.push('Row '+cells[0]+' quotes text that is not in the original: '+t.slice(0,100));
  }
 }
 if(!rows)must.push('The report has no issues table');
 return must;
}
async function main(){
 const args=parseArgs(process.argv.slice(2),['microsoft','general','help'],['report','profile','names','provider']);
 if(args.flags.has('help')||args.files.length!==2){console.log(HELP);process.exitCode=args.flags.has('help')?0:2;return}
 const [a,b]=await Promise.all(args.files.map(load)),extra=splitNames(args.values.names);
 const {must,check}=compare(a.text,b.text,[...extra,...profileNames(args.values.profile)]);
 if(args.values.report)must.push(...checkReport(fs.readFileSync(args.values.report,'utf8'),a.text));
 const options={microsoft:args.flags.has('microsoft'),general:args.flags.has('general'),profile:args.values.profile,provider:args.values.provider,names:extra};
 const before=review(a,options).findings,after=review(b,options).findings;
 console.log(must.length?'MUST FIX ('+must.length+')':'MUST FIX: none');must.forEach(x=>console.log('  '+x));
 console.log(check.length?'CONFIRM ('+check.length+'): keep each change only if the meaning is the same':'CONFIRM: none');check.forEach(x=>console.log('  '+x));
 console.log('SCAN: '+before.length+' findings before, '+after.length+' after'+(after.length?'. Fix these, or keep them for a reason:':'.'));
 after.forEach(f=>console.log('  line '+f.line+' '+f.id+': '+f.before.trim().slice(0,90)+' -> '+f.change.slice(0,110)));
 process.exitCode=must.length?1:0;
}
module.exports={facts,compare,checkReport};
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=2});
