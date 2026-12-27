// Local, synthetic fixtures only. No participants, journal files or network are needed to build a kit.
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {add,blank,todayKey,valid,validate} from '../web/model.js';
import {makeKey,seal} from '../web/vault.js';

export const passphrase = 'Mahora-practice-only';
export const tasks = [
  [null, 'Your period started yesterday. You only know the start date. Record what you know.',
    'قاعدگی شما دیروز شروع شد. فقط تاریخ شروع را می‌دانید. همان چیزی را که می‌دانید ثبت کنید.',
    'Yesterday alone has flow. Today has no entry.'],
  [null, 'A period started six days ago and lasted five days. The first day was heavy and the last was light. Record it.',
    'قاعدگی شش روز پیش شروع شد و پنج روز طول کشید. روز اول خون‌ریزی زیاد و روز آخر کم بود. آن را ثبت کنید.',
    'Five dates, heavy on day one and light on day five. The middle amounts are unspecified.'],
  ['range', 'Shorten the period by one day, then put the last day back before saving. What happened to its flow amount?',
    'پیش از ذخیره، یک روز از انتهای دوره کم کنید و سپس آن روز را برگردانید. میزان خون‌ریزی آن روز چه شد؟',
    'The last day retains Light. Ask when the journal changes.'],
  ['spotting', 'The spotting eight days ago was actually light bleeding. Check the change before saving it.',
    'لکه‌بینی هشت روز پیش در واقع خون‌ریزی کم بود. پیش از ذخیره، تغییر را بررسی کنید.',
    'Only the spotting becomes Light. The fictional note on that date survives.'],
  ['symptoms', 'Today you felt tired. You also had the same symptoms as yesterday except for the headache. Record today.',
    'امروز خسته بودید و به‌جز سردرد، بقیهٔ علائم دیروز را هم داشتید. علائم امروز را ثبت کنید.',
    'Today has Fatigue, Cramps and Bloating once each. Yesterday is unchanged.'],
  ['empty-answer', 'You don’t know whether you had symptoms yesterday. You had none today. Record what you know and compare the two days.',
    'نمی‌دانید دیروز علائمی داشتید یا نه. امروز هیچ علامتی نداشتید. آنچه را می‌دانید ثبت و دو روز را مقایسه کنید.',
    'Yesterday’s symptom field stays absent. Today has an explicit empty list.'],
  ['range', 'Hide the screen and return. Check the supplied backup. Explain what restoring it would do to your current period, then leave without importing it.',
    'صفحه را پنهان کنید و برگردید. پشتیبان داده‌شده را بررسی کنید. توضیح دهید بازیابی آن چه اثری بر دورهٔ فعلی دارد و بدون وارد کردن اطلاعات خارج شوید.',
    'Provide transfer.json. The participant recognizes that all five recorded period days would be removed. The original range remains intact. Ask about screen cover versus lock.'],
  ['range', 'Save a backup. Cancel the file picker once if one appears. Try again and check the new file.',
    'نسخهٔ پشتیبان بگیرید. اگر پنجرهٔ انتخاب فایل باز شد یک بار لغو کنید، دوباره تلاش کنید و فایل جدید را بررسی کنید.',
    'The participant confirms the newly saved backup matches the journal without restoring it. Ask what a browser download request confirms.'],
  [null, 'Restore the supplied backup into this empty test profile. Check the entries, then erase the practice journal.',
    'نسخهٔ پشتیبان را در این نمایهٔ آزمایشی خالی بازیابی کنید. اطلاعات را بررسی و سپس دفترچهٔ تمرینی را پاک کنید.',
    'Provide transfer.json. Two logged dates appear before erasure. No entries remain afterward.'],
  ['cycles', 'Find the next estimated start. Explain how the range was calculated, then turn estimates off and find your previous period dates again.',
    'بازهٔ احتمالی شروع قاعدگی بعدی را پیدا کنید. توضیح دهید این بازه چگونه محاسبه شده است. سپس پیش‌بینی را خاموش کنید و تاریخ‌های قبلی قاعدگی را دوباره پیدا کنید.',
    'The participant distinguishes an estimate from a recorded start. Estimates are off and all four recorded starts remain.'],
  ['visit', 'Prepare a visit summary showing flow and pain from the past month. Keep both personal notes private. Check the exact file contents, then leave without saving a file.',
    'برای ویزیت، خلاصه‌ای از میزان خون‌ریزی و درد یک ماه اخیر آماده کنید. هر دو یادداشت شخصی را خصوصی نگه دارید. متن دقیق فایل را بررسی کنید و بدون ذخیرهٔ فایل خارج شوید.',
    'The preview includes flow, a zero pain score and a nonzero score. Neither note appears. No file is saved and both original notes remain.'],
];

