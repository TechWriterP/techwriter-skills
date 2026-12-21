'use strict';
const Editorial=(()=>{
 const snapshots=new WeakMap(),rid=n=>'MSWSG-RULE-'+String(n).padStart(4,'0');
 const action=/^(?:add|open|close|click|choose|select|create|remove|delete|enter|run|check|view|install|configure|save|edit|verify|start|restart|set|download|upload|copy|go|sign|enable|disable|connect|review|update|deploy|export|import|test|move|use|change|apply|send)\b/i;
 const statement=/^(?:the|this|your)\s+[^.!?]{1,65}\b(?:is|are|has|have|stores?|supports?|contains?|provides?|displays?|shows?|opens?|starts?|runs?)\b/i;
 const normalize=s=>s.trim().replace(/[.!?:]+$/,'').replace(/\s+/g,' ').toLowerCase();
 const states=['Not reviewed','Needs revision','Verified by writer','Not applicable'];
 function scan(report,db,raw,documentInfo=null,options={}){
  // patterns:false builds the sign-off questions without adding Context pattern findings.
  const patterns=options.patterns!==false;
  const lines=raw.split(/\r?\n/),safe=report.reviewText;
  if(!safe||lines.length!==safe.length||safe.some((s,i)=>s.length!==lines[i].length||s.split('').some((char,j)=>char!==' '&&char!==lines[i][j])))throw Error('Review the current text before reviewing context.');
  if(report.editorialReview){if(snapshots.get(report)!==raw)throw Error('The contextual review is out of date. Run a new review.');return report}
  const skipped=new Set(report.skips.map(x=>x.line-1)),setextLines=new Set((report.blocks||[]).filter(b=>b.type==='heading'&&b.end===b.line+1).map(b=>b.line-1)),headings=[],groups=[];let stack=[],story='';
  for(let i=0;i<lines.length;i++){
   const section=documentInfo?.locations?.[i]?.section||'Document';
   if(section!==story){stack=[];story=section}
   if(skipped.has(i)){stack=[];continue}
   const h=safe[i].match(/^ {0,3}(#{1,6})\s+(.+)/),setext=setextLines.has(i);
   if(h||setext){headings.push({i,end:setext?i+1:i,text:h?h[2]:safe[i],story});stack=[];continue}
   const item=lines[i].match(/^( *)([-*+]|\d+[.)]) +(\S.*)$/);
   if(item&&safe[i].trim()){
    const indent=item[1].length,ordered=/^\d/.test(item[2]),contentAt=lines[i].length-item[3].length;
    while(stack.length&&stack.at(-1).indent>indent)stack.pop();
    if(stack.at(-1)?.indent===indent&&stack.at(-1).ordered!==ordered)stack.pop();
    if(!stack.length||stack.at(-1).indent<indent){const group={indent,ordered,story,items:[]};groups.push(group);stack.push(group)}
    stack.at(-1).items.push({i,end:i,raw:item[3],text:safe[i].slice(contentAt).trimStart(),lines:[i]});
   }else if(lines[i].trim()&&/^\s+\S/.test(lines[i])&&stack.length){const item=stack.at(-1).items.at(-1);item.end=i;item.lines.push(i)}
   else if(lines[i].trim())stack=[];
  }
  const checks=[
   {key:'procedure-introduction',rule:rid(4),label:'Procedure introductions',applicable:headings.length>0},
   {key:'repeated-step',rule:rid(8),label:'Repeated adjacent actions',applicable:groups.some(g=>g.items.length>1)},
   {key:'sibling-phrasing',rule:rid(19),label:'Sibling list phrasing',applicable:groups.some(g=>g.items.length>1)},
   {key:'action-locations',rule:rid(2),label:'Actions across UI locations',applicable:groups.some(g=>g.ordered)}
  ].map(x=>({...x,candidates:0,alreadyReported:0,method:'Limited contextual pattern; editorial verification required'}));
  const add=(key,line,related,change,why)=>{
   if(!patterns)return;
   const check=checks.find(c=>c.key===key);if(!report.checks.includes(check.rule)||!safe[line]?.trim())return;
   const overlap=report.findings.some(f=>f.id===check.rule&&related.includes(f.line-1));
   if(overlap){check.alreadyReported++;return}
   const rule=db.rules[check.rule];
   report.findings.push({line:line+1,column:1,id:check.rule,authority:rule.authority,severity:rule.severity,confidence:'Review',origin:'Context pattern',before:lines[line],change,why,context:lines[line],reference:rule.reference,editorialCheck:key,relatedLines:[...new Set(related.map(n=>n+1))]});
   const row=report.execution.find(x=>x.id===check.rule);row.count++;if(row.status!=='Failed')row.status='Requires verification';row.reason='Context pattern awaiting editorial verification';check.candidates++;
  };
  for(const h of headings){
   if(safe[h.i]!==lines[h.i])continue;
   let j=h.end+1;while(j<lines.length&&!lines[j].trim())j++;
   if(skipped.has(j)||!safe[j]||safe[j]!==lines[j]||(documentInfo?.locations?.[j]?.section||'Document')!==h.story)continue;
   const intro=safe[j].match(/^(?:This (?:procedure|section|topic) (?:explains|describes|shows) how to|Follow (?:these|the following) steps to) (.+?)[.!:]?$/i);
   if(intro&&normalize(intro[1])===normalize(h.text))add('procedure-introduction',j,[h.i,j],'Check whether this introduction adds information beyond the heading.','The introduction appears to restate the heading. Keep prerequisites, conditions, and useful context; remove wording only after editorial review.');
  }
  for(const g of groups){
   const first=g.items[0],near=lines.slice(Math.max(0,first.i-2),first.i).join(' ');
   for(let n=1;n<g.items.length;n++){
    const a=g.items[n-1],b=g.items[n];
    if(action.test(a.text)&&normalize(a.raw)===normalize(b.raw)&&!a.lines.slice(1).length&&!b.lines.slice(1).length&&lines.slice(a.end+1,b.i).every(s=>!s.trim())&&!/\b(?:repeat|retry|again|each|every|until)\b/i.test(near+' '+a.raw))
     add('repeated-step',b.i,[a.i,b.i],'Confirm whether this repeated action is intentional.','Adjacent sibling items repeat the same instruction. Keep required repetitions or retry behavior; do not remove an action solely because its wording repeats.');
   }
   const forms=g.items.map(x=>action.test(x.text)?'action':statement.test(x.text)?'statement':'other');
   if(forms.includes('action')&&forms.includes('statement')&&!forms.includes('other')&&!/\b(?:actions? and (?:expected )?results?|before and after|examples? and explanations?)\b/i.test(near)){
    const item=g.items[forms.indexOf('statement')];add('sibling-phrasing',item.i,g.items.map(x=>x.i),'Check whether sibling items should use a consistent grammatical form.','This sibling list mixes direct actions with statements about the system. Compare items with the same function and retain intentional action/result distinctions.');
   }
   if(g.ordered)for(const item of g.items){
    const text=item.lines.map(i=>safe[i].replace(/^\s*\d+[.)] +/,'').trim()).join(' '),sentences=text.split(/(?<=[.!?])\s+/);
    const locations=[...text.matchAll(/\b(?:In|On|From) (?:the )?([A-Za-z][\w -]{0,35}?\b(?:page|pane|dialog|window|console|tab))\b/gi)].map(m=>normalize(m[1]));
    if(sentences.length>1&&!/\b(?:same|this) (?:page|pane|dialog|window|console|tab)\b/i.test(text)&&new Set(locations).size>1&&sentences.filter(s=>/\b(?:open|click|choose|select|enter|configure|change|set|save|create)\b/i.test(s)).length>1)
     add('action-locations',item.i,item.lines,'Check whether actions in different UI locations need separate steps.','One numbered item appears to contain actions in different UI locations. Short actions in the same location may remain together; verify actual product behavior before splitting the step.');
   }
  }
  // Linked passages: the lines each sign-off question is about, so the writer can check them in place.
  const heading=i=>{let h=null;for(const x of headings)if(x.i<i&&x.story===(documentInfo?.locations?.[i]?.section||'Document'))h=x;return h?h.text.replace(/[*_`]/g,'').trim().replace(/[.:;]+$/,''):''};
  const excerpt=t=>{t=t.replace(/^\s*(?:[-*+]|\d+[.)])\s+/,'').trim();return t.length>40?t.slice(0,39)+'…':t};
  const where=(i,label)=>{const h=heading(i);return h?h+(label?', '+label:''):label||''};
  const top=groups.filter(g=>g.ordered&&g.indent===0),allItems=top.flatMap(g=>g.items.map((x,n)=>({...x,n})));
  const step=x=>({line:x.i+1,end:x.end+1,label:where(x.i,'step '+(x.n+1))});
  const tables=[];for(let i=0;i+1<safe.length;i++)if(!skipped.has(i)&&safe[i].includes('|')&&/^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(safe[i+1]))tables.push({line:i+1,end:i+1,label:where(i,'table')||'Table: '+excerpt(safe[i])});
  const prose=i=>!skipped.has(i)&&safe[i]?.trim()&&!/^\s*(?:#|[-*+] |\d+[.)] |\||>)/.test(safe[i]);
  const intros=[];for(const h of headings){let j=h.end+1;while(j<lines.length&&!lines[j].trim())j++;if(prose(j))intros.push({line:j+1,end:j+1,label:excerpt(safe[j])})}
  for(let i=0;i<safe.length;i++)if(prose(i)&&/:\s*$/.test(safe[i])&&!intros.some(p=>p.line===i+1))intros.push({line:i+1,end:i+1,label:excerpt(safe[i])});
  const actor=/\b(?:when|after|before|until|once)\b|\b(?:the|an?) (?:system|service|administrator|admin|user|app|application|operator)\b|\b(?:is|are|was|were|been) \w+ed by\b/i;
  const cap=list=>list.sort((a,b)=>a.line-b.line).slice(0,8);
  const passages={
   'starting-context':top.map(g=>step({...g.items[0],n:0})),
   // Completion: steps that save, apply, or finish; otherwise each procedure's last step.
   'completion':top.flatMap(g=>{const items=g.items.map((x,n)=>({...x,n})),done=items.filter(x=>/\b(?:save|apply|submit|finish|done|ok|create|confirm|complete|publish|deploy)\b/i.test(x.lines.map(i=>lines[i]).join(' ')));return (done.length?done:[items.at(-1)]).map(step)}),
   'action-grouping':allItems.filter(x=>x.lines.length>1||/[.!?]\s+\S/.test(x.text.trim())||/,? and then\b/i.test(x.text)).map(step),
   'list-meaning':groups.filter(g=>g.items.length>1&&g.indent===0).map(g=>({line:g.items[0].i+1,end:g.items.at(-1).end+1,label:where(g.items[0].i,g.ordered?'steps':'list')||'List'})),
   'table-meaning':tables,
   'actors':safe.map((t,i)=>i).filter(i=>!skipped.has(i)&&safe[i].trim()&&!/^\s*#/.test(safe[i])&&actor.test(safe[i])).map(i=>({line:i+1,end:i+1,label:excerpt(safe[i])})),
   'team-introductions':intros
  };
  const hints={'starting-context':top.length?'':'No numbered procedures found in this document.','completion':top.length?'':'No numbered procedures found in this document.','action-grouping':top.length?'':'No numbered procedures found in this document.','list-meaning':passages['list-meaning'].length?'':'No lists found in this document.','table-meaning':tables.length?'':'No tables found in this document.'};
  const assessments=[
   ['starting-context','Starting context',[rid(9)],'Can the intended reader identify the starting application, location, and required context?'],
   ['completion','Completion behavior',[rid(10)],'Have required completion actions or automatic saving been checked against product behavior?'],
   ['action-grouping','Action grouping',[rid(2)],'Are distinct actions separate while short actions in the same UI location stay together where appropriate?'],
   ['list-meaning','List structure and purpose',[rid(19),rid(27)],'Are sibling items comparable and consistently phrased, and is the list purpose clear from its heading or introduction?'],
   ['table-meaning','Table meaning',[rid(42),rid(47)],'Do precise headers and parallel entries help the reader compare equivalent information?'],
   ['actors','Actors and timing',[rid(60),rid(61)],'Are the reader, other actors, conditions, and timing clear across related sentences?']
  ];
  if(['ORG-005','ORG-006'].some(id=>report.checks.includes(id)))assessments.push(['team-introductions','Useful introductions — house convention',['ORG-005','ORG-006'],'Do introductions explain useful context without repeating a self-explanatory heading? Do not invent a reader benefit.']);
  report.editorialReview={version:'0.8.0',patterns,checks:checks.map(c=>({...c,status:!patterns?'Off in Settings':!c.applicable?'Not applicable':c.candidates?'Candidates for review':'Scanned (limited pattern)'})),assessments:assessments.map(([key,label,rules,question])=>({key,label,rules:rules.filter(id=>report.checks.includes(id)),question,state:'Not reviewed',notes:'',origin:'Writer assessment',passages:cap(passages[key]||[]),hint:hints[key]||''})),limitations:'Context patterns are narrow candidates, not semantic judgments. Writer assessments are self-reported and do not establish full compliance. Source or review-option changes clear this review.'};
  snapshots.set(report,raw);report.findings.sort((a,b)=>a.line-b.line||a.column-b.column);
  if(documentInfo)(typeof attachLocations==='function'?attachLocations:require('./formats').attachLocations)(report,documentInfo);
  return report;
 }
 function assess(report,key,state,notes=''){
  const item=report.editorialReview?.assessments.find(x=>x.key===key);
  if(!item||!states.includes(state)||typeof notes!=='string'||notes.length>2000)throw Error('Check the assessment and its notes.');
  item.state=state;item.notes=notes;return item;
 }
 return {scan,assess,states};
})();
if(typeof module!=='undefined')module.exports=Editorial;
