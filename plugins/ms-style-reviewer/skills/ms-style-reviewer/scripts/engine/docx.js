'use strict';
async function wordImport(bytes,options={}){
 const SAX=typeof sax!=='undefined'?sax:require('./sax');
 const buf=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes),dv=new DataView(buf.buffer,buf.byteOffset,buf.byteLength);
 const u16=p=>dv.getUint16(p,true),u32=p=>dv.getUint32(p,true);
 const files=new Map(),warnings=new Set(),warn=s=>warnings.add(s),DAMAGED='This Word file is damaged or incomplete. Open it in Word, save a new copy, and try again.';
 if(buf.length>33554432)throw Error('The Word file exceeds the 32 MiB input limit.');
 let end=buf.length-22;
 while(end>=0&&end>buf.length-65558&&u32(end)!==0x06054b50)end--;
 if(end<0||u32(end)!==0x06054b50)throw Error('Open an unencrypted .docx file saved in Word.');
 const count=u16(end+10);let pos=u32(end+16),budget=24*1024*1024;
 if(count>4096||u16(end+4)||u16(end+6))throw Error('Unsupported archive layout.');
 const decoder=new TextDecoder('utf-8',{fatal:true});
 for(let i=0;i<count;i++){
  if(u32(pos)!==0x02014b50)throw Error('Invalid Word archive directory.');
  const n=u16(pos+28),name=decoder.decode(buf.subarray(pos+46,pos+46+n));
  if(files.has(name))throw Error('Duplicate Word archive entry.');
  files.set(name,{method:u16(pos+10),flags:u16(pos+8),size:u32(pos+24),packed:u32(pos+20),off:u32(pos+42),crc:u32(pos+16)});
  pos+=46+n+u16(pos+30)+u16(pos+32)
 }
 if(!files.has('word/document.xml')||!files.has('[Content_Types].xml')||files.has('word/vbaProject.bin'))throw Error('Use a standard, macro-free .docx document.');
 const ct=Array.from({length:256},(_,x)=>{for(let j=0;j<8;j++)x=(x>>>1)^((x&1)?0xedb88320:0);return x});
 async function xml(name){
  if(!files.has(name))return null;
  const {method,flags,size,packed,off,crc}=files.get(name);
  if(flags&1||![0,8].includes(method)||u32(off)!==0x04034b50||size>budget)throw Error('Unsupported compression, encryption, or oversized Word XML.');
  budget-=size;
  const start=off+30+u16(off+26)+u16(off+28);
  if(start+packed>buf.length)throw Error('Truncated Word part.');
  let data=buf.subarray(start,start+packed);
  if(method===8){
   if(typeof DecompressionStream==='undefined')throw Error('Use a browser with raw DEFLATE support.');
   const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
   data=new Uint8Array(size);let k=0;
   while(true){const {value,done}=await stream.read();if(done)break;if(k+value.length>size){await stream.cancel();throw Error('Word part exceeds its declared size.')}data.set(value,k);k+=value.length}
   if(k!==size)throw Error('Incomplete Word part.')
  }
  let c=-1;for(const b of data)c=(c>>>8)^ct[(c^b)&255];
  if(data.length!==size||((c^-1)>>>0)!==crc)throw Error('Damaged Word XML.');
  const str=decoder.decode(data);if(/<!DOCTYPE|<!ENTITY/i.test(str))throw Error('Unsupported XML declarations.');
  const root={children:[]},stack=[root],parser=SAX.parser(true,{strictEntities:true});let nodes=0;
  parser.onopentag=e=>{
   if(++nodes>350000||stack.length>128)throw Error('Word part exceeds the parser limit.');
   let at=Object.create(null);for(const [k,v] of Object.entries(e.attributes))at[k.split(':').pop()]=v;
   const node={tag:e.name.split(':').pop(),a:at,children:[]};stack.at(-1).children.push(node);stack.push(node)
  };
  parser.ontext=x=>{const el=stack.at(-1);if(el.tag==='t')el.text=(el.text||'')+x};
  parser.onclosetag=()=>stack.pop();
  // sax reports malformed XML (for example a part cut off mid-element) through onerror; without this handler the
  // well-formed prefix would be imported silently and the rest of the document lost.
  parser.onerror=()=>{throw Error(DAMAGED)};
  parser.write(str).close();if(stack.length!==1||root.children.length!==1)throw Error(DAMAGED);return root.children[0]
 }
 const all=(x,k)=>x?.children.filter(v=>v.tag===k)||[],one=(x,k)=>all(x,k)[0],val=(x,k)=>one(x,k)?.a.val;
 const enabled=x=>x&&!['0','false','off'].includes(x.a.val);
 const styles=new Map(all(await xml('word/styles.xml'),'style').map(s=>[s.a.styleId,s]));
 const nums=await xml('word/numbering.xml'),abstract=new Map(all(nums,'abstractNum').map(n=>[n.a.abstractNumId,n])),numbering=new Map(all(nums,'num').map(n=>[n.a.numId,n]));
 const text=[],locations=[],tables=[],sections=[],images=[],counts=new Map();let section='',tableNo=0,paragraph=0,field=0;
 // What came through and what was left out, for the import summary. Paragraphs with no text aren't counted.
 const tally={paragraphs:0,tableParagraphs:0,headings:0,tables:0,images:0,insertions:0,deletions:0,moves:0,comments:0,notes:0,equations:0,embedded:0,textBoxes:0,nestedTables:0,hiddenText:0,headers:false,footers:false};
 const REVISIONS={ins:'insertions',del:'deletions',moveTo:'moves'};
 // Word stores one tracked change as several neighboring elements when its formatting varies, so neighbors count once.
 function countRevisions(children){children.forEach((c,i)=>{const k=REVISIONS[c.tag];if(k&&children[i-1]?.tag!==c.tag)tally[k]++})}
 const contains=(x,test)=>test(x)||x.children.some(c=>contains(c,test)),hasText=x=>contains(x,c=>!!c.text?.trim());
 // Reads a part only to describe it. A part that can't be read must not stop an import that doesn't use it.
 async function peek(name){try{return await xml(name)}catch{return null}}
 function push(s,where,extra={}){text.push(s);locations.push({location:where,section,...extra})}
 function inline(n,bold=false,code=false){
  if(['del','moveFrom'].includes(n.tag)){warn('Deleted or moved-from text excluded. Insertions and move destinations use the final view.');return ''}
  if(n.tag==='ins'||n.tag==='moveTo')warn('Tracked revisions use the final view. Changes were not accepted in Word.');
  if(n.tag==='fldChar'){if(n.a.fldCharType==='begin')field++;if(n.a.fldCharType==='end')field=Math.max(0,field-1);return ''}
  if(['instrText','fldSimple'].includes(n.tag)){warn('Field instructions and generated field content are excluded.');return ''}
  if(n.tag==='r'){
   let rp=one(n,'rPr');if(enabled(one(rp,'vanish'))){if(hasText(n)){tally.hiddenText++;warn('Hidden text is excluded.')}return ''}
   bold=enabled(one(rp,'b'));code=/code|verbatim/i.test(val(rp,'rStyle')||'')
  }
  if(n.tag==='AlternateContent')return inline(one(n,'Choice')||one(n,'Fallback')||{children:[]},bold,code);
  if(['drawing','pict','object'].includes(n.tag)){
   const find=x=>x.tag==='docPr'?x:x.children.map(find).find(Boolean);
   if(contains(n,x=>x.tag==='txbxContent'&&hasText(x)))tally.textBoxes++;
   const a=find(n)?.a,alt=a?.descr||a?.title||'';
   warn('Images use available descriptions only. Text boxes, embedded objects and visual content are not inspected.');
   images.push({part:section,paragraph,description:alt});return '!['+alt.replace(/[\]\r\n]/g,' ')+'](image-'+images.length+')'
  }
  if(['footnoteReference','endnoteReference'].includes(n.tag)){tally.notes++;return ''}
  if(['oMath','altChunk'].includes(n.tag)){tally[n.tag==='oMath'?'equations':'embedded']++;warn('Equations or embedded document parts were skipped.');return ''}
  if(n.tag==='t'&&!field){
   const v=(n.text||'').replace(/[\r\n]+/g,' ');if(!v.trim())return v;
   return code?'`'+v.replaceAll('`',' ')+'`':bold?v.replace(/^(\s*)(.*?)(\s*)$/,'$1**$2**$3'):v
  }
  if(['tab','br','cr'].includes(n.tag))return ' ';
  if(n.tag==='noBreakHyphen')return '-';
  if(['pPr','rPr','tblPr','tcPr','trPr'].includes(n.tag))return '';
  countRevisions(n.children);return n.children.map(c=>inline(c,bold,code)).join('')
 }
 function paragraphInfo(n){
  let pp=one(n,'pPr'),sid=val(pp,'pStyle'),chain=[pp],style=styles.get(sid),name=val(style,'name')||sid||'';
  for(let i=0;style&&i<12;i++){chain.push(one(style,'pPr'));style=styles.get(val(style,'basedOn'))}
  let content=inline(n).replace(/\*\*\*\*/g,'').trimEnd();
  const prop=k=>chain.map(x=>val(x,k)).find(x=>x!==undefined),number=k=>chain.map(x=>val(one(x,'numPr'),k)).find(x=>x!==undefined);
  const outline=prop('outlineLvl');let depth=Number(name.match(/^heading\s*(\d)/i)?.[1])||(outline!==undefined&&+outline<9?+outline+1:0);
  const id=number('numId'),level=Number(number('ilvl')||0);let lead='';
  if(/code|preformatted|verbatim/i.test(name)){lead='    ';warn('Code-style paragraphs excluded from prose checks.')}
  else if(depth||/^title$/i.test(name))lead='#'.repeat(Math.min(6,depth||1))+' ';
  else if((id&&id!=='0')||/^List (Number|Bullet)/i.test(name)){
   const num=numbering.get(id),lvl=all(abstract.get(val(num,'abstractNumId')),'lvl').find(l=>+l.a.ilvl===level);
   const bullet=val(lvl,'numFmt')==='bullet'||/bullet/i.test(name);
   const key=section+'/'+(id||name)+'/'+level;counts.set(key,(counts.get(key)||0)+1);
   lead='   '.repeat(Math.min(level,9))+(bullet?'- ':counts.get(key)+'. ');
   warn('List markers are reconstructed. Custom counters and restart values can differ from Word.')
  }
  if(content.trim()){tally.paragraphs++;if(lead.startsWith('#'))tally.headings++}
  return {content,lead,style:name}
 }
 function walk(node){
  countRevisions(node.children);
  for(const n of node.children){
   if(n.tag==='p'){
    paragraph++;const info=paragraphInfo(n);
    push(info.lead+info.content,section+' · Paragraph '+paragraph,{style:info.style})
   }else if(n.tag==='tbl'){
    const no=++tableNo,rows=all(n,'tr');let first=text.length+1;
    if(rows.length===0){warn('An empty or wrapped table was skipped.');continue}
    for(let i=0;i<rows.length;i++){
     const cells=all(rows[i],'tc'),ranges=[];let row='| ';
     for(let k=0;k<cells.length;k++){
      const cell=cells[k],prop=one(cell,'tcPr');
      if(one(prop,'gridSpan')||one(prop,'vMerge')||one(cell,'tbl'))warn('Merged cells use physical column order. Nested tables are excluded.');
      tally.nestedTables+=all(cell,'tbl').length;
      if(one(cell,'sdt'))warn('Wrapped cell content may be omitted.');
      let value=all(cell,'p').map(p=>{paragraph++;const {content}=paragraphInfo(p);if(content.trim())tally.tableParagraphs++;return content}).join(' ').replace(/\|/g,'\\|');
      ranges.push({start:row.length+1,end:row.length+value.length+1,column:k+1});row+=value+' | '
     }
     push(row.trimEnd(),section+' · Table '+no+' · Row '+(i+1),{cells:ranges});
     if(i===0)push('|'+cells.map(()=> '---').join('|')+'|',section+' · Table '+no+' · Generated separator',{generated:true})
    }
    tables.push({line:first,table:no,rows:rows.length,repeatingHeader:!!enabled(one(one(rows[0],'trPr'),'tblHeader'))});
    warn('The first row is treated as a header. Review actual layout in Word.');
    push('',section+' · End of table',{generated:true})
   }else if(['sdt','sdtContent','customXml','ins','moveTo'].includes(n.tag))walk(n);
   else if(n.tag==='altChunk')tally.embedded++,warn('Embedded document parts were skipped.')
  }
 }
 const doc=await xml('word/document.xml'),body=one(doc,'body');if(!body)throw Error('Word document body is unavailable.');
 function part(label,n){section=label;paragraph=0;field=0;sections.push(label);if(text.length)push('',label,{generated:true});walk(n)}
 part('Body',body);
 for(const file of [...files.keys()].sort()){
  const m=file.match(/^word\/(header\d+|footer\d+|footnotes|endnotes)\.xml$/);if(!m)continue;
  if(!options.extras){
   warn('Headers, footers and notes are excluded unless selected before import.');
   const kind=m[1].match(/^(header|footer)\d/)?.[1];if(kind&&!tally[kind+'s']){const x=await peek(file);tally[kind+'s']=!!x&&hasText(x)}
   continue
  }
  const x=await xml(file);
  if(m[1].endsWith('notes')){for(const note of x.children)if(+note.a.id>0)part(m[1]+' '+note.a.id,note)}
  else part(m[1],x)
 }
 if(files.has('word/comments.xml')){warn('Existing Word comments are excluded.');tally.comments=all(await peek('word/comments.xml'),'comment').length}
 if(!text.join('').trim())throw Error('No supported Word content found.');
 tally.tables=tables.length;tally.images=images.length;if(options.extras)tally.notes=0;
 return {text:text.join('\n'),format:'DOCX',summary:tally,locations,tables,images,sections,warnings:[...warnings]}
}
if(typeof module!=='undefined')module.exports=wordImport;
