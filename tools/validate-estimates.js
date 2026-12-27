// Offline engineering check. No journal access, files, network or personal identifiers.
// Each sequence is one person's ordered intervals in days. Null is an
// explicitly unknown interval or a break in comparable history.
import { pathToFileURL } from 'node:url';
import { diff, estimateAtStart } from '../web/model.js';

function median(values) {
  if (!values.length) return null;
  const a=[...values].sort((a,b)=>a-b);
  return (a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2;
}

export function* holdouts(sequence) {
  if (!Array.isArray(sequence)) throw Error('Expected an ordered sequence');
  let prior=[], gap=false;
  for (const actual of sequence) {
    if (actual===null) {prior=[];gap=true;continue;}
    if (!Number.isSafeInteger(actual) || actual<=0) throw Error('Expected positive day counts or null');
    const start='2000-01-01'; // Relative dates suffice. Do not collect calendar dates.
    const {window,withheld}=estimateAtStart(start,prior);
    const recent=prior.slice(-6);
    const spread=recent.length>=2 ? Math.max(...recent)-Math.min(...recent) : null;
    const metrics=window ? {
      error:Math.abs(window.center-actual),
      width:diff(window.to,window.from)+1,
      covered:actual>=diff(window.from,start) && actual<=diff(window.to,start),
      lastError:Math.abs(prior.at(-1)-actual),
      medianError:Math.abs(Math.round(median(prior))-actual),
    } : {};
    yield {history:prior.length,spread,gap,withheld,...metrics};
    prior.push(actual);
  }
}

function summarize(rows,minimumParticipants) {
  const scored=rows.filter(r=>!r.withheld);
  const participants=new Set(rows.map(r=>r.participant)).size;
  const byParticipant=new Map();
  for (const row of scored) {
    if (!byParticipant.has(row.participant)) byParticipant.set(row.participant,[]);
    byParticipant.get(row.participant).push(row);
  }
  // A long sequence should never satisfy a minimum group size by itself.
  if (participants<minimumParticipants ||
      (byParticipant.size>0 && byParticipant.size<minimumParticipants)) return {suppressed:true};
  const histories=[...byParticipant.values()];
  const mid=key=>median(scored.map(r=>r[key]));
  return {
    participants,scoredParticipants:histories.length,
    meanParticipantCoverage:histories.length
      ? histories.reduce((sum,h)=>sum+h.filter(r=>r.covered).length/h.length,0)/histories.length : null,
    medianParticipantErrorDays:median(histories.map(h=>median(h.map(r=>r.error)))),
    targets:rows.length, scored:scored.length,
    withheldHistory:rows.filter(r=>r.withheld==='history').length,
    withheldVariation:rows.filter(r=>r.withheld==='variation').length,
    abstention:rows.length ? 1-scored.length/rows.length : null,
    coverage:scored.length ? scored.filter(r=>r.covered).length/scored.length : null,
    medianWidthDays:mid('width'),medianAbsoluteErrorDays:mid('error'),
    lastIntervalErrorDays:mid('lastError'),personalMedianErrorDays:mid('medianError')
  };
}

export function evaluate(sequences,{minimumParticipants=1}={}) {
  if (!Number.isSafeInteger(minimumParticipants) || minimumParticipants<1)
    throw Error('Expected a positive minimum participant count');
  const groups=new Map();
  let participant=0;
  for (const sequence of sequences) {
    participant++;
    for (const sample of holdouts(sequence)) {
      const row={...sample,participant};
      const history=row.history<1?'0':row.history<3?'1–2':row.history<6?'3–5':'6+';
      const spread=row.spread===null?'unknown':row.spread<=7?'0–7':row.spread<=14?'8–14':'15+';
      for (const key of ['overall','history '+history,'spread '+spread,row.gap?'after gap':'before any gap']) {
        if (!groups.has(key)) groups.set(key,[]);
        groups.get(key).push(row);
      }
    }
  }
  return Object.fromEntries([...groups].map(([key,rows])=>[key,summarize(rows,minimumParticipants)]));
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  // Fixed examples exercise the scorer, never stand in for observed outcomes.
  const examples=[
    [28,28,28,28,28,28,28,28],
    [31,27,30,27,32,28,29,30],
    [24,42,30,27,28,28,28,29,29],
    [28,30,null,27,28,29,29],
    [28,28,61,28,null,31,31,30],
  ];
  console.log(JSON.stringify({source:'synthetic fixtures only',...evaluate(examples)},null,2));
}
