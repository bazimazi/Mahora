// Android instrumentation only. Use a disposable emulator with an empty journal.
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
    const before=MahoraJournal.read();
    if(localStorage.getItem('mahora-v1'))throw Error();
    for(let i=0;i<1825;i++)data.days[add(today,-i)]={
      mood:'Good',note:'Synthetic day '+i,...(i%28>=23?{flow:'Light'}:{})
    };
    if(!window.historyAfterSeed){
      if(!['-','0'].includes(before))throw Error();
      const raw=JSON.stringify(await seal(data,await makeKey(pass)));
      if(MahoraJournal.replace(before,raw)!=='ok')throw Error();
      window.historyResult={seeded:true};
      return;
    }
    step='first unlock';
    await until('#unlock');
    function unlock(){
      q('#unlock input').value=pass;
      click('#unlock .primary');
    }
    const result={unlockMs:await time(unlock,'header [data-do=lock]')};
    const metrics={calendar:[],editor:[],save:[]};
    for(let i=0;i<20;i++){
      step='opening calendar';
      metrics.calendar.push(await time(()=>click('nav [value=Calendar]'),'.monthGrid .selected'));
      click('nav [value=Today]');
      await until('.hero');
      step='opening log entry';
      metrics.editor.push(await time(()=>click('[data-do=log]'),'#entry textarea'));
      step='editing note';
      click('.entryModes [value=all]');
      const field=q('#entry textarea');
      const note='Synthetic revision '+i;
      field.value=note;
      field.dispatchEvent(new Event('input',{bubbles:true}));
      await frame();
      data.days[today].note=note;
      step='saving encrypted journal';
      metrics.save.push(await time(()=>click('#entry .end .primary'),'body > dialog:not([open])'));
      if(q('#entry')||MahoraJournal.read().includes(note))throw Error();
    }
    step='locking and checking persisted data';
    click('header [data-do=lock]');
    await until('#unlock');
    if(q('#entry')||document.body.textContent.includes('Synthetic revision'))throw Error();
    unlock();
    await until('header [data-do=lock]');
    const {data:saved}=await openVault(JSON.parse(MahoraJournal.read()),pass);
    if(Object.keys(saved.days).length!==1825)throw Error();
    for(const [key,day] of Object.entries(data.days)){
      const actual=saved.days[key];
      if(!actual || Object.keys(actual).length!==Object.keys(day).length ||
        Object.keys(day).some(name=>actual[name]!==day[name]))throw Error();
    }
    for(const [key,values] of Object.entries(metrics)){
      values.sort((a,b)=>a-b);
      result[key+'P95Ms']=values[Math.ceil(values.length*.95)-1];
      result[key+'MaxMs']=values.at(-1);
    }
    click('header [data-do=lock]');
    window.historyResult=result;
  }catch(error){window.historyResult={error:step+' ('+error.name+')'};}
})();
