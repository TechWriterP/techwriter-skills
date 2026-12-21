"use strict";
// MSWSG-WORD-0004: “please” in a routine request. Any of these counts as a request:
// a clause that starts with “please” and an action, “you please” and an action, a common action verb anywhere, or a closing “, please.”
// Inconvenient requests (waiting, trying again) and objects of the verb “to please” are left out.
const PLEASE_REQUEST=(()=>{
 const inconvenient='wait|hold|stand by|bear with|be patient|allow|try (?:\\S+ ){0,4}again|retry|excuse|forgive|pardon|accept (?:our|my)',
  object='and|or|but|the|a|an|them|him|her|us|me|everyone|everybody|anyone|someone|no one|nobody|your|our|their|its|his|my|all|both|any|some|most|many|customers?|users?|people|readers?|of|in|on|at|for|with|as',
  common='open|click|choose|select|enter|save|install|restart',
  more='send|type|confirm|contact|review|read|see|refer|visit|check|make sure|ensure|note|complete|provide|submit|follow|use|go|sign|verify|download|upload|update|add|remove|delete|run|close|create|specify|email|call|ask|report|include|reply|fill',
  start='(?<=(?:^|[.!?:;,(|–—>#\\]]|^\\s*[-*+])\\s*)',
  next='(?=\\s+(?!(?:'+inconvenient+'|'+object+')(?![\\p{L}\\p{N}_]))\\p{L})';
 return 'please(?= (?:'+common+')\\b)|'+start+'please'+next+'|(?<=\\b(?:can|could|would|will) you )please'+next+'|(?<![“"‘\'(]|\\bto )please(?=\\s+(?:'+more+')\\b)|(?<=, )(?<!\\b(?:yes|no|thanks), )please(?=\\s*(?:[.!?]|$))';
})();
const PLEASE_JUSTIFIED=/sorry|apolog|unfortunately|inconvenien|failed|error|unable|couldn.t|went wrong|timed out|unavailable|not responding|connection (?:was|is) lost/i;
// Touch-only instructions use “select”; mouse, mixed, and unstated input use “click” (ORG-001 and ORG-003).
// Returns true (touch only), false (mouse, mixed, or not stated), or null when an earlier sentence on the line makes the device unclear.
const TOUCH=/\btouch[- ]?screens?\b|\btouch devices?\b|\b(?:on|from) (?:a|an|the|your|any) (?:\w+ )?(?:tablet|phone|smartphone|mobile device|iPhone|iPad|Android device)\b|\b(?:mobile|tablet|iOS|iPadOS|Android) apps?\b/i;
const TOUCH_HEADING=/\btouch[- ]?screens?\b|\btouch devices?\b|\b(?:tablet|phone|smartphone|mobile|iPhone|iPad|iOS|Android)\b/i;
const POINTER=/\b(?:mouse|mice|right-click|double-click|touchpad|trackpad|desktop|laptop|computer|PC|Mac)\b/i;
function touchScopes(lines,setext){
 const heads=[];let lead=false;
 return lines.map((line,i)=>{
  const h=line.match(/^ {0,3}(#{1,6})\s+(.+)/);
  if(h||setext.has(i)){const text=h?h[2]:line,level=h?h[1].length:/^\s*=/.test(lines[i+1]||'')?1:2;heads.length=level;heads[level]=POINTER.test(text)?false:TOUCH_HEADING.test(text)||undefined;lead=undefined;return false}
  const item=/^\s*(?:[-*+]|\d+[.)])\s/.test(line)||/^\s+\S/.test(line);
  if(line.trim()&&!item)lead=/:\s*$/.test(line)?POINTER.test(line)?false:TOUCH.test(line)||undefined:undefined;
  return lead??heads.findLast(x=>x!==undefined)??false;
 });
}
function touchAt(line,pos,scope){
 const starts=[0];for(const m of line.matchAll(/[.!?]\s+(?=[A-Z*])/g))starts.push(m.index+m[0].length);
 const n=starts.findLastIndex(x=>x<=pos),part=k=>line.slice(starts[k],starts[k+1]),s=part(n);
 // “Click Save, or on a touch screen, select Save” names a device in each clause.
 let at=starts[n];for(const c of s.split(/(?<=[,;]\s+(?:or|and|but)\s+)/)){if(pos>=at&&pos<at+c.length&&POINTER.test(c)!==TOUCH.test(c))return TOUCH.test(c);at+=c.length}
 if(POINTER.test(s))return false;
 if(TOUCH.test(s))return true;
 if(scope)return true;
 for(let k=n-1;k>=0;k--){if(POINTER.test(part(k)))return false;if(TOUCH.test(part(k)))return null}
 return false;
}
function review(input,db,{team=true,provider="All",history=false,protectedTerms=[],audience="technical",layout={},documentInfo=null}={}){
 const rid=n=>'MSWSG-RULE-'+String(n).padStart(4,'0'),wid=n=>'MSWSG-WORD-'+String(n).padStart(4,'0'),org=n=>'ORG-'+String(n).padStart(3,'0');
 const lines=input.split(/\r?\n/),findings=[],active=new Set(),skips=[],patterns=[];
 const quote=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 function term(n,bad,good,flags='gi'){
  active.add(wid(n));patterns.push([wid(n),new RegExp('(?<![\\p{L}\\p{N}_-])(?:'+bad+')(?![\\p{L}\\p{N}_-])',flags+'u'),good])
 }
 for(let n of [...Array.from({length:29},(_,i)=>42+i),...Array.from({length:34},(_,i)=>130+i),78,79,80,81,82,87,98,103,114,116,117,118,119,120,121,122,124,126,128]){
  const x=db.rules[wid(n)].tests;
  let bad=quote(x.flag);
  if(n===160)bad+='(?!\\s+(?:monitoring|data|reports?|dashboards?|mode|systems?|applications?|processing)\\b)';
  if(n===133||n===135)bad+='(?=\\s+(?:access|mode|memory|file|permission|volume|disk|attribute|property|storage)\\b|[.,;]|$)';
  term(n,bad,x.accept,[122,124,126,128].includes(n)?'g':'gi')
 }
 for(let [n,a,c] of [[8,'e-mail','email'],[9,'and/or','or'],[15,'filename','file name'],[18,'log (?:in|on)(?= to )','sign in'],[19,'okay','OK'],[21,'(?:log (?:out|off)|signoff(?= from))','sign out'],[23,'administrate','administer'],[24,'afterwards','afterward'],[26,'catalogue','catalog'],[28,'imbed','embed'],[34,'numerical(?! keypad)','numeric'],[35,'(?:numerical keypad|numeric keyboard)','numeric keypad'],[37,'power cable','power cord'],[39,'towards','toward'],[40,'upwards','upward'],[41,'useable','usable'],[90,'i\\.e\\.','that is'],[100,'uncheck','clear'],[102,'upsize','scale up'],[104,'Domain Name Server \\(DNS\\)','Domain Name System (DNS)'],[111,'cloud native(?= (?:app|service|platform|workload|architecture))','cloud-native']])term(n,a,c)
 for(const [n,a,b] of [
 [3,'highlight(?= (?:the )?text to (?:copy|move|delete))','select'],
 [4,PLEASE_REQUEST,'Omit “please” for a routine request.'],
 [5,'signin(?= to )','sign in'],[10,'backup(?= (?:the|your|this|all) )','back up'],
 [11,'(?<=a )back up(?! to )','backup'],[17,'deinstall','uninstall'],[20,'right click(?= (?:the|a|an|this) )','right-click'],
 [25,'alphabetic(?= order)','alphabetical'],[27,'center around','center on'],[29,'inside of(?= the (?:file|folder|directory|window))','inside'],
 [30,'mathematic(?= (?:expression|formula|operation))','mathematical'],[31,'multithread(?= (?:app|process|program))','multithreaded'],
 [36,'outside of(?= the (?:box|window|frame|panel))','outside'],[38,'protect mode','protected mode'],
 [74,'backtab','Shift+Tab'],[75,'blank(?= the cell)','clear'],[86,'finalize(?= (?:setup|installation|configuration)\\b)','complete'],
 [89,'iconize(?= the window)','minimize'],[106,'quit(?= the (?:app|program|window)\\b)','close'],
 [107,'quit the session','sign out'],[108,'quit(?= the (?:network )?connection)','end'],
 [110,'cloud bursting(?= (?:configuration|model|strategy))','cloud-bursting'],[112,'cloud-born','cloud-native']
 ])term(n,a,b)
 for(let n of [123,125,127,129])term(n,quote(db.rules[wid(n)].tests.flag),db.rules[wid(n)].tests.accept)
 const writing=[
 [59,/\bthe user should (?=(?:open|click|select|choose|enter|save)\b)/gi,'Start with the action if this is an instruction.'],
 [65,/\b(VM|API|URL|CPU|ID|IP|GPU|SDK)['’]s(?=[.,;:]|$)/g,'Use a simple plural if this is not possessive.'],
 [64,/\bit['’]s (?=(?:value|status|name|location|size|version)\b)/gi,'Use “its” for possession.'],
 [57,/\bVirtual Machine \(VM\)/g,'virtual machine (VM)'],
 [25,/\bbucketize\b/gi,'group'],[55,/\b(?:NOW|IMMEDIATELY|ALWAYS|NEVER)\b/g,'Use sentence case unless this is an exact name.'],
 [56,/\bAutoScale(?= the )/g,'Describe the scaling action in ordinary words.'],
 [24,/\betc\.(?=\s*$)/gi,'Name the remaining items or explain the scope.'],
 [66,/^(?:After setup|Before installation|After installation|By default|If necessary)(?= (?:[a-z]+)\b)/g,'Add a comma after the introductory phrase.'],
 [69,/;(?=\s+(?:then|however|otherwise)\b)/gi,'Consider starting a new sentence.']
 ];
 const types=[...writing.map(x=>x[0]),20,8,16,17,23,27,28,29,40,43,52];if(!team)types.push(7);types.forEach(n=>active.add(rid(n)))
 if(team)[1,2,5,6].forEach(n=>active.add(org(n)))
 const clouds=[];
 if(team)for(const x of db.cloud){
  if(provider!='All'&&x.provider!=provider)continue;
  for(const value of [...x.review,...(history?[]:x.former)]){
   active.add(x.rule);clouds.push([x,new RegExp('(?<![\\w-])'+quote(value)+'(?![\\w-])','g'),x.former.includes(value)])
  }
 }
 function add(i,id,pos,len,change,why,confidence='Review',url){
  const r=db.rules[id],before=lines[i].slice(pos,pos+len);
  if(findings.some(x=>x.line===i+1&&x.column===pos+1&&x.id===id))return;
  findings.push({line:i+1,column:pos+1,id,authority:id.startsWith('ORG')?'House convention':'Microsoft',origin:'Pattern',severity:r.severity||'Suggestion',confidence,before,change,why:why||r.guidance,context:lines[i],reference:url||r.reference})
 }
 const blank=s=>' '.repeat(s.length);
 let fence='',yaml=lines[0]?.trim()==='---'&&lines.slice(1).some(l=>/^(---|\.\.\.)\s*$/.test(l)),comment=false,tableEnd=-1;
 const literals=[...new Set(protectedTerms.map(x=>x.trim()).filter(Boolean))].sort((a,b)=>b.length-a.length)
 const protectedRE=literals.length?new RegExp('(?<![\\p{L}\\p{N}_])(?:'+literals.map(quote).join('|')+')(?![\\p{L}\\p{N}_])','gu'):null
 let inList=false;
 const fmt=typeof markdownInfo==='function'?{markdownInfo,attachLocations}:require('./formats');
 const parsed=fmt.markdownInfo(lines,documentInfo?.format||'Markdown');
 if(documentInfo?.format!=='TXT')yaml=false;
 const safe=parsed.masked.map((line,i)=>{
  function skip(label){skips.push({line:i+1,reason:label});return blank(line)}
  if(parsed.skip.has(i))return skip(parsed.skip.get(i));
  if(yaml){if(i&&/^(---|\.\.\.)\s*$/.test(line))yaml=false;return skip('Front matter')}
  if(fence){if(new RegExp('^ {0,3}'+fence[0]+'{'+fence.length+',}\\s*$').test(line))fence='';return skip('Code block')}
  const f=line.match(/^\s*(?:>\s*)?(`{3,}|~{3,})/);if(f){fence=f[1];return skip('Code block')}
  if(comment||line.includes('<!--')){comment=!line.includes('-->');return skip('HTML comment')}
  if(/^ {0,3}(?:[-+*]|\d+[.)]) +/.test(line))inList=true;
  else if(/^\S/.test(line))inList=false;
  if(!/^\s*\[\^/.test(lines[i])&&!(inList&&/^ +(?:[-+*]|\d+[.)]) +/.test(line))&&/^(?: {4}|\t|\s*\[.+?\]:\s)/.test(lines[i]))return skip('Indented, reference or HTML line')
  return (protectedRE?line.replace(protectedRE,blank):line).replace(/(`+).*?\1|!\[[^\]]*\]\([^)]*\)|\]\((?:[^()]|\([^)]*\))*\)|https?:\/\/\S+|<[^>]+>|\{\{.*?\}\}|\*\*[^*]+\*\*|__[^_]+__|[\w.+-]+@[\w.-]+|(?:^|\s)(?:[A-Za-z]:\\|\/)[^\s]+|\b\w+_\w+\b/g,blank)
 });
 const skipped=new Set(skips.map(x=>x.line)),touchScope=touchScopes(lines,parsed.setext);
 const divider=s=>s&&s.includes('|')&&/^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/.test(s);
 function intro(i,table){
  let j=i-1;while(j>=0&&!lines[j].trim())j--;
  const before=j<0?'':safe[j].trim(),heading=parsed.setext.has(j-1)||/^#{1,6} /.test(before);
  if(heading||j>=0&&!before)return;
  if(!before||/^(?:---|\|)/.test(before)){
   if(!table||team)add(i,table?org(5):rid(27),0,lines[i].length,'Check whether the purpose is clear.','Add a useful heading or introduction if the context is missing.');return
  }
  if(table&&/[:;]$/.test(before))add(j,rid(29),safe[j].lastIndexOf(before.at(-1)),1,'.','End the introductory sentence with a period.','High')
  if(!table&&/\b(?:following(?: [a-z]+){0,6}|as follows|these (?:steps|items|options))[,]$/i.test(before))add(j,rid(28),safe[j].lastIndexOf(','),1,':','Use a colon for this direct lead-in.')
  if(team&&/^(?:the (?:following )?(?:table|list) (?:shows|lists|describes|contains)|(?:here|these) are the following|(?:options|items|details)[:.])/i.test(before)&&!/(?:\bto \w+|\bso (?:you|that)|\bwhen\b|\bwhich\b)/i.test(before)){
   let k=j-1;while(k>=0&&!lines[k].trim())k--;let header=(safe[k]||'').replace(/^#+ +/,'').trim().toLowerCase();let generic=(!!header&&before.toLowerCase().includes(header))||/^(?:items|details|options)[:.]|(?:the following (?:items|options)|the items)[:.]$/i.test(before)
   add(j,org(generic?6:5),0,lines[j].length,generic?'Name the information or omit a redundant lead-in.':'Explain how readers can use this information.','Check the heading and context first. Keep the introduction if it already explains the purpose.')
  }
 }
 for(let i=0;i<lines.length;i++){
  const s=safe[i],raw=lines[i];if(!raw.trim())continue;
  if(!skipped.has(i+1))for(const m of raw.matchAll(/!\[\s*\]\([^)]+\)/g)){
   
   if(raw.slice(0,m.index).split('`').length%2)add(i,rid(23),m.index,m[0].length,'Describe the information the image conveys.','Leave the description empty for decorative images.')
  }
  if(!s.trim())continue;
  if(i>tableEnd&&s.includes('|')&&divider(safe[i+1])){
   intro(i,true);tableEnd=i+1;
   while(safe[tableEnd+1]?.includes('|'))tableEnd++;
   const cells=x=>x.trim().replace(/^\||\|$/g,'').split(/(?<!\\)\|/);
   if(cells(s).length===1)add(i,rid(40),0,raw.length,'Consider a list for a single column.')
   for(const m of s.matchAll(/(?:…|\.\.\.)(?=\s*(?:\||$))/g))add(i,rid(52),m.index,m[0].length,'Remove the trailing ellipsis.')
   for(let k=i+2;k<=tableEnd;k++)if(cells(lines[k]).some(z=>/^(?:—)?$/.test(z.trim())))add(k,rid(43),0,lines[k].length,'Confirm whether the cell needs “None” or “Not applicable.”','Do not invent a missing value.')
  }
  if(/^\s*(?:[-*+] |\d+[.)] )/.test(s)&&!/^\s*(?:[-*+] |\d+[.)] )/.test(safe[i-1]||'')){
   let j=i-1;while(j>=0&&!lines[j].trim())j--;
   if(j<0||!/^\s*(?:[-*+] |\d+[.)] )/.test(safe[j]))intro(i,false)
  }
  if(/^#{1,6} .+[^.]\.\s*$/.test(s)||parsed.setext.has(i)&&/[^.]\.\s*$/.test(s))add(i,rid(17),s.lastIndexOf('.'),1,'Remove the final period.','Check for an abbreviation or literal name.')
  for(const m of s.matchAll(/\bIn order to\b/gi))add(i,rid(8),m.index,m[0].length,m[0][0]==='I'?'To':'to')
  for(const m of raw.matchAll(/[.!?]( {2,})(?=[A-Za-z])/g))if(s[m.index]===m[0][0]&&s[m.index+m[0].length]!==' ')add(i,rid(16),m.index+1,m[1].length,'Use one space.',null,'High')
  for(const [n,re,change] of writing)for(const m of s.matchAll(re)){
   if(n===57&&!s.slice(0,m.index).trim().replace(/^#+$/,''))continue
   if(n===24&&/space is limited/i.test(raw))continue
   add(i,rid(n),m.index,m[0].length,change)
  }
  if(/^\s*(?:[-+*]|\d+[.)])\s/.test(s)&&!/^\s*(?:[-+*]|\d+[.)])\s/.test(safe[i-1]||'')){
   let j=i;while(/^\s*(?:[-+*]|\d+[.)])\s/.test(safe[j]||''))j++
   if(j-i>7)add(i,rid(20),0,raw.length,'Consider grouping these '+(j-i)+' items.','Keep a coherent sequence together if splitting would make it harder to follow.')
  }
  for(const [id,re,fix] of patterns)for(const m of s.matchAll(re)){
   if(id===wid(4)&&PLEASE_JUSTIFIED.test(s))continue;
   if(id===wid(10)&&!/^(?:\s*(?:\d+[.)]|[-*])?\s*|.*\b(?:to|then|must|should|can|and)\s+)$/i.test(s.slice(0,m.index)))continue;
   if(id===wid(160)&&/^\s+[a-z]+/i.test(s.slice(m.index+m[0].length)))continue;
   if(raw.slice(m.index,m.index+m[0].length)!==m[0])continue;
   let change=/^[A-Z]/.test(m[0])&&/^[a-z]/.test(fix)&&!/^i\.e\./i.test(m[0])?fix[0].toUpperCase()+fix.slice(1):fix;
   add(i,id,m.index,m[0].length,change)
  }
  for(const [x,re,old] of clouds)for(const m of s.matchAll(re)){
   if(old&&m[0]==='AWS MGN'&&team){
    if(/^\s+Migration\b/.test(raw.slice(m.index+m[0].length)))continue;
   }
   if(old&&x.title==='Cloud Run functions'&&provider==='All'&&!/Google Cloud|GCP|Cloud Run/i.test(input))continue;
   if(old&&/\b(?:formerly|previously|legacy|historical|renamed|formerly known)\b/i.test(s.slice(0,m.index).split(/[.!?]/).pop()+s.slice(m.index).split(/[.!?]/)[0]))continue;
   
   add(i,x.rule,m.index,m[0].length,x.title,old?'Confirm the version before using the current name. Preserve historical references.':'Verify the intended service. Keep exact labels and identifiers.','Review',x.url)
  }
  for(const m of s.matchAll(/(?<![\w-])(click(?: on)?|select|choose|tap(?: on)?)\b/gi)){
   let after=raw.slice(m.index+m[0].length).replace(/\*\*/g,'').split(/[.;!?]/)[0],v=m[0].toLowerCase();
   const touch=team?touchAt(raw,m.index,touchScope[i]):false;
   if(touch===null||v.startsWith('tap')&&!touch)continue;
   if(touch){if(/^(?:click|tap)/.test(v)&&/^\s+\S/.test(after)&&!/^\s+(?:and hold|and drag)\b/i.test(after))add(i,org(3),m.index,m[0].length,/^[A-Z]/.test(m[0])?'Select':'select');continue}
   if(/^(?:\s+the)?\s+(?:Select all|Select users)\b/i.test(after)||!/^\s+\S/.test(after)||/\b(?:text|cells?|multiple|all|two|three|checkbox|check box|files|rows|mouse|keyboard|drag|copy|one or more)\b/i.test(after))continue;
   let targetList=/^\s+(?:the )?(?:[\w-]+ ){0,4}(?:drop-down list|dropdown list|list)(?:\s+to open it)?\s*$/i.test(after)&&!/\b(?:from|in|on|of) (?:the )?(?:[\w-]+ ){0,3}list/i.test(after);
   let choice=!targetList&&(/\b(?:drop-down|dropdown|list of|radio button|options?|one of)\b/i.test(after)||/\blist,\s*$/i.test(s.slice(0,m.index))||/\b(?:from|in) (?:the )?(?:[\w-]+ ){0,3}list\b/i.test(after));
   let control=targetList||/^\s+(?:the )?(?:save|cancel|next|apply|submit|ok|continue|finish|close|delete|create|add|settings)\b|\b(button|tab|icon|link)\b/i.test(after);
   if(!team&&v.startsWith('click')&&!/mouse/i.test(s))add(i,rid(7),m.index,m[0].length,'Select','Use input-neutral wording unless describing a mouse action.')
   if(/^(?:\s+the)?\s+(?:save|delete|create|add)\s+(?:operation|request|permission|action|event)\b/i.test(after))continue;
   if(!team||(!choice&&!control&&v!=='click on'))continue;
   let want=choice?'choose':'click';
   if(v!==want)add(i,org(choice?2:1),m.index,m[0].length,/^[A-Z]/.test(m[0])?want[0].toUpperCase()+want.slice(1):want)
  }
 }
 const extra=(typeof extended==='function'?extended:require('./extended'))({lines,safe,active,team,db,add,rid,wid,org,layout,audience,skips,setext:parsed.setext});
 const hasText=safe.some(s=>s.trim()),hasImage=lines.some((s,i)=>!skipped.has(i+1)&&/!\[[^\]]*\]\(/.test(s)),execution=Object.keys(db.rules).map(id=>{
 const hits=findings.filter(x=>x.id===id);
 const reason=!active.has(id)?'Profile or provider excluded':!hasText&&!(id===rid(23)&&hasImage)?'No reviewable content':extra.reason(id);
 const status=hits.some(x=>x.confidence==='High')?'Failed':hits.length?'Requires verification':reason==='Missing layout observations'||reason==='No reviewable content'?'Not evaluated':reason?'Not applicable':'Passed';
 return {id,status,reason:(hits.length&&reason!=='Missing layout observations'?'':reason)|| (hits.length?'Inspect finding':'No match in scanned content'),count:hits.length}
 });
 findings.sort((a,b)=>a.line-b.line||a.column-b.column);
 const output={version:'0.4.0-prototype',blocks:parsed.blocks,parseWarnings:parsed.warnings,execution,audience,layout,tableLines:extra.tables,aiStatus:'Not evaluated',scope:'Partial pattern coverage. Confirm context before editing. Inline masks are not included in the skipped line count.',profile:team?'Default':'Microsoft only',provider,history,lines:lines.length,skips,checks:[...active],inactive:Object.keys(db.rules).filter(id=>!active.has(id)),findings}
 Object.defineProperty(output,'reviewText',{value:safe});return fmt.attachLocations(output,documentInfo)
}
if(typeof module!=='undefined')module.exports=review;
