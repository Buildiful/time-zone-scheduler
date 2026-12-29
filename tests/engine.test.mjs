import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MINUTE,possibleInstants,dateTimeAt,daySlots,createAvailability,isPreferred,calendarEvent,offsetLabel} from '../js/engine.mjs';
const t=s=>Date.parse(s);
test('international date boundaries and fractional offsets',()=>{
 const a=t('2026-12-31T16:00:00Z');
 assert.deepEqual(dateTimeAt(a,'Asia/Hong_Kong'),{date:'2027-01-01',time:'00:00'});
 assert.deepEqual(dateTimeAt(a,'America/Los_Angeles'),{date:'2026-12-31',time:'08:00'});
 assert.deepEqual(dateTimeAt(a,'Asia/Kathmandu'),{date:'2026-12-31',time:'21:45'});
 assert.equal(offsetLabel(a,'Asia/Kathmandu'),'UTC+05:45');
});
test('skipped and repeated wall time',()=>{
 assert.deepEqual(possibleInstants('2026-03-08','02:30','America/New_York'),[]);
 assert.deepEqual(possibleInstants('2026-11-01','01:30','America/New_York'),[t('2026-11-01T05:30:00Z'),t('2026-11-01T06:30:00Z')]);
 assert.equal(daySlots('2026-03-08','America/New_York').length,46);
 assert.equal(daySlots('2026-11-01','America/New_York').length,50);
});
test('non-hour daylight saving shift',()=>{
 assert.equal(daySlots('2026-10-04','Australia/Lord_Howe').length,47);
 assert.equal(daySlots('2026-04-05','Australia/Lord_Howe').length,49);
});
test('normal day and invalid calendar date',()=>{
 assert.equal(daySlots('2026-12-31','Asia/Hong_Kong').length,48);
 assert.deepEqual(possibleInstants('2026-02-30','12:00','UTC'),[]);
});
test('availability covers complete duration, boundaries and overnight',()=>{
 const {fits}=createAvailability();
 assert.equal(fits('UTC','08:00','22:00',t('2026-12-31T21:30Z'),30),true);
 assert.equal(fits('UTC','08:00','22:00',t('2026-12-31T21:30Z'),31),false);
 assert.equal(fits('UTC','22:00','02:00',t('2026-12-31T23:45Z'),135),true);
 assert.equal(fits('UTC','22:00','02:00',t('2026-12-31T23:45Z'),136),false);
 assert.equal(isPreferred(0,'08:00','08:00'),true);
 assert.equal(fits('Asia/Kathmandu','08:00','09:00',t('2026-12-31T02:30Z'),45),true);
 assert.equal(fits('Asia/Kathmandu','08:00','09:00',t('2026-12-31T02:30Z'),46),false);
});
test('UTC iCalendar bounds and escaping',()=>{
 const a=t('2026-12-31T23:45Z');
 const ics=calendarEvent(a,30,'Hong Kong, London; Paris\nSecond line','test@buildiful.com',a);
 assert.match(ics,/DTSTART:20261231T234500Z\r\nDTEND:20270101T001500Z/);
 assert.ok(ics.includes('Hong Kong\\, London\\; Paris\\nSecond line'));
});
test('skipped civil day in Samoa and the preceding day',()=>{
 assert.equal(daySlots('2011-12-30','Pacific/Apia').length,0);
 assert.equal(daySlots('2011-12-29','Pacific/Apia').length,48);
});
