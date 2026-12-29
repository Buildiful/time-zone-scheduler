import {MINUTE,canonicalZone,dateTimeAt,possibleInstants,daySlots,shiftDate,createAvailability,
 displayTime,displayDate,offsetLabel,shortZone,calendarEvent} from './engine.mjs';
import {localZone,zoneName,searchZones,starterZones,worldZones} from './zones.mjs';

const $=id=>document.getElementById(id);
const el=(tag,cls='',text='')=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
const key='buildiful.time-zone-scheduler.settings.v1';
const MAX_ZONES=24;
const durations=[15,30,60,90,120,180];
const validTime=t=>typeof t==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t);
const defaultParticipant=id=>({id,start:'08:00',end:'22:00'});
let saved={};
try { saved=JSON.parse(localStorage.getItem(key)||'{}')||{}; } catch {}
let participants=[];
if(Array.isArray(saved.participants)) for(const p of saved.participants) {
 const id=typeof p?.id==='string'?canonicalZone(p.id):null;
 if(id&&!participants.some(q=>q.id===id)&&participants.length<MAX_ZONES)
   participants.push({id,start:validTime(p.start)?p.start:'08:00',end:validTime(p.end)?p.end:'22:00'});
}
if(!participants.length) participants=starterZones.map(defaultParticipant);
let reference=participants.some(p=>p.id===saved.reference)?saved.reference:participants[0].id;
let duration=durations.includes(saved.duration)?saved.duration:60;
let instant=Math.floor(Date.now()/MINUTE)*MINUTE;
let selectedYear=Number(dateTimeAt(instant,reference).date.slice(0,4))+1;
let slots=[],slotKey='',rows=new Map(),bandKey='',midnightKey='',sharedStarts=[];
const availability=createAvailability();
const track=name=>window.BuildifulAnalytics?.track(name);
const name=id=>zoneName(id);
const save=()=>{try{localStorage.setItem(key,JSON.stringify({participants,reference,duration}));}catch{}};
function message(text='') { $('notice').textContent=text;$('notice').hidden=!text; }
function labelTime(t,z){return `${displayTime(t,z)} · ${displayDate(t,z,true)}`;}
function fits(p,t,d=duration) {return availability.fits(p.id,p.start,p.end,t,d);}
function selectedIndex(){return Math.max(0,slots.findIndex(s=>instant>=s.start&&instant<s.end));}
function inRange(t,z=reference){const year=Number(dateTimeAt(t,z).date.slice(0,4));return year>=2000&&year<=2099;}
function selectInstant(t,{clear=true}={}){
 if(!Number.isFinite(t)||!inRange(t)){syncInputs();message('Choose a date from 2000 to 2099.');return false;}
 instant=t;if(clear)message();render();return true;
}
function syncReference(){
 const select=$('reference');
 select.replaceChildren(...participants.map(p=>{const o=el('option','',name(p.id)+(p.id===localZone?' (local)':''));o.value=p.id;return o;}));
 select.value=reference;
}
function syncInputs(){
 const dt=dateTimeAt(instant,reference);
 $('date').value=dt.date;$('time').value=dt.time;$('duration').value=String(duration);
 const possible=possibleInstants(dt.date,dt.time,reference);
 $('ambiguity').hidden=possible.length<2;
 if(possible.length>1){
   $('occurrence').replaceChildren(...possible.map((t,i)=>{const o=el('option','',`${i+1} · ${offsetLabel(t,reference)}`);o.value=String(t);return o;}));
   $('occurrence').value=String(instant);
 }
 $('axis-caption').textContent=`${name(reference)} · ${displayDate(instant,reference)}`;
}
function wallSelection(date,time) {
 const possible=possibleInstants(date,time,reference);
 if(!possible.length){syncInputs();message('That local time does not exist. Choose another time.');return;}
 selectInstant(possible.includes(instant)?instant:possible[0]);
}
function buildRows(){
 rows.clear();$('zones').replaceChildren();
 for(const p of participants){
   const article=el('article','zone-row');
   const summary=el('div','zone-summary');
   const title=el('div','zone-title');
   const titleText=el('div','zone-name',name(p.id));
   const offset=el('div','zone-offset');
   title.append(titleText,offset);
   const clock=el('div','zone-clock');
   const time=el('div','clock-time');
   const date=el('div','clock-date');
   const status=el('span','sr-only');
   clock.append(time,date,status);
   const remove=el('button','secondary remove','×');
   remove.type='button';remove.title=`Remove ${name(p.id)}`;remove.setAttribute('aria-label',remove.title);
   remove.disabled=participants.length===1;
   remove.onclick=()=>{participants=participants.filter(q=>q.id!==p.id);if(reference===p.id)reference=participants[0].id;syncReference();buildRows();save();render();renderSearch();};
   summary.append(title,clock,remove);
   const track=el('div','zone-track');
   const band=el('div','band');band.setAttribute('aria-hidden','true');
   band.onclick=e=>selectFromBand(e,band);
   const details=el('details','preferred');
   const head=el('summary','',`Preferred hours`);
   const hours=el('span','hours');
   head.append(hours);details.append(head);
   const fields=el('div','preferred-fields');
   const inputs={};
   for(const [field,label] of [['start','From'],['end','To']]){
     const l=el('label','',label);const input=el('input');input.type='time';input.step='60';input.value=p[field];input.setAttribute('aria-label',`${name(p.id)} preferred hours ${label.toLowerCase()}`);
     input.onchange=()=>{if(validTime(input.value)){p[field]=input.value;save();message();render();}};
     inputs[field]=input;l.append(input);fields.append(l);
   }
   const all=el('button','secondary','All day');all.type='button';all.onclick=()=>{p.start='00:00';p.end='00:00';inputs.start.value=p.start;inputs.end.value=p.end;save();render();};
   fields.append(all);details.append(fields);track.append(band,details);
   article.append(summary,track);$('zones').append(article);
   rows.set(p.id,{time,date,offset,band,hours,clock,status});
 }
 bandKey='';
}
function selectFromBand(event,band){
 if(!slots.length)return;
 const rect=band.getBoundingClientRect();
 const fraction=Math.max(0,Math.min(.999999,(event.clientX-rect.left)/rect.width));
 const index=Math.floor(fraction*slots.length);
 selectInstant(slots[index].start);
}
function createBand(node,states){
 node.replaceChildren(...states.map(available=>el('span',available?'cell available':'cell unavailable')));
 node.style.setProperty('--slots',String(states.length));
}
function markBand(node,index){
 node.style.setProperty('--selected',String(index));
 node.style.setProperty('--slots',String(slots.length));
}
function renderTicks(){
 const ticks=$('ticks');ticks.replaceChildren();
 const indexes=[0,Math.round(slots.length/4),Math.round(slots.length/2),Math.round(slots.length*.75),slots.length-1];
 for(const [n,i] of indexes.entries()) {
   const t=slots[i].start;
   const label=el('span','tick',displayTime(t,reference).replace(':00',''));
   label.style.left=n===4?'100%':`${i/slots.length*100}%`;
   if(n===0)label.classList.add('first');
   if(n===4)label.classList.add('last');
   ticks.append(label);
 }
}
function render(){
 syncInputs();
 const date=$('date').value;
 const dk=`${reference}|${date}`;
 if(slotKey!==dk){slots=daySlots(date,reference);slotKey=dk;bandKey='';renderTicks();}
 if(!slots.length)return;
 const index=selectedIndex();
 $('slot').max=String(slots.length-1);$('slot').value=String(index);
 $('slot').setAttribute('aria-valuetext',labelTime(slots[index].start,reference));
 const bk=dk+'|'+duration+'|'+JSON.stringify(participants);
 if(bandKey!==bk){
   const common=slots.map(s=>participants.every(p=>fits(p,s.start)));
   sharedStarts=slots.filter((s,i)=>common[i]);
   createBand($('shared-band'),common);
   for(const p of participants){
     const row=rows.get(p.id);
     createBand(row.band,slots.map(s=>fits(p,s.start,(s.end-s.start)/MINUTE)));
   }
   bandKey=bk;
 }
 let count=0;
 for(const p of participants){
   const row=rows.get(p.id);
   const preferred=fits(p,instant);
   if(preferred)count++;
   row.time.textContent=displayTime(instant,p.id);
   const local=dateTimeAt(instant,p.id).date;
   const delta=Math.round((Date.parse(local)-Date.parse(date))/86400000);
   row.date.textContent=displayDate(instant,p.id)+(delta?` (${delta>0?'+':'−'}${Math.abs(delta)}d)`:'');
   row.offset.textContent=`${offsetLabel(instant,p.id)}${p.id===localZone?' · Local':''}`;
   row.hours.textContent=p.start===p.end?'All day':`${p.start}–${p.end}`;
   row.clock.classList.toggle('outside',!preferred);
   row.clock.title=preferred?'Within preferred hours':'Outside preferred hours';
   row.status.textContent=preferred?'Within preferred hours':'Outside preferred hours';
   markBand(row.band,index);
 }
 markBand($('shared-band'),index);
 const match=$('match-status');match.textContent=`${count} / ${participants.length} available${sharedStarts.length?'':' · No shared starts today'}`;
 match.classList.toggle('all-match',count===participants.length);

 if($('new-year').open)renderMidnights();
}
function addZone(id){
 id=canonicalZone(id);
 if(!id||participants.some(p=>p.id===id)||participants.length>=MAX_ZONES)return false;
 participants.push(defaultParticipant(id));syncReference();buildRows();save();render();renderSearch();track('add_timezone');return true;
}
function renderSearch(){
 const q=$('zone-search').value;
 const matches=searchZones(q).filter(z=>!participants.some(p=>p.id===z.id)).slice(0,40);
 const box=$('zone-results');box.replaceChildren();
 if(participants.length>=MAX_ZONES){box.append(el('p','muted',`Maximum ${MAX_ZONES} time zones.`));return;}
 if(!matches.length){box.append(el('p','muted','No matching time zones.'));return;}
 for(const z of matches){
   const b=el('button','zone-option');b.type='button';b.append(el('span','',z.name),el('small','',z.id));
   b.onclick=()=>{if(addZone(z.id)){$('zone-search').value='';$('add-zone').open=false;message(`Added ${name(z.id)}.`);$('add-zone').querySelector('summary').focus();}};
   box.append(b);
 }
}
function renderMidnights(){
 const mk=reference+'|'+selectedYear+'|'+participants.map(p=>p.id).join(',');
 if(midnightKey===mk)return;midnightKey=mk;
 const data=participants.map(p=>({p,t:possibleInstants(`${selectedYear}-01-01`,'00:00',p.id)[0]})).filter(x=>Number.isFinite(x.t)).sort((a,b)=>a.t-b.t);
 const box=$('midnights');box.replaceChildren();
 box.append(el('p','countdown-caption',`Local midnight in ${name(reference)} time`));
 for(const {p,t} of data){
   const button=el('button','midnight-row');button.type='button';
   button.append(el('span','',name(p.id)),el('span','midnight-time',labelTime(t,reference)));
   button.onclick=()=>{if(selectInstant(t)){$('new-year').open=false;$('date').focus();}};
   box.append(button);
 }
}
function shareText(){
 return [`Proposed time · ${duration} min`,...participants.map(p=>`${name(p.id)}: ${labelTime(instant,p.id)} (${shortZone(instant,p.id)}, ${offsetLabel(instant,p.id)})`)].join('\n');
}
async function copyText(){
 const text=shareText();
 try{
   if(navigator.clipboard&&window.isSecureContext) await navigator.clipboard.writeText(text);
   else {const area=el('textarea');area.value=text;area.style.cssText='position:fixed;top:0;left:0;opacity:0';document.body.append(area);area.select();let ok=false;try{ok=document.execCommand('copy');}finally{area.remove();}if(!ok)throw Error();}
   message('Copied.');track('copy_time');
 }catch{message('Clipboard access unavailable. Use the calendar export instead.');}
}
function exportCalendar(){
 const uid=(globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`)+'@buildiful.com';
 const blob=new Blob([calendarEvent(instant,duration,shareText(),uid)],{type:'text/calendar;charset=utf-8'});
 const url=URL.createObjectURL(blob);const a=el('a');a.href=url;a.download='proposed-time.ics';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);message('Calendar file created.');track('export_calendar');
}
$('reference').onchange=()=>{reference=$('reference').value;save();message();render();};
$('date').onchange=()=>wallSelection($('date').value,$('time').value);
$('time').onchange=()=>wallSelection($('date').value,$('time').value);
$('occurrence').onchange=()=>selectInstant(Number($('occurrence').value));
$('duration').onchange=()=>{duration=Number($('duration').value);save();message();render();};
$('now').onclick=()=>selectInstant(Math.floor(Date.now()/MINUTE)*MINUTE);
for(const [id,d] of [['previous',-1],['next',1]]) $(id).onclick=()=>wallSelection(shiftDate($('date').value,d),$('time').value);
$('slot').oninput=()=>{const s=slots[Number($('slot').value)];if(s)selectInstant(s.start);};
$('shared-band').onclick=e=>selectFromBand(e,$('shared-band'));
$('find').onclick=()=>{
 const matches=sharedStarts;
 const best=matches.find(s=>s.start>=instant)||matches[0];
 if(best){selectInstant(best.start);track('find_time');}
 else message('No shared time on this date. Try another date or adjust preferred hours.');
};
$('copy').onclick=copyText;$('calendar').onclick=exportCalendar;
$('zone-search').oninput=renderSearch;
$('add-zone').addEventListener('toggle',()=>{if($('add-zone').open){renderSearch();$('zone-search').focus();}});
$('year').value=String(selectedYear);
$('year').onchange=()=>{const y=Number($('year').value);if(Number.isInteger(y)&&y>=2001&&y<=2099)selectedYear=y;else $('year').value=String(selectedYear);renderMidnights();};
$('new-year').addEventListener('toggle',()=>{if($('new-year').open){renderMidnights();track('new_year_view');}});
$('world-cities').onclick=()=>{
 let added=0;
 for(const id of worldZones) if(!participants.some(p=>p.id===id)&&participants.length<MAX_ZONES){participants.push(defaultParticipant(id));added++;}
 if(added){syncReference();buildRows();save();render();renderSearch();track('add_timezone');}
 const status=$('world-status');status.hidden=false;status.textContent=added?`Added ${added} cities.`:participants.length>=MAX_ZONES?'Time-zone limit reached.':'Cities already added.';
};
syncReference();buildRows();render();renderSearch();
