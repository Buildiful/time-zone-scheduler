import {canonicalZone} from './engine.mjs';
const popular = [
 ['UTC','Coordinated Universal Time','GMT Universal'],
 ['Pacific/Kiritimati','Kiritimati','Kiribati Line Islands'],
 ['Pacific/Auckland','Auckland','New Zealand Wellington'],
 ['Australia/Sydney','Sydney','Australia Melbourne Canberra'],
 ['Australia/Perth','Perth','Australia'],
 ['Asia/Tokyo','Tokyo','Japan'],
 ['Asia/Seoul','Seoul','South Korea'],
 ['Asia/Hong_Kong','Hong Kong','HKT'],
 ['Asia/Shanghai','Shanghai','China Beijing'],
 ['Asia/Singapore','Singapore','SGT'],
 ['Asia/Taipei','Taipei','Taiwan'],
 ['Asia/Manila','Manila','Philippines'],
 ['Asia/Bangkok','Bangkok','Thailand'],
 ['Asia/Kolkata','New Delhi','India Mumbai Kolkata IST'],
 ['Asia/Kathmandu','Kathmandu','Nepal'],
 ['Asia/Dubai','Dubai','United Arab Emirates'],
 ['Europe/Istanbul','Istanbul','Turkey'],
 ['Africa/Johannesburg','Johannesburg','South Africa'],
 ['Europe/Paris','Paris','France'],
 ['Europe/Berlin','Berlin','Germany'],
 ['Europe/London','London','United Kingdom UK GMT BST'],
 ['America/Sao_Paulo','São Paulo','Brazil Sao Paulo'],
 ['America/New_York','New York','Eastern US Boston Washington Miami EDT EST'],
 ['America/Toronto','Toronto','Canada Eastern'],
 ['America/Chicago','Chicago','Central US Dallas CST CDT'],
 ['America/Denver','Denver','Mountain US MST MDT'],
 ['America/Los_Angeles','Los Angeles','Pacific US San Francisco San Jose Seattle California PST PDT'],
 ['America/Vancouver','Vancouver','Canada Pacific'],
 ['Pacific/Honolulu','Honolulu','Hawaii'],
 ['America/Anchorage','Anchorage','Alaska']
];
const entries=new Map();
for(const [id,name,aliases] of popular) {
 const zone=canonicalZone(id); if(zone) entries.set(zone,{id:zone,name,search:`${id} ${zone} ${name} ${aliases}`});
}
let all=[];
try { all=Intl.supportedValuesOf('timeZone'); } catch {}
for(const id of all) {
 const zone=canonicalZone(id); if(!zone||entries.has(zone)) continue;
 const name=id.split('/').at(-1).replaceAll('_',' ');
 entries.set(zone,{id:zone,name,search:`${id} ${name} ${zone}`});
}
export const localZone=canonicalZone(Intl.DateTimeFormat().resolvedOptions().timeZone)||'UTC';
if(!entries.has(localZone)) entries.set(localZone,{id:localZone,name:localZone.split('/').at(-1).replaceAll('_',' '),search:localZone});
export function zoneName(id) { return entries.get(id)?.name || id.split('/').at(-1).replaceAll('_',' '); }
const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replaceAll('_',' ');
export function searchZones(query) {
 const terms=normalize(query.trim()).split(/\s+/).filter(Boolean);
 const matches=[...entries.values()].filter(x=>terms.every(t=>normalize(x.search).includes(t)));
 if(terms.length) matches.sort((a,b)=>Number(!normalize(a.name).startsWith(terms[0]))-Number(!normalize(b.name).startsWith(terms[0]))||a.name.localeCompare(b.name));
 return matches;
}
export const starterZones=[localZone,...['America/New_York','Europe/London','Asia/Hong_Kong'].map(canonicalZone)].filter(Boolean).filter((x,i,a)=>a.indexOf(x)===i);
export const worldZones=['Pacific/Kiritimati','Pacific/Auckland','Australia/Sydney','Asia/Tokyo','Asia/Hong_Kong','Asia/Kolkata','Europe/Paris','Europe/London','America/New_York','America/Los_Angeles','Pacific/Honolulu'].map(canonicalZone).filter(Boolean);
