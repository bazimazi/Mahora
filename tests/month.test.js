import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blank, add, analyze } from '../web/model.js';
import { chooseRange, visibleDates, monthView } from '../web/month.js';
import { useDates } from '../web/dates.js';
import { homeMonth } from '../web/views.js';

test('Today has one reachable date at both calendar limits and disables overflow', () => {
  const data = blank();
  try {
    for (const mode of ['us','gb','solar','fa']) {
      useDates(mode);
      for (const month of ['1900-01-01','9998-12-31']) {
        const html = homeMonth({data,month,today:month,stats:{}});
        const buttons = [...html.matchAll(/<button\b[^>]*>/g)].map(m=>m[0]);
        const stops = buttons.filter(s=>s.includes('tabindex="0"'));
        assert.equal(stops.length,1);
        assert.ok(stops[0].includes('value="'+month+'"') && !stops[0].includes('disabled'));
        assert.ok(stops[0].includes('aria-current="date"'));
        for (const name of ['prev','next']) {
          const button = buttons.find(s=>s.includes('data-do="'+name+'"'));
          assert.equal(button.includes('disabled'),(month==='1900-01-01')===(name==='prev'));
        }
        for (const button of buttons.filter(b=>b.includes('data-do="date"'))) {
          const date = button.match(/value="([^"]+)"/)[1];
          assert.equal(button.includes('disabled'),date<'1900-01-01' || date>'9998-12-31');
        }
      }
    }
  } finally { useDates('us'); }
});

test('Today distinguishes spotting alone from spotting with another answer', () => {
  const data = blank(), today = '2026-03-16';
  data.days[today] = {flow:'Spotting'};
  data.days['2026-03-15'] = {flow:'Spotting', pain:0, note:'PRIVATE-CALENDAR'};
  const html = homeMonth({data,today,month:today,stats:{}});
  assert.match(html,/class="date spotting today"/);
  assert.match(html,/class="date spotting marked"/);
  assert.match(html,/class="spotDay"/);
  assert.doesNotMatch(html,/PRIVATE-CALENDAR/);
  assert.doesNotMatch(homeMonth({data,today,month:'2026-01-01',stats:{}}),/class="spotDay"/);
});

test('range selection accepts either endpoint first, repeats, resets and bounds', () => {
  const today = '2024-03-02';
  const one = chooseRange({}, today, today);
  assert.deepEqual(one, { start: today });
  assert.deepEqual(chooseRange(one, today, today), one);
  const two = chooseRange(one, '2024-02-29', today);
  assert.deepEqual(two, { start:'2024-02-29', end:today });
  assert.deepEqual(chooseRange(two, '2024-01-01', today), { start:'2024-01-01', end:today });
  assert.equal(chooseRange(one,add(today,-365),today).end,today);
  for (const date of ['1899-12-31','2024-02-30','2024-03-03',add(today,-366)])
    assert.throws(() => chooseRange(one,date,today), /366/);
});

test('calendar moves the nearer end, uses the last for a tie and honors explicit changes',()=>{
  const today='2024-03-05', start='2024-02-27', end='2024-03-02';
  const range={start,end};
  const pick=(date,edge)=>chooseRange({...range,edge},date,today);
  assert.deepEqual(pick('2024-02-26'),{start:'2024-02-26',end});
  assert.deepEqual(pick(today),{start,end:today});
  assert.deepEqual(pick('2024-02-28'),{start:'2024-02-28',end});
  assert.deepEqual(pick('2024-02-29'),{start,end:'2024-02-29'});
  assert.deepEqual(pick('2024-03-01'),{start,end:'2024-03-01'});
  assert.deepEqual(pick('2024-02-28','end'),{start,end:'2024-02-28'});
  assert.deepEqual(pick('2024-03-01','start'),{start:'2024-03-01',end});
  assert.deepEqual(pick(end,'start'),{start:end});
  assert.deepEqual(pick(start,'end'),{start});
  assert.deepEqual(chooseRange({start,edge:'start'},end,today),{start:end});
  assert.throws(()=>pick(today,'start'),/last day/);
  assert.throws(()=>pick('2024-02-26','end'),/last day/);
  assert.throws(()=>pick('2022-01-01'),/366/);
});

test('calendar flow amounts follow dates across edits and hidden amounts stay out of the preview',()=>{
  const today='2024-03-03', data=blank();
  const amounts=new Map([['2024-02-29','Very heavy'],['2024-03-01','Medium']]);
  const original={start:'2024-02-29',end:today,amounts};
  const shorter=chooseRange(original,'2024-03-01',today);
  const view=marking=>monthView({data,selected:today,today,stats:analyze(data,today),filters:{marking}},'',()=> '');
  const html=view(shorter);
  assert.match(html,/Draft flow · Medium/);
  assert.doesNotMatch(html,/Draft flow · Very heavy/);
  assert.match(html,/1 of 3 days filled/);
  assert.match(view(chooseRange(shorter,'2024-02-29',today)),/2 of 4 days filled/);
  assert.equal(original.start,'2024-02-29');
  assert.deepEqual(data.days,{});
});

test('one continuous week across Nowruz and Gregorian leap months with all week starts', () => {
  try {
    for (const calendar of ['us','fa','solar']) {
      useDates(calendar);
      for (const [weekday, data] of [[6,{saturday:true}],[1,{monday:true}],[0,{}]]) {
        for (const d of ['1900-01-01','2024-02-29','2025-03-20','2025-03-21','2026-12-31']) {
          const month = visibleDates(d, data, false);
          const week = visibleDates(d, data, true);
          assert.equal(new Date(week.dates[0]).getUTCDay(),weekday);
          assert.ok(week.dates.includes(d));
          assert.equal(week.dates.length,7);
          assert.ok(week.dates.every(date => month.dates.includes(date)));
          assert.equal(month.dates.length % 7,0);
          assert.ok(month.dates.every((date,i)=>date === add(month.dates[0],i)));
          assert.equal(month.other(d),false);
        }
      }
    }
  } finally { useDates('us'); }
});

test('week excludes personal notes from the grid and agenda and separates unanswered from zero', () => {
  const today = '2025-03-20';
  const data = blank();
  data.days = {
    '2025-03-17': { flow:'Period', note:'<private>' },
    '2025-03-18': { flow:'Medium', symptoms:[], pain:0, impact:[] },
    '2025-03-19': { flow:'Spotting' },
    '2025-03-20': { mood:'Good', pain:7, symptoms:['Cramps'], impact:['Sleep'] },
  };
  const stats = analyze(data,today);
  for (const layer of ['pain','symptoms','impact']) {
    const html = monthView({data, today, stats, selected:today, filters:{weekView:true,layer}},'',()=>'');
    assert.doesNotMatch(html,/private/);
    assert.equal(html.match(/data-score="/g).length,2);
    assert.ok(html.includes('data-score="0"'));
    assert.ok(html.includes('period begins'));
    assert.ok(html.includes('period ends'));
    assert.equal(html.match(/tabindex="0"/g).length,1);
  }
  const html = monthView({data,today,stats,selected:'2025-03-17',filters:{}},'',()=>'');
  assert.match(html,/&lt;private&gt;/);
  assert.doesNotMatch(html,/<private>/);
  assert.match(html,/spotMark/);
  assert.match(html,/class="amount"/);
});

