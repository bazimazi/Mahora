// Run against the local server with the optional playwright-core and axe-core packages.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {blank,add,todayKey} from '../web/model.js';
import {makeKey,seal} from '../web/vault.js';

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const axePath=process.env.AXE_PATH || require.resolve('axe-core/axe.min.js');
const sizes=[[320,568],[360,740],[390,844],[768,470],[851,740],[1024,768],[1360,940]];
const browser=await chromium.launch({channel:process.env.BROWSER || 'chrome'});
const failures=[];

function journal() {
  const local=blank(), now=todayKey();
  let day=add(now,-21);
  for (const length of [28,32,28,26,30,31,29,25,29,32,30,28,29]) {
    local.days[day]={flow:'Medium',note:'Synthetic note'};
    day=add(day,-length);
  }
  for (let i=0;i<365;i++) {
    const date=add(now,-i);
    if(i%5!==3) local.days[date]={...local.days[date],pain:i%7,
      symptoms:i%6===0?['Cramps','Headache']:i%3===1?['Bloating']:[]};
    if(i%4!==3) local.days[date]={...local.days[date],mood:'Low',
      impact:i===0?['Work or school','Sleep','Social plans']:i%2===0?[]:
        i%7===1?['Exercise','Household tasks','Caring for others']:['Sleep']};
  }
  local.days[add(now,-2)].symptoms=['Cramps','Bloating','Fatigue','Tender breasts','Headache'];
  return local;
}

// Check the foreground surface. Background controls are inert while a dialog is open.
async function inspectLayout() {
  await document.fonts.ready;
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  const base=document.querySelector('dialog[open]') || document.body;
  const report=await window.axe.run(base,{runOnly:{type:'tag',
    values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});
  const issues=report.violations.map(v=>[v.id,v.nodes.length,v.nodes[0].target,v.nodes[0].failureSummary]);
  const containers='header .wrap,nav,.heading,.monthTools,.monthCard,.monthCard .row,.entryActions,'+
    '.body,.entryContent,.modalhead,.end,.chartPanel,.journal,.journalSort,.hero,.checkin,.monthLayout,footer,main,'+
    '.pastTarget,.pastDays,.pastTools,.pastRow,.entryWeekNav,.entryStrip,.readingKey,.advanceDay,'+
    '.cycleOverview,.lengthChart,.lengthBars,.lengthBar,.lengthDetail,.periodHistory,.chartChoice,'+
    '.shortcutTile,.shortcutTiles,.shortcutPresets,.checkinLinks,.quick,.quickrow,.todayLink,.recordNav,.journalLine,.recordListLink,'+
    '.topicBar,.guideProgress,.reuseTarget,.reuseList,.reuseAnswer,.entryFields,.entryNav,.entryShortcuts,.editingDate,'+
    '.symptomTools,.symptomScopes,.symptomBatch,#symptoms .entryChoice,.filteredAnswers,'+
    '.periodCalendar,.periodGrid,.periodShortcuts,.periodHint,.periodDetails,.bounds,#periodLengths,.manualDates,'+
    '.fileSummary,.fileHelp,.reviewBar,.report,#fileStatus,#toast,.saveConfirmation,.dataGuide,.storageBlock,.storageTop,.journalSize,.storageHelp,'+
    '.backupCoverage,.backupSettings,.fileChoice,.eraseOptions,.restoreWarning,.recoveryInfo,.recoveryAction,#recoveryStatus';
  const overflow=[base,...base.querySelectorAll(containers)]
    .filter(el=>el.clientWidth && el.scrollWidth>el.clientWidth+1 && el.checkVisibility())
    .map(el=>el.className || el.id || el.tagName);
  const controls='header button,nav button,footer button,.heading button,.modalhead .tool,.calendarMode button,'+
    '.monthCard .arrows button,.monthTitle,#monthLayer,.expandDates,#symptoms button,.symptomSearch input,.pastAll,.pastItem,.advanceDay,'+
    '.lengthBar,.lengthDetail,.chartChoice,.shortcutTile,.shortcutPresets button,.todayLink,.editShortcuts,.quickrow,.recordNav button,.openCalendar,'+
    '.topicBar button,.reuseAnswer,.reuseBack,#entry.picking .entryNav button,#entry .editingDate,'+
    '#entry.picking .entryModes button,.entryShortcuts button,#entry .end button,.reviewScope button,.answerUndo,'+
    '#period button:not(.periodGrid button),#periodExit button,.manualDates summary,.amountDay button,'+
    '#backup .end button,#preview .end button,#restore .end button,#toast button,.saveConfirmation button,.dataGuide summary,'+
    '.backupCoverage button,.backupSettings summary,.eraseOptions button,.fileChoice,.recoveryAction';
  const small=[...base.querySelectorAll(controls)]
    .filter(el=>el.offsetWidth && el.checkVisibility() && (el.offsetWidth<44 || el.offsetHeight<44))
    .map(el=>[el.dataset.do || el.id || el.className,el.offsetWidth,el.offsetHeight]);
  for(const el of base.querySelectorAll('#entry .recoveryAction,#recoveryStatus:not(:empty)')){
    const r=el.getBoundingClientRect();
    if(r.top<0 || r.bottom>innerHeight+1 || !el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))
      overflow.push('Hidden recovery action or status');
  }
  // A full-screen editor can hide the page with a solid backdrop. Never
  // substitute that backdrop behind a smaller sheet or the screen cover.
  const surfaces=[];
  if(base.matches('dialog[open]:not(#screenCover)')) {
    const rect=base.getBoundingClientRect();
    const sheet=getComputedStyle(base), backdrop=getComputedStyle(base,'::backdrop');
    const full=rect.width===innerWidth && rect.height===innerHeight && sheet.borderRadius==='0px';
    if(full && (backdrop.backdropFilter!=='none' || sheet.boxShadow!=='none'))
      surfaces.push('Full-screen editor still renders effects behind it');
    if(!full && backdrop.backdropFilter==='none')
      surfaces.push('Smaller dialog lost its dimmed, blurred backdrop');
  }
  return {issues,overflow,small,surfaces};
}