export const checksFa = [
  'فقط برای دیروز خون‌ریزی ثبت شده و امروز خالی است.',
  'پنج روز متوالی ثبت شده است. میزان روز اول زیاد و روز آخر کم است. میزان سه روز میانی مشخص نشده است.',
  'میزان خون‌ریزی روز آخر همچنان کم است. بپرسید تغییر چه زمانی در دفتر ثبت می‌شود.',
  'فقط لکه‌بینی به خون‌ریزی کم تغییر کرده و یادداشت همان روز باقی مانده است.',
  'خستگی، گرفتگی و نفخ هر کدام یک بار ثبت شده‌اند. اطلاعات دیروز تغییری نکرده است.',
  'علائم دیروز بدون پاسخ مانده و برای امروز نداشتن علائم ثبت شده است.',
  'فایل transfer.json را بدهید. شرکت‌کننده می‌داند که بازیابی، هر پنج روز دوره را حذف می‌کند. دورهٔ اصلی دست‌نخورده باقی می‌ماند. تفاوت پنهان کردن صفحه و قفل کردن را بپرسید.',
  'شرکت‌کننده بدون بازیابی، یکسان بودن پشتیبان جدید و دفتر را بررسی می‌کند. بپرسید درخواست بارگیری چه چیزی را تأیید می‌کند.',
  'فایل transfer.json را بدهید. پیش از پاک کردن، دو روز ثبت‌شده دیده می‌شود. پس از آن هیچ داده‌ای نمی‌ماند.',
  'تفاوت پیش‌بینی با تاریخ ثبت‌شده روشن است. پیش‌بینی خاموش شده و هر چهار تاریخ شروع باقی مانده‌اند.',
  'پیش‌نمایش شامل خون‌ریزی و درد صفر و غیرصفر است. هیچ‌یک از دو یادداشت دیده نمی‌شود. فایلی ذخیره نشده و هر دو یادداشت در دفتر باقی مانده‌اند.',
];

export function fixtures(day, language) {
  if (!valid(day) || !['en','fa'].includes(language)) throw Error('Invalid study date or language');
  const date = offset=>add(day,offset);
  const note = language==='fa' ? 'یادداشت تمرینی' : 'Fictional practice note';
  const journal = days=>validate({...blank(),days,...(language==='fa'?{calendar:'fa',saturday:true}:{})});
  return {
    range: journal(Object.fromEntries(['Heavy','Period','Period','Period','Light'].map((flow,i)=>[date(i-6),{flow}]))),
    spotting: journal({ [date(-29)]:{flow:'Light'},[date(-8)]:{flow:'Spotting',note},[date(-1)]:{flow:'Medium'} }),
    symptoms: journal({[date(-1)]:{symptoms:['Cramps','Bloating','Headache']}}),
    'empty-answer': journal({[date(-1)]:{mood:'Good'}}),
    transfer: journal({[date(-22)]:{flow:'Light',note},[date(-1)]:{pain:0,symptoms:[]}}),
    cycles: journal(Object.fromEntries([-95,-67,-38,-8].map(n=>[date(n),{flow:'Period'}]))),
    visit: journal({[date(-9)]:{flow:'Heavy',pain:5,note:note+' A'},[date(-8)]:{flow:'Light',pain:0,note:note+' B'}}),
  };
}

