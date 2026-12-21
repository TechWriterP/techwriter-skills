'use strict';
// Heading capitalization (MSWSG-RULE-0005). A heading is in title case when, after the first word (and the first word
// after a colon), a capitalized small word such as An, The, With, or Your sits beside another capitalized word, or when
// a heading that starts with an action verb capitalizes every later word. Product names from the cloud catalog,
// brands and the words that continue them, acronyms, and mixed-case names such as PowerShell are skipped, and
// protected names are already blank in the review text. Findings still need a writer's check.
const HEADING_BRAND=/^(?:Microsoft|Azure|Amazon|AWS|Google|VMware|Windows|SharePoint|GitHub|Linux|Kubernetes|Docker|Oracle|Salesforce|Apple|Android|Python|JavaScript|TypeScript|Java|Node|Okta|Entra|Intune|Power|Visual|Dynamics)$/;
const HEADING_SMALL=new Set('a an the and or but nor for so yet to in on of at by with from as into onto via vs per your you we it its our their this that these those is are be if then than up out off over about after before under'.split(' '));
const HEADING_ACTION=/^(?:add|open|close|click|choose|select|create|remove|delete|enter|run|check|view|install|configure|save|edit|verify|start|restart|set|download|upload|copy|go|sign|enable|disable|connect|review|update|deploy|export|import|test|move|use|change|apply|send|manage|monitor|find|search|book|get|learn|understand|plan|prepare|troubleshoot|migrate|back|restore|share|assign|define|build|publish|schedule|track|reset)$/i;
const headingNames=new WeakMap();
function headingTitleCase(text,db){
 let names=headingNames.get(db);
 if(!names){names=[...new Set((db.cloud||[]).map(c=>c.title.replace(/\s*\(.*?\)\s*/g,' ').trim()).filter(Boolean))].sort((a,b)=>b.length-a.length);headingNames.set(db,names)}
 let t=' '+text+' ';
 for(const n of names)if(t.includes(n)&&new RegExp('(?<![\\w-])'+n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![\\w-])').test(t))t=t.split(n).join(' '.repeat(n.length));
 const words=[...t.matchAll(/[A-Za-z][A-Za-z0-9'’-]*/g)].map(m=>({w:m[0],at:m.index}));
 let capContent=0,lowContent=0,capSmall=0,inName=false;
 words.forEach(({w,at},k)=>{
  const afterColon=k>0&&/:\s*$/.test(t.slice(words[k-1].at+words[k-1].w.length,at));
  if(k===0||afterColon){inName=HEADING_BRAND.test(w);return}
  if(/[A-Z].*[A-Z]|\d/.test(w)||/^[a-z]+[A-Z]/.test(w)||HEADING_BRAND.test(w)){inName=true;return}
  const cap=/^[A-Z]/.test(w),small=HEADING_SMALL.has(w.toLowerCase());
  if(small){inName=false;if(cap)capSmall++;return}
  if(inName&&cap)return;
  inName=false;if(cap)capContent++;else lowContent++;
 });
 return capSmall>=1&&capContent>=1||capContent>=2&&lowContent===0&&HEADING_ACTION.test(words[0]?.w||'');
}
function extended(env){
 const {lines,safe,active,team,db,add,rid,wid,org,layout,audience}=env;
 const w=(n)=>wid(n),r=(n)=>rid(n);
 const words=[
 [1,/\bclick(?= .{1,60}(?:any device|touchscreen|touch screen|keyboard))/i,'Select'],
 [2,/\bchoose(?= (?:save|ok|apply|cancel|submit)\b)/i,team?'Click':'Select'],
 [6,/\bURL\b/,'address'],
 [7,/\byou can (?=(?:open|use|click|choose|select|enter|run) .{1,72}\bto )/i,'Start with the action if this is an instruction.'],
 [12,/\bmay(?= (?:fail|occur|be unavailable|take|cause|result|require|appear|vary|change)\b)/i,'might'],
 [13,/\bcould(?= [^.!?]{1,80}\b(?:now|currently)\b)/i,'can'],
 [14,/\binstall(?= .{1,64}(?:to|in) (?:your |the )?downloads folder)/i,'Verify whether this action downloads a file.'],
 [16,/\bdownload(?= .{1,60}to (?:register|install|activate) (?:it|the driver))/i,'Confirm whether this action installs the software.'],
 [22,/\buniform resource locator\s*\(URL\)/i,'URL'],
 [32,/\blocal area network connection\b/i,'network connection'],
 [33,/\bremote drive\b/i,'network drive'],
 [71,/\balias\b/i,'Use email address only if it is the address itself.'],
 [72,/\bapp(?:lication)? file\b/i,'Use the file name or program file.'],
 [73,/\bas well as\b/i,'and'],
 [76,/\bbug fix(?:es)?\b/i,'Consider software update for the general category.'],
 [77,/\bcalendar(?= (?:the|an?|your) (?:meeting|event|call))/i,'Schedule'],
 [83,/\beither\/or\b/i,'State each alternative explicitly.'],
 [84,/\bet al\./i,'and others'],
 [85,/\bFar East\b/,'East Asia, if geographically accurate'],
 [88,/\bHint(?=\s*[:.]?\s*$|:)/i,'Tip'],
 [91,/\binsecure(?= (?:connection|network|site|protocol|channel))/i,'Describe what is not secure.'],
 [92,/\bMicrosoft product line\b/i,'Microsoft product family'],
 [93,/\bmember function\b/i,'method, if technically equivalent'],
 [94,/\bobsoletes?\b(?= (?:the|this|an?) )/i,'Use a verb phrase such as makes obsolete.'],
 [95,/\bprop(?= (?:the|your) (?:changes|updates))/i,'Propagate'],
 [96,/\bproperty (?:sheet|page)\b/i,'Name the actual dialog box or tab.'],
 [97,/\bRoman font\b/i,'regular font, if this describes the font style'],
 [99,/\bsubclass(?= (?:the|this|a) (?:type|class|object))/i,'Create a subclass of'],
 [101,/\bunregister\b/i,'Describe the registration removal.'],
 [105,/\bDomain Name System(?= feature\b)/i,'DNS'],
 [109,/\bCloud(?= (?:services?|computing|platform)\b)/,'cloud'],
 [113,/\bCDN\b/,'content delivery network'],
 [115,/\bon the edge\b/i,'at the edge']
 ];
 const text=[
 [6,/\b(?:licence|colour|behaviour|organisation|centre|initialise|optimise|synchronise|analyse|authorise|customise)\b/i,'Check the US spelling.'],
 [12,/\b(?:click|select|choose) (?:the )?(Save|OK|Next|Apply|Cancel|Submit|Continue|Finish|Close|Add|Export|Import)(?=[.,!]| button\b|$)/i,'Use bold for the named control.'],
 [13,/\b(?:click|select|choose) (?:the )?(?:Save|OK|Next|Apply|Cancel|Submit|Continue|Finish|Close|Add|Export|Import) button\b/i,'Omit the control type if the label is clear.'],
 [15,/\b[\w-]+, [\w-]+ (?:and|or) [\w-]+(?=[.!?]|$)/i,'Check for a third item and add the serial comma if needed.'],
 [18,/^(?:The |This |Your |It |We |You )[^.!?]{2,}\b(?:is|are|was|were|has|have|can|ended|starts|opens|failed|runs|completed)\b(?:[^.!?]*[\w)])?$/i,'Check whether this complete statement needs a period.'],
 [26,/\b(?:graveyard|bucketize)\b/i,'Use a familiar word for the intended action.'],
 [54,/^(?:iOS|iPadOS|macOS|eBay|iPhone|iCloud)\b/,'Consider moving this name later in the sentence.'],
 [58,/\bwill (?:show|display|list|open|appear|contain|include)\b/i,'Use present tense for current behavior.'],
 [60,/\b(?:the user|users) (?:can|should|must|need to)\b/i,'Address the reader directly if they perform the action.'],
 [61,/\b(?:after|before|when|while) \w+ing\b[^,]{0,60}, (?:the |a |an )?(?:dashboard|page|dialog|message|window|screen|report|error|console)\b/i,'Identify who performs the introductory action.'],
 [62,/\b(?:process|class|address|business|access|boss|witness)['’](?= \w)/i,'Add s after the possessive apostrophe for a singular noun.'],
 [63,/\b(?:users|admins|writers|customers|servers|hosts|operators|accounts)['’]s\b/i,'For a plural ending in s, use only an apostrophe.'],
 [67,/\b(?:ended|started|failed|stopped|ran|completed|finished|changed|closed|opened) (?:and|or|but|so) (?:the|it|we|you|they|a) \w+/i,'Check for two independent clauses and add a comma before the conjunction.'],
 [68,/[”"][.,]/,'Move the comma or period inside the closing quotation mark for US prose.'],
 [70,/\b(?:toggle|click)(?= (?:the )?(?:notifications|.{1,45}check ?box)\b)/i,'If the required state is checked, use Select. Confirm the intended state.'],
 [71,/\b(?:toggle|click)(?= (?:the )?(?:notifications|.{1,45}check ?box)\b)/i,'If the required state is unchecked, use Clear. Confirm the intended state.']
 ];
 const listIds=[1,2,9,10,11,19,21,22,30,31,32,33,34,35,36,37,38,39],tableIds=[41,42,44,45,46,47,48,49,50,51,53];
 const scope={}; const mark=(id,scopeName)=>{active.add(id);scope[id]=scopeName};
 words.forEach(([n])=>mark(w(n),'text'));text.forEach(([n])=>mark(r(n),'text'));
 listIds.forEach(n=>mark(r(n),'list'));tableIds.forEach(n=>mark(r(n),'table'));
 [3,4,5].forEach(n=>mark(r(n),'heading'));mark(r(14),'text');
 if(team){mark(org(3),'text');mark(org(4),'text')}
 const group=[],heads=[],tables=[],style={},observed=new Set(),uncertain=new Set(),meta={};
 let stack=[],last=-1;
 const act=/^(?:add|open|close|click|choose|select|create|remove|delete|enter|run|check|view|install|configure|save|edit|verify|start|restart|set|download|upload|copy|go|sign|enable|disable|connect|review|update|deploy|export|import|test|move|use|change|apply|send)\b/i;
 const form=s=>act.test(s)?'action':/^\w+ing\b/i.test(s)?'gerund':'other';
 const mixed=arr=>arr.some(x=>form(x)==='action')&&arr.some(x=>form(x)==='gerund');
 const title=s=>/\b[A-Z][a-z]+ (?:[A-Z][a-z]+ )*(?:Project|Settings|Migration|Job|Status|Details|Report|Approval|Configuration|Results|Resources|Servers|Options|Access|Information|Name|Type|Date|Region|Users|Account|Plan|Data|Group|Service|Tasks|Permissions|Database|Table|Files|Overview|Steps|Manager|Connection|Source|Target)\b/.test(s)&&!/(?:Amazon |Azure |Google |Microsoft |VMware |AWS |Cloud Storage)/.test(s);
 function flag(n,i,change,reason,conf='Review'){
  let id=typeof n==='string'?n:r(n);
  if(i<0||!safe[i]?.trim())return;
  add(i,id,0,lines[i].length,change||db.rules[id].guidance,reason,conf)
 }
 const cell=s=>s.trim().replace(/^\||\|$/g,'').split(/(?<!\\)\|/).map(x=>x.trim());
 const divider=s=>s&&s.includes('|')&&cell(s).every(x=>/^:?-+:?$/.test(x));
 const excluded=new Set(env.skips.map(x=>x.line-1));let inFence=false;
 for(let i=0;i<lines.length;i++){
  const raw=lines[i],nested=/^( {4,})(?:[-+*]|\d+[.)])\s+/.test(raw)&&stack.length&&env.skips.some(x=>x.line===i+1&&x.reason.startsWith('Indented'));
  if(excluded.has(i)&&!nested){stack=[];continue}
  const s=nested?raw.replace(/\S.*$/,'item'):safe[i];if(!s.trim())continue;
  if(divider(safe[i+1])&&s.includes('|')){
   let end=i+2;while(end<lines.length&&safe[end].includes('|'))end++;
   tables.push({i,end,headers:cell(s),rows:safe.slice(i+2,end).map(cell)})
  }
  const h=s.match(/^\s{0,3}(#{1,6})\s+(.+)/);
  if(env.setext.has(i)&&(title(s)||headingTitleCase(s,db)))flag(5,i);
  if(h){let level=h[1].length;heads.length=level+1;const prev=heads[level];
   if(prev&&mixed([prev,h[2]]))flag(3,i);
   heads[level]=h[2];if(title(h[2])||headingTitleCase(h[2],db))flag(5,i);
   let j=i+1;while(j<lines.length&&!lines[j].trim())j++;
   if(safe[j]?.trim().toLowerCase().startsWith('to '+h[2].trim().toLowerCase()+',')&&/follow (?:these|the following) steps/i.test(safe[j]))flag(4,j)
  }
  const item=s.match(/^( *)([-*+]|\d+[.)])( +)(.*)/);
  if(item){
   const indent=item[1].length,number=/^\d/.test(item[2]);
   while(stack.length&&stack.at(-1).indent>indent)stack.pop();
   if(stack.length&&stack.at(-1).indent===indent&&stack.at(-1).number!==number)stack.pop();
   if(!stack.length||stack.at(-1).indent<indent){
    const parent=stack.at(-1);const g={indent,number,depth:stack.length+1,parent,items:[]};
    group.push(g);stack.push(g)
   }
   const g=stack.at(-1),x=item[4].trim();
   g.items.push({i,x,start:indent+item[2].length+item[3].length});
   if(g.depth>3)flag(22,i);
   if(g.parent&&indent!==g.parent.items.at(-1).start)flag(33,i);
   if(act.test(x)&&x.split(/,\s+(?:and\s+)?/).filter(y=>act.test(y)).length>=3)flag(2,i);
   if(/^click add[.!]?$/i.test(x)&&!g.parent&&g.items.length===1&&!/\b(?:pane|page|tab|window|menu)\b/i.test(safe.slice(Math.max(0,i-3),i).join(' ')))flag(9,i,'Verify where the reader starts this step.');
   const term=raw.replace(/^\s*(?:[-*+]|\d+[.)]) +/,'');
   if(/^\*\*\[[^\]]+\]\([^)]+\)\*\*/.test(term))flag(37,i);
   if(/^\*\*[^*]+\.\*\* /.test(term))flag(38,i);
   const d=term.match(/^\*\*([^*]+)\*\*\. (.+)/);
   if(d){if(title(d[1]))flag(36,i);if(/^[a-z]/.test(d[2])||!/[.!?]$/.test(d[2]))flag(39,i)}
   last=i
  }else if(!/^\s/.test(raw)){
   if(last>=0&&stack.length&&stack[0].number&&/^Note:/i.test(raw)&&/^\d+[.)] /.test(safe[i+1]||''))flag(34,i);
   stack=[]
  }
  if(nested)continue;
  if(/\b(?:click|choose|select) \*\*[^*]+(?:…|:|\.\.\.)\*\*/i.test(raw)&&/\b(?:click|choose|select)\b/i.test(s))flag(14,i)
  if(team&&/\bclick (?:the )?.{1,35} to open (its |the )?(?:context|shortcut) menu/i.test(s)&&!/right-click/i.test(s))flag(org(3),i,'Check whether the action requires a right-click.');
  if(team&&/\bclick all[.!]?$/i.test(s.trim()))flag(org(4),i,'Verify the exact label, such as Select all.');
  for(const [arr,id] of [[words,w],[text,r]])for(const [n,re,change] of arr){
   let m=re.exec(s);if(!m||raw.slice(m.index,m.index+m[0].length)!==m[0])continue;
   if(arr===words){
    if(([6,96,101].includes(n)&&audience!=='general')||(n===22&&audience==='general'))continue;
    if(n===1)continue; // ORG-001, ORG-003, and RULE-0007 cover click.
    if(n===2&&team)continue;
    if(n===71&&/\b(?:command|shell|dns|host|table|column|sql) alias\b/i.test(s))continue;
    if(n===73&&/\b(?:works?|performs?|runs?) as well as/i.test(s))continue;
    if(n===76&&/\b(fixed|resolved|release notes|defect|issue #)\b/i.test(s))continue;
    if(n===84&&/\b(?:19|20)\d{2}\b|citation|references/i.test(s))continue;
    if(n===88&&!/^\s*(?:#+ )?hint/i.test(s))continue;
    if(n===109&&(!s.slice(0,m.index).trim()||/(Google|Microsoft|VMware|Amazon|Azure) $/.test(s.slice(0,m.index))))continue;
    if(n===113&&/\b(?:Azure|Cloud|Google|Amazon|Microsoft|AWS) CDN\b/.test(s))continue;
    if(n===115&&!/\b(comput\w*|device|process\w*|workload|data|latency)\b/i.test(s))continue;
   }else{
    if(n===15&&/\b(?:either|neither|between)\b/i.test(s))continue;
    if(n===18&&(s.includes('|')||h||!raw.endsWith(m[0])))continue;
    if(n===58&&/tomorrow|later|next week|scheduled/i.test(s))continue;
    if(n===60&&/administrator|other users|each user/i.test(s))continue;
    if(n===70&&/disable|off\b|uncheck|clear/i.test(s))continue;
    if(n===71&&!/disable|off\b|uncheck|clear/i.test(s))continue;
    if(n===68&&/enter|type|command|literal/i.test(s))continue;
   }
   add(i,id(n),m.index,m[0].length,change)
  }
 }
 for(const g of group){
  const items=g.items,arr=items.map(a=>a.x),i=items[0].i;
  if(!g.number&&arr.length>1&&arr.every(x=>act.test(x))&&(/^(open|create|install|start|sign)\b/i.test(arr[0])||arr.some(y=>/\bthen\b/i.test(y))))flag(1,i);
  if(g.number&&arr.length===1&&!g.parent)flag(11,i)
  if(g.number&&/^(edit|change|update)\b/i.test(arr.at(-1))&&!/apply|save|automatically/i.test(arr.at(-1)))flag(10,items.at(-1).i,'Confirm whether the reader must save changes. Do not add an unverified step.')
  if(mixed(arr))flag(19,i)
  if(g.parent&&arr.length===1)flag(/^note:|^this |^for example/i.test(arr[0])?21:32,i)
  if(g.number&&arr.length>1&&arr.every(x=>/^[A-Z0-9]{2,6}$/.test(x)))flag(30,i)
  if(!g.number&&arr.length>1&&arr.every(x=>/priority|ranked/i.test(x)))flag(31,i)
  if(g.number&&items.every(x=>/\*\*[^*]+\*\*\. /.test(lines[x.i])))flag(35,i)
 }
 for(const {i,end,headers,rows} of tables){
  if(/^(description|details|value)$/i.test(headers[0])&&headers.slice(1).some(x=>/^(command|id|name|resource)$/i.test(x)))flag(41,i)
  if(headers.some((_,j)=>mixed(rows.map(row=>row[j]||''))))flag(42,i)
  if(headers.length>7||rows.some(row=>row.some(v=>v.length>140)))flag(44,i)
  if(headers.some(x=>/^name$/i.test(x)))flag(47,i)
  if(headers.some(x=>/\b(is|are|has|will)\s*(?:…|\.\.\.)?$/i.test(x)))flag(48,i)
  if(headers.some(title))flag(50,i)
  const fragment=rows.flat().every(x=>x.split(/\s+/).length<=3&&!act.test(x)&&!/(is|are|has|[a-z]+ed)\b/i.test(x.replace(/^Pending/i,'')));
  rows.forEach((row,k)=>{if(row.some(title))flag(51,i+2+k);if(fragment&&row.some(x=>/[a-z]\.$/.test(x)))flag(53,i+2+k)})
  const info=layout?.[i+1]||{};
  for(const [n,key] of [[45,'balancedWidths'],[46,'distinctHeader'],[49,'persistentHeader']]){
   if(n===49&&info.long===false)continue;
   if(!meta[n])meta[n]={needed:0,seen:0};
   meta[n].needed++;
   if(typeof info[key]==='boolean'){meta[n].seen++;if(!info[key])flag(n,i,undefined,'Based on supplied layout observations. '+db.rules[r(n)].guidance,'High')}
  }
 }
 const hasList=group.length>0,hasTable=tables.length>0,hasHeading=env.setext.size>0||safe.some(s=>/^\s{0,3}#{1,6}\s/.test(s));
 function reason(id){
  const n=Number(id.slice(-4));
  if(id.startsWith('MSWSG-WORD')&&(([6,96,101].includes(n)&&audience!=='general')||(n===22&&audience==='general')||(n===2&&team)||n===1))return 'Different audience or profile';
  if([45,46,49].map(r).includes(id)&&hasTable){
   if(!meta[n])return 'No long tables';
   if(meta[n].seen<meta[n].needed)return 'Missing layout observations'
  }
  if((scope[id]==='list'||[20,27,28].map(r).includes(id))&&!hasList)return 'No supported list';
  if((scope[id]==='table'||[29,40,43,52].map(r).includes(id))&&!hasTable)return 'No supported table';
  if((scope[id]==='heading'||id===r(17))&&!hasHeading)return 'No supported heading';
  if(id===r(23)&&!lines.some(s=>s.includes('![')))return 'No Markdown image';
  if([org(5),org(6)].includes(id)&&!hasList&&!hasTable)return 'No supported list or table';
  return ''
 }
 return {reason,tables:tables.map(x=>x.i+1)}
}
extended.headingWords={brand:HEADING_BRAND,small:HEADING_SMALL};
if(typeof module!=='undefined')module.exports=extended;