try {
  for(const lang of ['en','fa']) {
    // Only the isolated test context relaxes CSP to inject the local accessibility checker.
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,bypassCSP:true});
    page.on('pageerror',error=>failures.push({lang,error:error.message}));
    await page.goto('http://127.0.0.1:4173/');
    const pass='Synthetic-nav-test';
    await page.evaluate(async ({local,lang,pass})=>{
      await navigator.serviceWorker.ready;
      localStorage.setItem('mahora-language',lang);
      if(lang==='fa'){local.calendar='fa';local.saturday=true;}
      const {seal,makeKey}=await import('./vault.js');
      localStorage.setItem('mahora-v1',JSON.stringify(await seal(local,await makeKey(pass))));
    },{local:journal(),lang,pass});
    await page.context().setOffline(true);
    await page.reload();
    const tap=selector=>page.tap(selector);
    await page.fill('#unlock input',pass);
    await tap('#unlock .primary');
    await page.waitForSelector('.hero');
    await page.addScriptTag({path:axePath});
    let count=0;
    const check=async screen=>{
      for(const [width,height] of sizes) {
        await page.setViewportSize({width,height});
        await page.evaluate(()=>{document.activeElement?.blur();window.scrollTo(0,0);});
        const result=await page.evaluate(inspectLayout);
        if(Object.values(result).some(list=>list.length)) failures.push({lang,screen,width,height,...result});
        count++;
      }
    };
    await check('Today');
    await tap('header [data-do=settings]');
    await tap('.storageRow');
    await check('App storage');
    await tap('.dataGuide summary');
    await check('Data privacy guide');
    await tap('#appStorage .modalhead button');
    await tap('.dataPrefs summary');
    await tap('.dataPrefs [data-do=backup]');
    await check('Export backup');
    await page.fill('#backup [name=password]',pass);
    await page.fill('#backup [name=repeat]',pass);
    const [backup]=await Promise.all([page.waitForEvent('download'),tap('#backup .primary')]);
    await page.waitForSelector('#toast [data-do=restore]');
    await check('Backup download');
    await tap('#toast [data-do=restore]');
    await check('Check backup');
    const review=async file=>{
      await page.setInputFiles('#restore [name=file]',file);
      await page.fill('#restore [name=password]',pass);
      await tap('#restore .primary');
      await page.waitForSelector('.backupCoverage');
    };
    await review(await backup.path());
    await check('Matching backup');
    await tap('#backupReview .secondary');
    await tap('header [data-do=settings]');
    await tap('.dataPrefs summary');
    await tap('.dataPrefs [data-do=erase]');
    await check('Erase options');
    await tap('#erase [data-do=checkBeforeErase]');
    const other={...blank(),usual:28,todayTopics:[],estimates:false};
    await review({name:'empty.json',mimeType:'application/json',
      buffer:Buffer.from(JSON.stringify(await seal(other,await makeKey(pass))))});
    await tap('.backupSettings summary');
    await check('Missing answers and different settings');
    await tap('[data-do=reviewRestore]');
    await tap('#applyRestore .backupSettings summary');
    await check('Full restore settings');
    await tap('#applyRestore .modalhead button');
    for(const name of ['Calendar','Insights','Journal','Today']) {
      await tap('nav [value='+name+']');
      if(name!=='Today') await check(name);
      if(name==='Journal') {
        await tap('[data-do=filterJournal]');
        await page.selectOption('#journalFilters [name=pain]','2');
        await tap('#journalFilters .primary');
        await tap('.journalLine:nth-of-type(2) .openCalendar');
        await check('Calendar from Journal');
        await tap('.recordListLink');
      }
      if(name==='Insights') {
        await tap('[data-do=report]');
        await tap('#summary .primary');
        await Promise.all([page.waitForEvent('download'),tap('[data-do=saveReport]')]);
        await check('Visit summary download');
        await tap('#preview .modalhead button');
        await tap('.cycleRecords summary');
        await tap('.lengthBar:nth-child(2)');
        await check('Recent cycle lengths');
      }
    }
    await tap('[data-do=log]');
    await check('Entry');
    await page.setViewportSize({width:390,height:844});
    await tap('.entryStrip button:nth-last-child(4)');
    await tap('.pastOpen');
    await check('Past answers');
    await tap('.pastAll');
    await check('Selected answers');
    await page.setViewportSize({width:390,height:844});
    await tap('#pastAnswers .secondary');
    await tap('.entryNav [value=pain]');
    await tap('.entryStrip button:nth-last-child(2)');
    await tap('#pain [value="9"]');
    await page.waitForSelector('.advanceDay');
    await check('Save and open');
    await tap('.pickAgain');
    await check('Changed topics');
    await tap('.reviewEntryButton');
    await check('Changes only');
    await tap('.reviewScope [value=all]');
    await check('All answers');
    await tap('#checkEntry .end .secondary');
    await tap('.entryNav [value=pain]');
    await tap('.topicHistory');
    await check('Restore pain');
    await tap('.reuseBack');
    await page.setViewportSize({width:390,height:844});
    await tap('.topicUndo');
    await tap('.pickAgain');
    await tap('.entryModes [value=steps]');
    await tap('.entryNav [value=pain]');
    await check('Guided answer history');
    await page.setViewportSize({width:390,height:844});
    await tap('.entryModes [value=simple]');
    await tap('.entryStrip [aria-current=date]');
    await tap('.entryNav [value=symptoms]');
    await check('Symptoms');
    await tap('.topicHistory');
    await check('Previous symptom combinations');
    await tap('.reuseBack');
    await tap('.symptomScopes [value=recent]');
    await check('Repeat symptoms');
    await tap('.symptomBatch[value=add]');
    await check('Added symptoms');
    await tap('.symptomScopes [value=selected]');
    await check('Selected symptoms');
    await tap('.symptomBatch[value=clear]');
    await check('Cleared selection');
    await tap('.symptomBatch[value=undo]');
    await page.fill('.symptomSearch input','tired');
    await check('Symptom matches');
    await tap('.symptomScopes [value=all]');
    await tap('.reviewEntryButton');
    await tap('.answerUndo[value=symptoms]');
    await tap('#checkEntry .end .secondary');
    await tap('.modalhead button');
    await tap('header [data-do=settings]');
    await check('Settings');
    await tap('.modalhead button');
    await tap('nav [value=Calendar]');
    await tap('[data-do=markPeriod]');
    await tap('.monthGrid .today');
    await tap('nav [value=Today]');
    await page.waitForSelector('#leaveMark');
    await check('Leave Calendar');
    await tap('#leaveMark .secondary');
    await page.evaluate(()=>localStorage.removeItem('mahora-v1'));
    await page.reload();
    await page.waitForSelector('.startCard');
    await page.addScriptTag({path:axePath});
    await check('First use');
    await tap('.startDates [data-do=period]');
    await check('Period dates');
    await tap('[data-boundary=prev]');
    await tap('.periodGrid button:not(.outside)');
    await tap('.periodCount');
    await check('Period duration');
    await tap('[data-boundary=length-5]');
    await tap('.flowDaysOpen');
    await check('Flow amounts');
    await tap('.amountDay [value=Heavy]');
    await tap('#flowDays .primary');
    await tap('[data-boundary=undo]');
    await tap('[data-boundary=redo]');
    await check('Adjusted dates');
    await tap('.manualDates summary');
    await check('Manual period');
    await tap('#period .end .secondary');
    await check('Discard period');
    await tap('[data-do=discardPeriod]');
    await tap('.quick summary');
    await tap('.editShortcuts');
    await check('Choose shortcuts');
    await tap('#todaySetup [value=periods]');
    await tap('#todaySetup .primary');
    await page.waitForSelector('#todaySetup',{state:'detached'});
    await tap('.quick summary');
    await check('Periods only');
    await tap('.editShortcuts');
    for (const key of ['mood','symptoms','pain','flow','impact','notes'])
      await tap('[name=shortcut][value='+key+']');
    await tap('#todaySetup .primary');
    await page.waitForSelector('.onlyEdit');
    await check('All shortcuts');
    await page.setViewportSize({width:390,height:844});
    await page.evaluate(raw=>localStorage.setItem('mahora-v1',raw),
      JSON.stringify(await seal(journal(),await makeKey(pass))));
    await page.reload();
    await page.fill('#unlock input',pass);
    await tap('#unlock .primary');
    await page.waitForSelector('.hero');
    await page.addScriptTag({path:axePath});
    await tap('[data-do=log]');
    await tap('.entryModes [value=all]');
    await page.fill('#entry textarea','Synthetic confirmation layout');
    await tap('#entry .end .primary');
    await page.waitForSelector('.saveConfirmation .revisionAction');
    await check('Save confirmation');
    await tap('[data-do=dismissSave]');
    await page.setViewportSize({width:390,height:844});
    await tap('[data-do=log]');
    await tap('.entryModes [value=all]');
    await page.fill('#entry textarea','Synthetic recovery layout');
    await page.evaluate(()=>{
      const write=Storage.prototype.setItem;
      Storage.prototype.setItem=function(name,value){
        if(name==='mahora-v1')throw new DOMException('Full','QuotaExceededError');
        return write.call(this,name,value);
      };
    });
    await tap('#entry .end .primary');
    await page.waitForSelector('.recoveryAction');
    await check('Failed save');
    await tap('.recoveryAction');
    await check('Recovery copy');
    for (const name of ['password','repeat']) await page.fill('#backup [name='+name+']',pass);
    await Promise.all([page.waitForEvent('download'),tap('#backup .primary')]);
    await page.waitForSelector('#recoveryStatus:not(:empty)');
    await check('Recovery result');
    console.log(lang,count,'layouts checked');
    await page.close();
  }
  assert.deepEqual(failures,[]);
} finally { await browser.close(); }
