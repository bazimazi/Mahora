// Two-frame interaction timings in an isolated offline browser with synthetic records.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const channel = process.env.BROWSER || 'chrome';
const browser = await chromium.launch({channel});
try {
  for (const language of ['en','fa']) {
    const page = await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
    await page.goto('http://127.0.0.1:4173/');
    await page.evaluate(async lang=>{
      await navigator.serviceWorker.ready;
      const {blank,add,todayKey}=await import('./model.js');
      const data=blank(), today=todayKey();
      data.storage='plain';
      if (lang==='fa') {data.calendar='fa';data.saturday=true;}
      for(let i=0;i<1825;i++) {
        data.days[add(today,-i)]={
          ...(i && i!==2 ? {pain:i%11} : {}),mood:'Okay',note:'Synthetic '+i,
          ...(i===1 || i===2 ? {} : {symptoms:i%3===0 ? ['Headache','Bloating'] : []}),
          ...(i===2 ? {} : {impact:i%5===0 ? ['Exercise'] : []}),
          ...(i%28<5 ? {flow:'Light'} : {}),
        };
      }
      localStorage.setItem('mahora-v1',JSON.stringify(data));
      localStorage.setItem('mahora-language',lang);
    },language);
    await page.context().setOffline(true);
    await page.reload();
    await page.waitForSelector('.hero');
    const timings=await page.evaluate(async()=>{
      await document.fonts.ready;
      const $=s=>document.querySelector(s);
      const original=localStorage.getItem('mahora-v1');
      const paint=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const samples={open:[],simpleTopic:[],directTopic:[],simpleUndo:[],simpleRedo:[],simpleReturn:[],weekOpen:[],weekAnswer:[],weekSymptoms:[],weekMark:[],weekImpact:[],weekActivity:[],weekReview:[],switchDay:[],moveDraft:[],undoMove:[],showMonth:[],jump:[],search:[],review:[],undoAnswer:[],resume:[],
        guided:[],nextStep:[],guidedDate:[],previousWeek:[],backToEntry:[],allSections:[],recent:[],selected:[],pastAnswers:[],pastReview:[],
        topicHistory:[],reuseAnswer:[],repeatSymptoms:[],undoSymptoms:[]};
      for(let i=-4;i<24;i++) {
        const measure=async (action,fn)=>{
          const start=performance.now();
          fn();
          await paint();
          if(i>=0) samples[action].push(performance.now()-start);
        };
        await measure('open',()=>$('[data-do=log]').click());
        if (!$('#entry.picking')) throw Error('Expected the topic chooser');
        await measure('simpleTopic',()=>$('.entryNav [value=pain]').click());
        if ($('#pain').hidden || !$('#mood').hidden) throw Error('Expected pain only');
        await measure('topicHistory',()=>$('.topicHistory').click());
        await measure('reuseAnswer',()=>$('.reuseAnswer').click());
        if ($('.entryPain [aria-pressed=true]')?.value!=='1') throw Error('Wrong earlier score');
        $('.topicUndo').click();
        await paint();
        $('.entryPain [value="0"]').click();
        await paint();
        await measure('simpleUndo',()=>$('.topicUndo').click());
        if ($('.entryPain [aria-pressed=true]')) throw Error('Pain was not cleared');
        await measure('simpleRedo',()=>$('.topicUndo').click());
        if ($('.entryPain [aria-pressed=true]').value!=='0') throw Error('Pain was not restored');
        await measure('directTopic',()=>$('.nextTopics [value=mood]').click());
        if ($('#mood').hidden || !$('#pain').hidden) throw Error('Expected mood only');
        $('.nextTopics [value=pain]').click();
        await paint();
        $('.topicUndo').click();
        await paint();
        await measure('simpleReturn',()=>$('.pickAgain').click());
        $('.entryModes [value=all]').click();
        await paint();
        if ($('#entry textarea').value!=='Synthetic 0') throw Error('Wrong initial entry');
        await measure('weekOpen',()=>$('.weekOpen').click());
        await measure('weekAnswer',()=>$('.weekPain [value="0"]').click());
        $('.weekDates button:last-child').click();
        await paint();
        $('.weekPain [value="6"]').click();
        await paint();
        await measure('weekSymptoms',()=>$('.weekSections [value=symptoms]').click());
        await measure('weekMark',()=>$('[data-symptom=Cramps] button:enabled').click());
        if (!$('[data-symptom=Cramps] [aria-pressed=true]')) throw Error('Missing weekly symptom');
        await measure('weekImpact',()=>$('.weekSections [value=impact]').click());
        await measure('weekActivity',()=>$('[data-activity=Sleep] button:enabled').click());
        if (!$('[data-activity=Sleep] [aria-pressed=true]')) throw Error('Missing weekly activity');
        await measure('weekReview',()=>$('#weekCheckin .primary').click());
        if (document.querySelectorAll('.weekReview button').length!==2 || $('#weekCheckin').innerHTML.includes('Synthetic'))
          throw Error('Unexpected weekly preview');
        for(const selector of ['#weekCheckin .secondary','#weekCheckin .secondary','.weekDiscard']) {
          $(selector).click();
          await paint();
        }
        if (localStorage.getItem('mahora-v1')!==original) throw Error('Weekly preview wrote to storage');
        await measure('pastAnswers',()=>$('.pastOpen').click());
        if ($('#pastAnswers').innerHTML.includes('Synthetic')) throw Error('Note exposed in past answers');
        $('#pastAnswers [value=pain-0]').click();
        await paint();
        await measure('pastReview',()=>$('#pastAnswers .primary').click());
        $('#checkEntry [data-do=restoreAnswer][value=pain]').click();
        await paint();
        $('#checkEntry .secondary').click();
        await paint();
        if ($('#entry [name=pain][aria-pressed=true]')) throw Error('Past answer was not undone');
        $('#pain [value="0"]').click();
        await paint();
        $('.entryStrip .entryDay:nth-child(5)').click();
        await paint();
        await measure('moveDraft',()=>$('.moveDraft').click());
        if ($('#entry textarea').value!=='Synthetic 2' || $('#pain [aria-pressed=true]').value!=='0')
          throw Error('Moved an unrelated answer');
        await measure('undoMove',()=>$('[data-do=undoMove]').click());
        if ($('#entry textarea').value!=='Synthetic 0') throw Error('Did not return to original day');
        $('#pain [value="0"]').click();
        await paint();
        await measure('switchDay',()=>$('.entryStrip .entryDay:nth-child(6)').click());
        if ($('#entry textarea').value!=='Synthetic 1') throw Error('Date switch failed');
        await measure('showMonth',()=>$('.expandDates').click());
        if (!$('#entryMonth').offsetHeight) throw Error('Calendar stayed hidden');
        await measure('jump',()=>$('.entryNav [value=symptoms]').click());
        await measure('recent',()=>$('.symptomScopes [value=recent]').click());
        if (document.querySelectorAll('#entry [name=symptoms]:not([hidden])').length!==2)
          throw Error('Expected two previous symptoms');
        await measure('repeatSymptoms',()=>$('.symptomBatch[value=add]').click());
        if (document.querySelectorAll('#entry [name=symptoms][aria-pressed=true]').length!==2)
          throw Error('Missing repeated symptoms');
        await measure('undoSymptoms',()=>$('.symptomBatch[value=undo]').click());
        if ($('#symptoms [aria-pressed=true]')) throw Error('Repeat undo should leave the question unanswered');
        await measure('search',()=>{
          const input=$('.symptomSearch input');
          input.value='head';
          input.dispatchEvent(new Event('input',{bubbles:true}));
        });
        if (document.querySelectorAll('#entry [name=symptoms]:not([hidden])').length!==1)
          throw Error('Search results missing');
        $('#entry [name=symptoms][value=Headache]').click();
        await paint();
        await measure('selected',()=>$('.symptomScopes [value=selected]').click());
        if ($('#entry [name=symptoms]:not([hidden])')?.value!=='Headache')
          throw Error('Selected symptom was lost');
        await measure('review',()=>$('#entry [data-do=checkEntry]').click());
        if (!$('#checkEntry .nextCheckin') || $('#checkEntry').innerHTML.includes('Synthetic'))
          throw Error('Expected private review with next day');
        await measure('undoAnswer',()=>$('#checkEntry [data-do=restoreAnswer][value=symptoms]').click());
        await measure('resume',()=>$('#checkEntry .secondary').click());
        if ($('#entry [name=symptoms][aria-pressed=true]') || $('#entry textarea').value!=='Synthetic 1')
          throw Error('Review did not restore the expected state');
        await measure('guided',()=>$('.entryModes [value=steps]').click());
        const from=$('#entry').guideStep;
        if (!from) throw Error('Missing guided step');
        await measure('nextStep',()=>$(from==='notes' ? '.guideBack' : '.guideNext').click());
        if ($('#entry').guideStep===from) throw Error('Step did not change');
        const step=$('#entry').guideStep;
        await measure('guidedDate',()=>$('.entryStrip .entryDay:nth-child(5)').click());
        if ($('#entry').guideStep!==step || $('#entry textarea').value!=='Synthetic 2' ||
            !$('.entryStrip .editingDay .reading')) throw Error('Question or date changed unexpectedly');
        await measure('previousWeek',()=>$('.entryWeekNav [value="-1"]').click());
        if ($('.entryStrip .editingDay') || !$('.entryStrip .reading')) throw Error('Previous week did not load');
        await measure('backToEntry',()=>$('.weekReturn').click());
        if (!$('.entryStrip .editingDay') || $('#entry textarea').value!=='Synthetic 2') throw Error('Lost original date');
        await measure('allSections',()=>$('.entryModes [value=all]').click());
        if ($('.entryContent section[hidden]')) throw Error('Expected all sections');
        if ($('.entryDay .reading')) throw Error('Guided markers stayed in the full editor');
        $('.entryModes [value=simple]').click();
        await paint();
        $('#entry .modalhead button').click();
        await paint();
        if ($('dialog').open || localStorage.getItem('mahora-v1')!==original) throw Error('Unexpected journal change');
      }
      return samples;
    });
    for(const [name,values] of Object.entries(timings)){
      assert.equal(values.length,24);
      values.sort((a,b)=>a-b);
      console.log(channel,language,name,'median',((values[11]+values[12])/2).toFixed(1),'p95',values[22].toFixed(1),'ms');
    }
    await page.close();
  }
} finally { await browser.close(); }
