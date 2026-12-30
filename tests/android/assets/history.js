// Shared by Android instrumentation and the isolated WebView2 test host.
(async()=>{
  let step='loading packaged modules';
  try{
    const {blank,add,todayKey}=await import(new URL('model.js',location.href).href);
    const {makeKey,seal,openVault}=await import(new URL('vault.js',location.href).href);
    const today=todayKey(), data=blank(), pass='synthetic-history-emulator';
    const q=s=>document.querySelector(s);
    const click=s=>q(s).click();
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    async function until(selector){
      const deadline=performance.now()+20000;
      while(!q(selector)){
        if(performance.now()>deadline)throw Error();
        await frame();
      }
    }
    async function time(action,ready){
      const start=performance.now();
      action();
      await until(ready);
      await frame();await frame();
      return Math.round(performance.now()-start);
    }
    step='preparing a fresh native journal';
    const windows=window.historyWindows && location.hostname==='mahora.local';
    const read=()=>windows ? localStorage.getItem('mahora-v1') : MahoraJournal.read();
    const before=read();
    if(!windows && localStorage.getItem('mahora-v1'))throw Error();
    if(window.historyWindows==='fa'){data.calendar='fa';data.saturday=true;}
    for(let i=0;i<1825;i++)data.days[add(today,-i)]={
      mood:'Good',note:'Synthetic day '+i,...(i%28>=23?{flow:'Light'}:{})
    };
    if(!window.historyAfterSeed){
      if(windows ? before!==null : !['-','0'].includes(before))throw Error();
      const raw=JSON.stringify(await seal(data,await makeKey(pass)));
      if(windows) {
        localStorage.setItem('mahora-language',window.historyWindows);
        localStorage.setItem('mahora-v1',raw);
      } else if(MahoraJournal.replace(before,raw)!=='ok')throw Error();
      if(read()!==raw)throw Error();
      window.historyResult={seeded:true};
      return;
    }
    step='first unlock';
    await until('#unlock');
    if(windows && document.documentElement.lang!==window.historyWindows)throw Error();
    function unlock(){
      q('#unlock input').value=pass;
      click('#unlock .primary');
    }
    const result={unlockMs:await time(unlock,'header [data-do=lock]')};
    let writeNotices=0, lockRequests=0;
    window.addEventListener('mahora-write-ready',()=>writeNotices++);
    const metrics={calendar:[],today:[],todayWork:[],editor:[],editorWork:[],save:[],saveGap:[],dispatch:[],lockWait:[],verified:[],prepare:[],encrypt:[],persist:[],finish:[],
      close:[],refresh:[],frameWait:[],frameTwo:[],frameThree:[]};
    for(let i=0;i<20;i++){
      step='opening calendar';
      metrics.calendar.push(await time(()=>click('nav [value=Calendar]'),'.monthGrid .selected'));
      // Measure the preceding navigation separately so its paint cannot
      // be charged to opening the editor.
      metrics.today.push(await time(()=>{
        const start=performance.now();
        click('nav [value=Today]');
        metrics.todayWork.push(Math.round(performance.now()-start));
      },'.hero'));
      if(i===0)result.initialHomeDates=document.querySelectorAll('.homeDates .date').length;
      step='opening log entry';
      metrics.editor.push(await time(()=>{
        const start=performance.now();
        click('[data-do=log]');
        metrics.editorWork.push(Math.round(performance.now()-start));
      },'#entry textarea'));
      if(i===0)result.initialMonthDays=document.querySelectorAll('#entryMonth .entryDay').length;
      step='editing note';
      click('.entryModes [value=all]');
      const field=q('#entry textarea');
      const note='Synthetic revision '+i;
      field.value=note;
      field.dispatchEvent(new Event('input',{bubbles:true}));
      await frame();
      data.days[today].note=note;
      step='saving encrypted journal';
      // Include the longest delay between animation callbacks during each
      // save. Storage can finish slowly while the screen remains responsive.
      // Test profile only. Record boundaries without capturing the key,
      // plaintext or ciphertext, and leave the packaged app untouched.
      const subtle=crypto.subtle, dialog=q('body > dialog');
      const encrypt=subtle.encrypt, close=dialog.close;
      let started, dispatched, requested, granted, encrypting, encrypted, closing;
      const locks=navigator.locks, request=locks?.request;
      if(locks) locks.request=function(...args){
        if(args[0]!=='mahora-v1')return request.apply(this,args);
        requested=performance.now();
        lockRequests++;
        const callback=args.pop();
        return request.call(this,...args,lock=>{
          granted=performance.now();
          return callback(lock);
        });
      };
      subtle.encrypt=async function(...args){
        encrypting=performance.now();
        const value=await encrypt.apply(this,args);
        encrypted=performance.now();
        return value;
      };
      let closed, refreshed;
      const afterClose=[];
      dialog.close=function(...args){
        closing=performance.now();
        const result=close.apply(this,args);
        closed=performance.now();
        // commit() rebuilds the page synchronously after close. Sample its
        // return to the microtask queue separately from the next three
        // animation callbacks. None of these timestamps proves a paint.
        queueMicrotask(()=>{refreshed=performance.now();});
        return result;
      };
      let last=performance.now(), gap=0, pending;
      function sample(){
        const now=performance.now();
        if(refreshed!==undefined && afterClose.length<3)afterClose.push(now);
        gap=Math.max(gap,now-last);
        last=now;
        pending=requestAnimationFrame(sample);
      }
      pending=requestAnimationFrame(sample);
      try {
        started=performance.now();
        metrics.save.push(await time(()=>{
          click('#entry .end .primary');
          dispatched=performance.now();
        },'body > dialog:not([open])'));
        metrics.dispatch.push(Math.round(dispatched-started));
        if(requested!==undefined && !(requested<=granted && granted<=encrypting))throw Error();
        metrics.lockWait.push(requested===undefined ? 0 : Math.round(granted-requested));
        if(!(started<=encrypting && encrypting<=encrypted && encrypted<=closing))throw Error();
        // Closing starts only after the app has checked the write result.
        // Keep the remaining render and frame delay out of this interval.
        metrics.verified.push(Math.round(closing-started));
        metrics.prepare.push(Math.round(encrypting-started));
        metrics.encrypt.push(Math.round(encrypted-encrypting));
        metrics.persist.push(Math.round(closing-encrypted));
        metrics.finish.push(Math.round(performance.now()-closing));
        if(afterClose.length!==3)throw Error('Missing frame sample');
        metrics.close.push(Math.round(closed-closing));
        metrics.refresh.push(Math.round(refreshed-closed));
        metrics.frameWait.push(Math.round(afterClose[0]-refreshed));
        metrics.frameTwo.push(Math.round(afterClose[1]-afterClose[0]));
        metrics.frameThree.push(Math.round(afterClose[2]-afterClose[1]));
      } finally {
        cancelAnimationFrame(pending);
        if(locks)delete locks.request;
        delete subtle.encrypt;
        delete dialog.close;
      }
      metrics.saveGap.push(Math.round(gap));
      if(q('#entry')||read().includes(note))throw Error();
    }
    step='expanding the Today calendar';
    result.expandTodayMs=await time(()=>click('.homeDates summary'),'.homeDates details[open] .date.today');
    if(q('.homeDates .date.today').value!==today || !q('.homeDates .date.today.marked'))throw Error();
    const stops = document.querySelectorAll('.homeGrid .date[tabindex="0"]');
    if(stops.length !== 1 || stops[0].value !== today || stops[0].getAttribute('aria-current') !== 'date')
      throw Error();
    step='locking and checking persisted data';
    click('header [data-do=lock]');
    await until('#unlock');
    if(q('#entry')||document.body.textContent.includes('Synthetic revision'))throw Error();
    unlock();
    await until('header [data-do=lock]');
    const {data:saved}=await openVault(JSON.parse(read()),pass);
    if(Object.keys(saved.days).length!==1825)throw Error();
    for(const [key,day] of Object.entries(data.days)){
      const actual=saved.days[key];
      if(!actual || Object.keys(actual).length!==Object.keys(day).length ||
        Object.keys(day).some(name=>actual[name]!==day[name]))throw Error();
    }
    result.writeNotices=writeNotices;
    result.lockRequests=lockRequests;
    const slowest=metrics.save.indexOf(Math.max(...metrics.save));
    result.slowestEdit=slowest+1;
    for(const key of ['close','refresh','frameWait','frameTwo','frameThree'])
      result['first'+key[0].toUpperCase()+key.slice(1)+'Ms']=metrics[key][0];
    result.firstSaveMs=metrics.save[0];
    result.firstVerifiedMs=metrics.verified[0];
    for(const key of ['dispatch','lockWait','prepare','verified','finish','saveGap'])
      result[key+'AtSlowestMs']=metrics[key][slowest];
    result.firstEditorMs=metrics.editor[0];
    result.firstEditorWorkMs=metrics.editorWork[0];
    result.repeatEditorMaxMs=Math.max(...metrics.editor.slice(1));
    for(const [key,values] of Object.entries(metrics)){
      values.sort((a,b)=>a-b);
      result[key+'P95Ms']=values[Math.ceil(values.length*.95)-1];
      result[key+'MaxMs']=values.at(-1);
    }
    click('header [data-do=lock]');
    window.historyResult=result;
  }catch(error){window.historyResult={error:step+' ('+error.name+')'};}
})();
