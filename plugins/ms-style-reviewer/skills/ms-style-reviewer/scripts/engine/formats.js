'use strict';
function markdownInfo(lines,format){
 const parser=typeof marked!=='undefined'?marked:require('./marked');
 const blank=x=>' '.repeat(x.length),masked=lines.slice(),blocks=[],warnings=[],skip=new Map(),setext=new Set();
 let work=lines.slice(),front=lines[0]?.trim();
 if(format==='TXT')return {masked,blocks,warnings,skip,setext};
 if(format!=='DOCX'&&['---','+++'].includes(front)){
  let j=lines.findIndex((x,i)=>i>0&&(x.trim()===front||(front==='---'&&x.trim()==='...')));
  if(j>0)for(let i=0;i<=j;i++){skip.set(i,'Front matter');work[i]=blank(work[i])}
 }
 const stripQuote=x=>x.replace(/^(?: {0,3}>[ \t]?)+/,blank);
 let fence=null,rawTag=null,mdx=false;
 for(let i=0;i<lines.length;i++){
  if(skip.has(i))continue;
  let s=lines[i].replace(/^(?: {0,3}>[ \t]?)+/,'');
  if(fence){skip.set(i,'Fenced code');if(new RegExp('^\\s*'+fence[0]+'{'+fence.length+',}\\s*$').test(s))fence=null;continue}
  if(rawTag){skip.set(i,'Literal HTML');if(rawTag.test(lines[i]))rawTag=null;continue}
  if(mdx){skip.set(i,'MDX import or export');if(!s.trim()||/;\s*$/.test(s)||/}\s+from\s+['"]/.test(s))mdx=false;continue}
  let f=s.match(/^\s*(?:(?:[-+*]|\d+[.)]) +)?(`{3,}|~{3,})/);
  if(f){fence=f[1];skip.set(i,'Fenced code');continue}
  let tag=s.match(/^\s*<(pre|script|style|code|svg|textarea)\b/i);
  if(tag){rawTag=new RegExp('</'+tag[1]+'\\s*>','i');if(rawTag.test(s))rawTag=null;skip.set(i,'Literal HTML');continue}
  if(format!=='DOCX'&&/^(?:import\s+(?:[{'"]|\w+\s+from)|export\s+(?:default |const |let |\{))/.test(s)){
   skip.set(i,'MDX import or export');mdx=/[{[(]\s*$/.test(s);continue
  }
  if(/^\s*(?:::[:]+|\[![\w-]+\]\s*$)/.test(s)){skip.set(i,'Admonition marker');continue}
  if(/^\s*<\/?[A-Z][\w.:]*\b/.test(s)&&!s.includes('>')){rawTag=/>/;skip.set(i,'Component attributes');continue}
  masked[i]=stripQuote(lines[i]);
 }
 if(fence)warnings.push('Unclosed code fence. Check the remaining skipped lines.');
 if(rawTag||mdx)warnings.push('An HTML or MDX block may be incomplete.');
 const doc=work.join('\n'),starts=[0];for(let i=0;i<doc.length;i++)if(doc[i]==='\n')starts.push(i+1);
 let pos=0,line=0;
 try{
  for(const token of parser.lexer(doc,{gfm:true})){
   const at=doc.indexOf(token.raw,pos);if(at<0){warnings.push('One Markdown block could not be mapped.');continue}
   pos=at+token.raw.length;
   while(line+1<starts.length&&starts[line+1]<=at)line++;
   if(token.type==='space')continue;
   let end=line+token.raw.trimEnd().split('\n').length-1;
   blocks.push({line:line+1,end:end+1,type:token.type});
   if(token.type==='heading'&&end===line+1&&/^ {0,3}(?:=+|-+)\s*$/.test(lines[end])){setext.add(line);skip.set(end,'Setext underline')}
   if(token.type==='def'&&!token.raw.startsWith('[^')||token.type==='code')for(let j=line;j<=end;j++)if(!skip.has(j))skip.set(j,token.type==='def'?'Reference definition':'Code block');
  }
 }catch{warnings.push('Markdown tokenization failed. Only fallback checks ran.')}
 let tick='',comment=false,math=false;
 for(let i=0;i<lines.length;i++){
  if(skip.has(i))continue;
  const orig=masked[i];let value='',j=0;
  if(math||orig.trim()==='$$'){if(orig.trim()==='$$')math=!math;skip.set(i,'Display math');continue}
  if(/^\s*\[\^[^\]]+\]:/.test(orig)){masked[i]=orig.replace(/^\s*\[\^[^\]]+\]:/,blank);continue}
  if(!orig.trim())tick='';
  while(j<orig.length){
   if(comment){let k=orig.indexOf('-->',j);if(k<0){value+=blank(orig.slice(j));break}comment=false;value+=blank(orig.slice(j,k+3));j=k+3;continue}
   if(tick){let k=orig.indexOf(tick,j);if(k<0){value+=blank(orig.slice(j));break}value+=blank(orig.slice(j,k+tick.length));j=k+tick.length;tick='';continue}
   if(orig.startsWith('<!--',j)){comment=true;continue}
   if(orig[j]==='`'&&orig[j-1]!=='\\'){
    let t=orig.slice(j).match(/^`+/)[0];if(orig.indexOf(t,j+t.length)>=0||lines[i+1]?.includes(t)){tick=t;value+=blank(t);j+=t.length;continue}
   }
   if(orig.startsWith('](',j)){
    let k=j+2,depth=1;while(k<orig.length&&depth){if(orig[k]==='\\')k++;else if(orig[k]==='(')depth++;else if(orig[k]===')')depth--;k++}
    if(!depth){value+=']'+blank(orig.slice(j+1,k));j=k;continue}
   }
   value+=orig[j++]
  }
  value=value.replace(/\]\[[^\]]*\]/g,x=>']'+blank(x.slice(1))).replace(/<code\b[^>]*>.*?<\/code>|<[^>]+>|\{(?:[^{}]|\{[^{}]*\})*\}|\$\$[^$]*\$\$|\\\|/gi,blank)
  .replace(/^(\s*[-+*] +)\[[ xX]\] /,m=>m.slice(0,-4)+'    ');
  if(!value.trim()&&orig.trim())skip.set(i,'Protected inline content');
  masked[i]=value;
 }
 return {masked,blocks,warnings,skip,setext}
}
function attachLocations(report,doc){
 if(!doc)return report;
 report.document={format:doc.format,locations:doc.locations,warnings:doc.warnings||[],sections:doc.sections||[],tables:doc.tables||[],images:doc.images||[]};
 for(const f of report.findings){
  const loc=doc.locations?.[f.line-1];if(!loc)continue;
  const cell=loc.cells?.find(c=>c.start<=f.column&&f.column<c.end);
  f.location=loc.location+(cell?' · Column '+cell.column:'')
 }
 return report
}
async function importFile(name,bytes,opts={}){
 if(bytes.byteLength>33554432)throw Error('Select a file smaller than 32 MiB.');
 if(/\.docx$/i.test(name))return (typeof wordImport==='function'?wordImport:require('./docx'))(bytes,opts);
 if(!/\.(?:txt|md|markdown|mdx)$/i.test(name))throw Error('Choose a DOCX, TXT, MD, Markdown, or MDX file.');
 // Text must be UTF-8. The browser's own decoding error is replaced with a message that says what to do.
 const view=new Uint8Array(bytes.buffer?bytes.buffer:bytes,bytes.byteOffset||0,bytes.byteLength),notUtf8='This file isn’t UTF-8 text. Save it as UTF-8, and then open it again.';
 if(view.length>1&&(view[0]===0xff&&view[1]===0xfe||view[0]===0xfe&&view[1]===0xff))throw Error('This file is saved as UTF-16 text. Save it as UTF-8, and then open it again.');
 let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(view).replace(/\r\n?/g,'\n')}catch{throw Error(notUtf8)}
 if(text.includes('\u0000'))throw Error(notUtf8);
 return {text,format:/\.txt$/i.test(name)?'TXT':'Markdown',warnings:[]}
}
if(typeof module!=='undefined')module.exports={markdownInfo,attachLocations,importFile};
