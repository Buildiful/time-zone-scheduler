// Browser-native time-zone calculations. All instants use Unix milliseconds.
export const MINUTE = 60000;
export const DAY = 86400000;
const formats = new Map();
const pad = n => String(n).padStart(2, '0');
export function canonicalZone(zone) {
  if(typeof zone!=='string'||!zone.trim()) return null;
  try { return new Intl.DateTimeFormat('en-US', {timeZone:zone}).resolvedOptions().timeZone; }
  catch { return null; }
}
function formatter(zone) {
  if (!formats.has(zone)) formats.set(zone,new Intl.DateTimeFormat('en-GB',{
    timeZone:zone, year:'numeric',month:'2-digit',day:'2-digit',
    hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'
  }));
  return formats.get(zone);
}
export function localParts(instant, zone) {
  const o = {};
  for (const {type,value} of formatter(zone).formatToParts(instant)) if(type!=='literal') o[type] = Number(value);
  return o;
}
export function localDate(p) { return `${p.year}-${pad(p.month)}-${pad(p.day)}`; }
export function localTime(p) { return `${pad(p.hour)}:${pad(p.minute)}`; }
export function dateTimeAt(instant,zone) { const p=localParts(instant,zone); return {date:localDate(p),time:localTime(p)}; }
function wallMillis(p) { return Date.UTC(p.year,p.month-1,p.day,p.hour||0,p.minute||0,p.second||0); }
export function shiftDate(date,days) {
  const [y,m,d] = date.split('-').map(Number);
  const t = new Date(Date.UTC(y,m-1,d+days));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth()+1)}-${pad(t.getUTCDate())}`;
}
export function offsetAt(instant,zone) {
  const t = Math.floor(instant/1000)*1000;
  return wallMillis(localParts(t,zone))-t;
}
// Returns zero instants for skipped wall times; two for repeated wall times.
export function possibleInstants(date,time,zone) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^\d{2}:\d{2}$/.test(time)||!canonicalZone(zone)) return [];
  const [year,month,day] = date.split('-').map(Number);
  const [hour,minute] = time.split(':').map(Number);
  if(year<1999||year>2100||month<1||month>12||day<1||day>31||hour>23||minute>59) return [];
  const nominal=wallMillis({year,month,day,hour,minute});
  const check=new Date(nominal);
  if(check.getUTCFullYear()!==year||check.getUTCMonth()+1!==month||check.getUTCDate()!==day) return [];
  const offsets=new Set();
  for(let h=-48;h<=48;h+=6) offsets.add(offsetAt(nominal+h*3600000,zone));
  return [...offsets].map(o=>nominal-o).filter(t=>{
    const p=dateTimeAt(t,zone);
    return p.date===date&&p.time===time;
  }).sort((a,b)=>a-b);
}
export function firstInstantOfDate(date,zone) {
  const midnight=possibleInstants(date,'00:00',zone);
  if(midnight.length) return midnight[0];
  // A few jurisdictions shift at midnight or have skipped an entire local date.
  const [year,month,day]=date.split('-').map(Number);
  const nominal=Date.UTC(year,month-1,day);
  const offsets=new Set();
  for(let h=-48;h<=48;h+=6) offsets.add(offsetAt(nominal+h*3600000,zone));
  for(let m=1;m<1440;m++) {
    const wall=String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
    const candidates=[...offsets].map(o=>nominal+m*MINUTE-o).filter(t=>{
      const p=dateTimeAt(t,zone);return p.date===date&&p.time===wall;
    }).sort((a,b)=>a-b);
    if(candidates.length) return candidates[0];
  }
  return null;
}
export function daySlots(date,zone,step=30) {
  const start=firstInstantOfDate(date,zone);
  if(start===null) return [];
  let end=null;
  for(let n=1;n<=3&&end===null;n++) end=firstInstantOfDate(shiftDate(date,n),zone);
  const slots=[];
  for(let t=start;end!==null&&t<end;t+=step*MINUTE) slots.push({start:t,end:Math.min(end,t+step*MINUTE)});
  return slots;
}
export function asMinutes(time) { const [h,m]=time.split(':').map(Number); return h*60+m; }
export function isPreferred(minute,start,end) {
  const a=asMinutes(start),b=asMinutes(end);
  return a===b|| (a<b ? minute>=a&&minute<b : minute>=a||minute<b);
}
export function createAvailability() {
  const cache = new Map();
  function minuteAt(t,zone) {
    let c=cache.get(zone);
    if(!c) { c=new Map(); cache.set(zone,c); }
    const k=Math.floor(t/MINUTE);
    if(!c.has(k)) {
      // Bound memory when changing dates repeatedly.
      if(c.size>18000) c.clear();
      const p=localParts(k*MINUTE,zone);
      c.set(k,p.hour*60+p.minute);
    }
    return c.get(k);
  }
  function fits(zone,start,end,instant,duration) {
    if(start===end) return true;
    for(let i=0;i<duration;i++) if(!isPreferred(minuteAt(instant+i*MINUTE,zone),start,end)) return false;
    return true;
  }
  return {fits};
}
export function displayTime(instant,zone) {
  return new Intl.DateTimeFormat('en-US',{timeZone:zone,hour:'numeric',minute:'2-digit',hour12:true}).format(instant);
}
export function displayDate(instant,zone,year=false) {
  return new Intl.DateTimeFormat('en-US',{timeZone:zone,weekday:'short',month:'short',day:'numeric',...(year?{year:'numeric'}:{})}).format(instant);
}
export function shortZone(instant,zone) {
  const p=new Intl.DateTimeFormat('en-US',{timeZone:zone,timeZoneName:'short',hour:'numeric'}).formatToParts(instant);
  return p.find(x=>x.type==='timeZoneName')?.value||zone;
}
export function offsetLabel(instant,zone) {
  const m=offsetAt(instant,zone)/MINUTE, abs=Math.abs(m);
  return m===0?'UTC':`UTC${m<0?'−':'+'}${pad(Math.floor(abs/60))}:${pad(Math.floor(abs%60))}`;
}
const icsDate = t=>new Date(t).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
function escapeICS(s) { return String(s).replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,'); }
function foldICS(line) {
  const enc=new TextEncoder(); let out='',count=0;
  for(const c of line) { const bytes=enc.encode(c).length; if(count+bytes>75){out+='\r\n ';count=1;}out+=c;count+=bytes; }
  return out;
}
export function calendarEvent(instant,duration,description,uid,created=Date.now()) {
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Buildiful//Time Zone Scheduler//EN','CALSCALE:GREGORIAN','BEGIN:VEVENT',
    'UID:'+uid,'DTSTAMP:'+icsDate(created),'DTSTART:'+icsDate(instant),'DTEND:'+icsDate(instant+duration*MINUTE),
    'SUMMARY:Proposed get-together','DESCRIPTION:'+escapeICS(description),'END:VEVENT','END:VCALENDAR'].map(foldICS).join('\r\n')+'\r\n';
}