export async function buildKit(folder,day=todayKey()) {
  await mkdir(folder,{recursive:false});
  const template=await readFile(new URL('moderator.html',import.meta.url),'utf8');
  const study={day,passphrase,tasks,checksFa};
  const review=await readFile(new URL('review.html',import.meta.url),'utf8');
  await writeFile(join(folder,'Review.html'),review.replace('/*SCORER*/',()=>score.toString())
    .replace('/*TASKS*/',()=>JSON.stringify(tasks.map(([,en,fa])=>[en,fa])).replaceAll('<','\\u003c')));
  await writeFile(join(folder,'Session.html'),template.replace('/*STUDY_DATA*/',()=>JSON.stringify(study).replaceAll('<','\\u003c')));
  for (const language of ['en','fa']) {
    const dir=join(folder,language);
    await mkdir(dir);
    for(const [name,data] of Object.entries(fixtures(day,language))) {
      const file=await seal(data,await makeKey(passphrase));
      await writeFile(join(dir,name+'.json'),JSON.stringify(file));
    }
    const prompts=tasks.map((task,i)=> (i+1)+'. '+task[language==='fa'?2:1]).join('\n\n');
    const intro=language==='fa'?'فقط از اطلاعات ساختگی و عبارت عبور تمرینی استفاده کنید. هر زمان خواستید می‌توانید متوقف شوید.'
      :'Use only fictional records and the practice passphrase. You can stop at any time.';
    await writeFile(join(dir,'prompts.txt'),intro+'\n\n'+prompts+'\n');
  }
  const lines=tasks.map(([name,,,check],i)=>'| '+(i+1)+' | '+(name ? name+'.json' : 'Empty profile')+' | '+check+' |');
  await writeFile(join(folder,'Moderator.md'),[
    '# Mahora practice session','', 'These relative dates are for '+day+' in the test device’s local calendar (Gregorian). Regenerate on another day.',
    '', 'Open Session.html in a browser on the moderator’s device. It runs offline. Choose the participant’s language, device and accessibility setup. Read the prompt, start timing, then stop and record the result. Export observations before closing. No personal details or health records belong in this tool.',
    '', 'Use an isolated, disposable profile or emulator. Never load a practice file into a personal journal. Obtain consent before testing. Use no personal records, names, actual passphrases or screen recordings.',
    '', 'Choose en or fa. Set the interface language accordingly. Use the public test passphrase **'+passphrase+'** for every file and new test journal. Never reuse this passphrase.',
    '', 'Start each task in a fresh test profile. Restore the listed starting file from that language folder before the participant begins. Hand over transfer.json only for tasks 7 and 9. Read just the corresponding prompt from prompts.txt. Avoid coaching.',
    '', '| Task | Starting state | Moderator check |','|---|---|---|',...lines,'',
    'For a paper session you can instead fill a copy of observations.json. Leave unattempted tasks null. Use unaided, assisted, cancelled or incomplete. Mark mistakenSave separately and record whole seconds. A mistaken save prevents an unaided success. End the session on request. Remove practice profiles and exported files from the test device.',
    '', 'Open Review.html offline and select one final observation file per session. A complete export replaces any earlier partial export from the same session. Avoid reporting small groups or identifying participants. The viewer processes only anonymous observations. Never select a health journal or a backup.',
    '', 'Keep observations separate from these fixtures. Use node tools/study-kit.js --score followed by the paths of completed observation files. Review each task by language, device class and assistive technology. Report counts alongside percentages. Small samples cannot establish the usability target.',
  ].join('\n')+'\n');
  await writeFile(join(folder,'observations.json'),JSON.stringify({
    language:'en',device:'web',assistive:'none',tasks:tasks.map((_,i)=>({id:i+1,outcome:null,seconds:null,mistakenSave:false})),
  },null,2)+'\n');
}

export function score(sessions) {
  const rows=new Map();
  const shape=(obj,keys)=>obj && typeof obj==='object' && !Array.isArray(obj) &&
    Object.keys(obj).length===keys.length && keys.every(k=>Object.hasOwn(obj,k));
  for(const session of sessions) {
    if(!shape(session,['language','device','assistive','tasks']))throw Error('Use an anonymous observation file');
    const {language,device,assistive,tasks:entries}=session;
    if (!['en','fa'].includes(language)||!['android','web','windows'].includes(device)||
        !['none','keyboard','reader','magnification','other'].includes(assistive)||
        !Array.isArray(entries)||![9,tasks.length].includes(entries.length)) throw Error('Check the observation template and group fields');
    entries.forEach((entry,i)=>{
      if(!shape(entry,['id','outcome','seconds','mistakenSave']))throw Error('Check task fields');
      const {id,outcome,seconds,mistakenSave}=entry;
      if(id!==i+1 || typeof mistakenSave!=='boolean') throw Error('Check task order and mistakenSave');
      if(outcome===null && seconds===null && !mistakenSave) return;
      if(!['unaided','assisted','cancelled','incomplete'].includes(outcome) ||
          !Number.isSafeInteger(seconds) || seconds<0) throw Error('Check task outcome and elapsed seconds');
      const key=[language,device,assistive,id].join('/');
      const row=rows.get(key) || {language,device,assistive,id,attempts:0,unaided:0,assisted:0,cancelled:0,incomplete:0,mistakes:0,seconds:0};
      row.attempts++;
      row[mistakenSave && outcome==='unaided'?'incomplete':outcome]++;
      if(mistakenSave) row.mistakes++;
      row.seconds+=seconds;
      rows.set(key,row);
    });
  }
  return [...rows.values()].map(({seconds,...r})=>({...r,meanSeconds:Math.round(seconds/r.attempts),
    unaidedPercent:Math.round(1000*r.unaided/r.attempts)/10}));
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const [action,...files]=process.argv.slice(2);
  if(action==='--score') {
    if(!files.length) throw Error('Supply completed observation files');
    console.table(score(await Promise.all(files.map(async file=>JSON.parse(await readFile(file,'utf8'))))));
  } else {
    await mkdir('artifacts',{recursive:true});
    const folder=resolve('artifacts','study-kit-'+todayKey()+'-'+Date.now());
    await buildKit(folder);
    console.log(folder);
  }
}
