using System.Text.Json;
using Microsoft.Web.WebView2.Core;

// Runs only with --smoke-test and a unique, empty WebView profile.
internal static class Smoke
{
    public static async Task CheckAsync(CoreWebView2 web, Task<string> download, CoreWebView2Environment env, IntPtr parent,
        Microsoft.Web.WebView2.WinForms.WebView2 browser, System.Diagnostics.Stopwatch startup,
        Action<Microsoft.Win32.PowerModes> power, Action<Microsoft.Win32.SessionSwitchReason> session)
    {

        async Task WaitFor(string condition, CoreWebView2? target = null)
        {
            for (int attempt=0; attempt<100; attempt++)
            {
                if(await (target ?? web).ExecuteScriptAsync("Boolean(" + condition + ")") == "true") return;
                await Task.Delay(60);
            }
            throw new TimeoutException("Failed Windows check: " + condition);
        }

        await WaitFor("document.querySelector('.hero') && document.querySelector('.homeDates summary') && !document.querySelector('.homeDates .date') && crypto.subtle");
        Console.Error.WriteLine($"Fresh profile to first usable controls (ms): {startup.ElapsedMilliseconds}");
        var initialWidth = int.Parse(await web.ExecuteScriptAsync("innerWidth"));
        browser.ZoomFactor = 2;
        await WaitFor($"innerWidth <= {initialWidth / 2 + 1} && document.documentElement.scrollWidth <= innerWidth && document.querySelector('.hero .primary').getBoundingClientRect().right <= innerWidth");
        await web.ExecuteScriptAsync("document.querySelector('nav [value=Calendar]').click()");
        await WaitFor("document.querySelector('.monthGrid .selected') && document.documentElement.scrollWidth<=innerWidth");
        await web.ExecuteScriptAsync("document.querySelector('nav [value=Today]').click()");
        await WaitFor("document.querySelector('.startDates')");
        await web.ExecuteScriptAsync("document.querySelector('[data-do=log]').click()");
        await WaitFor("document.querySelector('#entry .entryStrip') && document.querySelector('#entry .body').scrollWidth<=innerWidth");
        await web.ExecuteScriptAsync("document.querySelector('#entry .modalhead button').click()");
        await WaitFor("!document.querySelector('dialog').open");
        browser.ZoomFactor = 1;
        await WaitFor($"Math.abs(innerWidth - {initialWidth}) <= 1");
        await web.ExecuteScriptAsync("""
            window.qaClick = selector => document.querySelector(selector).click();
            window.qaPass = () => {
               for(const input of document.querySelectorAll('dialog [type=password]'))
                 input.value='synthetic-test-123';
            };
            qaClick('.startDates [data-do=startPeriod]');
            """);
        await WaitFor("document.querySelector('#privacy .firstPreview') && !document.querySelector('.plainOption').open && !localStorage.getItem('mahora-v1')");
        await web.ExecuteScriptAsync("qaClick('#privacy .secondary')");
        await WaitFor("!document.querySelector('dialog').open && !localStorage.getItem('mahora-v1')");
        await web.ExecuteScriptAsync("qaClick('header [data-do=reminder]'); qaClick('#reminder [name=enabled]')");
        await WaitFor("document.querySelector('#reminder [name=system]').checked && !document.querySelector('.repeatBlock').open");
        await web.ExecuteScriptAsync("""
            qaClick('.repeatBlock summary');
            qaClick('.repeatDay[value="0"]');
            qaClick('#reminder [name=system]');
            qaClick('#reminder .primary');
            """);
        await WaitFor("!document.querySelector('dialog').open && JSON.parse(localStorage.getItem('mahora-reminder-v1')).days===126");
        await web.ExecuteScriptAsync("qaClick('header [data-do=reminder]')");
        await WaitFor("!document.querySelector('#reminder [name=system]').checked && document.querySelectorAll('.repeatDay[aria-pressed=true]').length===6");
        await web.ExecuteScriptAsync("qaClick('#reminder [name=enabled]'); qaClick('#reminder .primary')");
        await WaitFor("!document.querySelector('dialog').open && !localStorage.getItem('mahora-reminder-v1')");
        await web.ExecuteScriptAsync("qaClick('.hero [data-do=period]')");
        await WaitFor("document.querySelector('.periodGrid [aria-current][aria-pressed=true]')");
        await web.ExecuteScriptAsync("qaClick('[data-boundary=prev]'); qaClick('.periodGrid button:not(.outside)'); qaClick('.periodGrid button:not(.outside) + button')");
        await WaitFor("document.querySelectorAll('.periodGrid button[aria-pressed=true]').length===2");
        await web.ExecuteScriptAsync("qaClick('.flowDaysOpen')");
        await WaitFor("document.querySelectorAll('.amountDay').length===2");
        await web.ExecuteScriptAsync("qaClick('.amountDay [value=Light]'); qaClick('.amountDay:last-child [value=Heavy]'); qaClick('#flowDays .primary')");
        await WaitFor("document.querySelector('#period')?.amounts.size===2 && document.querySelectorAll('.flowDaysOpen [data-level]').length===2");
        await web.ExecuteScriptAsync("qaClick('.flowDaysOpen')");
        await WaitFor("document.querySelectorAll('.amountDay button[aria-pressed=true]').length===2");
        await web.ExecuteScriptAsync("qaClick('[data-reset-amounts]'); qaClick('#flowDays .secondary')");
        await WaitFor("document.querySelector('#period')?.amounts.size===2 && !localStorage.getItem('mahora-v1')");
        await web.ExecuteScriptAsync("qaClick('#period .secondary')");
        await WaitFor("document.querySelector('#periodExit .secondary')");
        await web.ExecuteScriptAsync("qaClick('#periodExit .secondary')");
        await WaitFor("document.querySelector('#period')?.amounts.size===2");
        await web.ExecuteScriptAsync("qaClick('.periodCount'); qaClick('[data-boundary=length-5]')");
        await WaitFor("document.querySelectorAll('.periodGrid [aria-pressed=true]').length===5");
        await web.ExecuteScriptAsync("qaClick('[data-boundary=undo]')");
        await WaitFor("document.querySelectorAll('.periodGrid [aria-pressed=true]').length===2");
        await web.ExecuteScriptAsync("qaClick('#period .end .secondary')");
        await WaitFor("document.querySelector('#periodExit [data-do=discardPeriod]')");
        await web.ExecuteScriptAsync("qaClick('[data-do=discardPeriod]')");
        await WaitFor("!document.querySelector('dialog').open");
        await web.ExecuteScriptAsync("qaClick('.mood')");
        await WaitFor("document.querySelector('#privacy')");
        await web.ExecuteScriptAsync("qaPass(); qaClick('#privacy .primary');");
        await WaitFor("document.querySelector('[data-do=lock]')");
        await web.ExecuteScriptAsync("""
            window.qaDate = Date;
            window.Date = class extends qaDate {
              constructor(...args) { super(...args); if (!args.length) this.setDate(this.getDate()+1); }
            };
            window.dispatchEvent(new Event('focus'));
            qaClick('[data-do=log]');
            """);
        await WaitFor("document.querySelector('.pastOpen')");
        await web.ExecuteScriptAsync("qaClick('.entryNav [value=mood]')");
        await WaitFor("document.querySelector('.topicHistory:not([hidden])')");
        await web.ExecuteScriptAsync("qaClick('.topicHistory')");
        await WaitFor("document.querySelector('#topicHistory .reuseAnswer')?.textContent.includes('Great')");
        await web.ExecuteScriptAsync("qaClick('.reuseAnswer')");
        await WaitFor("document.querySelector('#mood [aria-pressed=true]')?.value==='Great' && document.activeElement===document.querySelector('.topicUndo')");
        await web.ExecuteScriptAsync("qaClick('.topicUndo')");
        await WaitFor("document.querySelector('.topicUndo').dataset.action==='redo' && !document.querySelector('#mood [aria-pressed=true]')");
        await web.ExecuteScriptAsync("qaClick('.pickAgain')");
        await WaitFor("document.querySelector('#entry.picking') && !document.querySelector('#mood [aria-pressed=true]')");
        await web.ExecuteScriptAsync("qaClick('.pastOpen')");
        await WaitFor("document.querySelector('#pastAnswers .primary:disabled')");
        await WaitFor("document.querySelectorAll('[name=pastChoice]').length===1 && document.querySelector('.pastAll').hidden");
        await web.ExecuteScriptAsync("qaClick('[name=pastChoice][value=mood-0]'); qaClick('#pastAnswers .primary')");
        await WaitFor("document.querySelector('#checkEntry [data-do=editAnswer][value=mood]')?.textContent.includes('Great')");
        await web.ExecuteScriptAsync("qaClick('#checkEntry .secondary')");
        await web.ExecuteScriptAsync("qaClick('#entry .modalhead button')");
        await WaitFor("document.querySelector('[data-do=discardDraft]')");
        await web.ExecuteScriptAsync("qaClick('[data-do=discardDraft]')");
        await WaitFor("!document.querySelector('dialog').open");
        await web.ExecuteScriptAsync("window.Date=qaDate; window.dispatchEvent(new Event('focus'))");
        await web.ExecuteScriptAsync("qaClick('[data-do=log]')");
        await WaitFor("document.querySelector('#entry textarea')");
        await WaitFor("document.querySelector('#entry.picking') && !document.querySelector('#flow').offsetHeight");
        await web.ExecuteScriptAsync("qaClick('.entryNav [value=pain]')");
        await web.ExecuteScriptAsync("qaClick('#entry [name=pain][value=\"0\"]')");
        await web.ExecuteScriptAsync("qaClick('.topicUndo')");
        await WaitFor("document.querySelector('#entry .end .primary').disabled && document.querySelector('.topicUndo').dataset.action==='redo'");
        await web.ExecuteScriptAsync("qaClick('.topicUndo')");
        await WaitFor("!document.querySelector('#entry .end .primary').disabled && !document.querySelector('.nextTopics').hidden");
        await web.ExecuteScriptAsync("qaClick('.nextTopics [value=mood]')");
        await WaitFor("document.querySelector('#mood').offsetHeight && !document.querySelector('#pain').offsetHeight");
        await web.ExecuteScriptAsync("qaClick('.pickAgain')");
        await WaitFor("document.querySelector('.entryNav [value=pain] small').textContent==='0 / 10'");
        await WaitFor("document.querySelectorAll('.entryNav .edited').length===1");
        await web.ExecuteScriptAsync("qaClick('.reviewEntryButton')");
        await WaitFor("document.querySelectorAll('.answerRow').length===1 && document.querySelector('.reviewScope [value=changes][aria-pressed=true]')");
        await web.ExecuteScriptAsync("qaClick('.reviewScope [value=all]')");
        await WaitFor("document.querySelectorAll('.answerRow').length===7");
        await web.ExecuteScriptAsync("qaClick('#checkEntry .end .secondary')");
        await WaitFor("document.querySelector('#entry.picking .entryNav .edited')");
        await web.ExecuteScriptAsync("qaClick('.entryNav [value=pain]')");
        await web.ExecuteScriptAsync("qaClick('#entry [name=pain][value=\"0\"]')");
        await web.ExecuteScriptAsync("qaClick('.pickAgain')");
        await WaitFor("document.querySelectorAll('#entryMonth .entryDay').length>=28 && document.querySelector('#entryMonth .editingDay')");
        await web.ExecuteScriptAsync("qaClick('.weekOpen')");
        await web.ExecuteScriptAsync("qaClick('.weekPain [value=\"0\"]')");
        await web.ExecuteScriptAsync("qaClick('.weekDates button:nth-child(2)')");
        await web.ExecuteScriptAsync("qaClick('.weekMoods [value=Good]')");
        await web.ExecuteScriptAsync("qaClick('.weekSections [value=symptoms]')");
        await web.ExecuteScriptAsync("qaClick('[data-symptom=Cramps] button:first-child')");
        await web.ExecuteScriptAsync("qaClick('[data-symptom=Cramps] button:nth-child(2)')");
        await WaitFor("document.querySelectorAll('[data-symptom=Cramps] [aria-pressed=true]').length===2");
        await web.ExecuteScriptAsync("qaClick('.weekSections [value=impact]')");
        await web.ExecuteScriptAsync("qaClick('[data-activity=Sleep] button:first-child')");
        await web.ExecuteScriptAsync("qaClick('[data-activity=\"No disruption\"] button:nth-child(2)')");
        await web.ExecuteScriptAsync("qaClick('#weekCheckin .primary')");
        await WaitFor("document.querySelector('.weekReview').textContent.split('Cramps').length===3");
        await WaitFor("['Sleep','No disruption'].every(s=>document.querySelector('.weekReview').textContent.includes(s))");
        await WaitFor("document.querySelectorAll('.weekReview button').length===2");
        await web.ExecuteScriptAsync("qaClick('#weekCheckin .secondary')");
        await web.ExecuteScriptAsync("qaClick('#weekCheckin .secondary')");
        await web.ExecuteScriptAsync("qaClick('.weekDiscard')");
        await WaitFor("document.querySelector('#entry .weekOpen')");
        await web.ExecuteScriptAsync("qaClick('#entryMonth [data-do=entryStep]')");
        await WaitFor("document.querySelector('#entryMonth [data-do=entryReturn]')");
        await WaitFor("!document.querySelector('.entryStrip .editingDay') && !document.querySelector('.weekReturn').hidden");
        await web.ExecuteScriptAsync("qaClick('#entryMonth [data-do=entryReturn]')");
        await WaitFor("document.querySelector('.entryStrip .editingDay') && document.querySelector('.weekReturn').hidden");
        await WaitFor("document.querySelector('#entryMonth .editingDay')");
        await web.ExecuteScriptAsync("qaClick('.entryModes [value=steps]')");
        await WaitFor("document.querySelector('#entry.guided #flow:not([hidden])') && document.querySelector('#mood').hidden");
        await web.ExecuteScriptAsync("qaClick('.guideNext')");
        await WaitFor("document.querySelector('#entry.guided #mood:not([hidden])') && document.querySelector('#flow').hidden");
        await WaitFor("document.querySelector('.entryStrip .editingDay .reading[data-kind=mood]')");
        await web.ExecuteScriptAsync("qaClick('.entryNav [value=pain]')");
        await web.ExecuteScriptAsync("qaClick('.entryStrip .entryDay:nth-child(6)')");
        await WaitFor("document.querySelector('#entry').guideStep==='pain' && document.querySelector('.entryStrip .editingDay:not([aria-current]) .reading[data-kind=missing]')");
        await web.ExecuteScriptAsync("qaClick('#pain [value=\"0\"]')");
        await WaitFor("document.querySelector('#pain .advanceDay:not([hidden])')");
        await web.ExecuteScriptAsync("qaClick('.returnToday')");
        await web.ExecuteScriptAsync("qaClick('.moveDraft')");
        await WaitFor("document.querySelector('.editingDay[aria-current]') && document.querySelector('#pain [aria-pressed=true]')?.value==='0'");
        await web.ExecuteScriptAsync("qaClick('[data-do=undoMove]')");
        await WaitFor("document.querySelector('#pain .advanceDay:not([hidden])') && document.querySelector('#pain [aria-pressed=true]')?.value==='0'");
        await web.ExecuteScriptAsync("qaClick('#pain [value=\"0\"]')");
        await web.ExecuteScriptAsync("qaClick('.returnToday')");
        await WaitFor("document.querySelector('#entry').guideStep==='pain' && document.querySelector('.editingDay[aria-current]')");
        await web.ExecuteScriptAsync("qaClick('.entryModes [value=all]')");
        await WaitFor("document.querySelectorAll('.entryContent section:not([hidden])').length===7");
        await web.ExecuteScriptAsync("qaClick('.entryNav [value=symptoms]')");
        await web.ExecuteScriptAsync("qaClick('#entry [name=symptoms][value=Headache]')");
        await web.ExecuteScriptAsync("qaClick('.symptomScopes [value=selected]')");
        await web.ExecuteScriptAsync("qaClick('.symptomBatch[value=clear]')");
        await WaitFor("!document.querySelector('#symptoms [aria-pressed=true]') && document.querySelector('.symptomBatch[value=undo]')");
        await web.ExecuteScriptAsync("qaClick('.symptomBatch[value=undo]')");
        await WaitFor("document.querySelector('#symptoms [name=symptoms][aria-pressed=true]')?.value==='Headache'");
        await WaitFor("document.querySelector('#entry [name=symptoms]:not([hidden])')?.value==='Headache'");
        await web.ExecuteScriptAsync("qaClick('#entry [data-do=none]')");
        await web.ExecuteScriptAsync("qaClick('.restoreSymptoms')");
        await WaitFor("document.querySelector('#entry [name=symptoms][aria-pressed=true]')?.value==='Headache'");
        await web.ExecuteScriptAsync("qaClick('#entry [name=symptoms][value=Headache]')");
        await web.ExecuteScriptAsync("qaClick('.entryNav [value=notes]')");
        await WaitFor("document.activeElement===document.querySelector('#entry textarea')");
        await web.ExecuteScriptAsync("document.querySelector('#entry textarea').value='UNSAVED synthetic text'");
        // Change just this disposable webview's civil date, leaving idle time and the OS clock alone.
        await web.ExecuteScriptAsync("""
            window.qaDate = Date;
            window.qaOriginalDay = document.querySelector('#entry').entryDate;
            window.Date = class extends qaDate {
              constructor(...args) { super(...args); if (!args.length) this.setDate(this.getDate()+1); }
            };
            window.dispatchEvent(new Event('focus'));
            """);
        await WaitFor("document.querySelector('#entry .dayChange') && document.querySelector('#entry').entryDate===qaOriginalDay && document.querySelector('.entryBanner strong').textContent==='Yesterday'");
        await web.ExecuteScriptAsync("window.Date=qaDate; window.dispatchEvent(new Event('focus'));");
        await WaitFor("!document.querySelector('.dayChange') && document.querySelector('#entry textarea').value==='UNSAVED synthetic text'");
        await web.ExecuteScriptAsync("qaClick('#entry [data-do=checkEntry]')");
        await WaitFor("document.querySelectorAll('#checkEntry .answerLink').length===7 && !document.querySelector('#checkEntry').innerHTML.includes('UNSAVED')");
        await web.ExecuteScriptAsync("qaClick('[data-do=editAnswer][value=notes]')");
        await WaitFor("document.activeElement===document.querySelector('#entry textarea') && document.activeElement.value==='UNSAVED synthetic text'");
        ((Form)Control.FromHandle(parent)!).Close();
        await WaitFor("document.querySelector('#entryReview .exitHint') && !document.querySelector('#entryReview').innerHTML.includes('UNSAVED')");
        await web.ExecuteScriptAsync("qaClick('#entryReview .pauseEntry')");
        await WaitFor("document.querySelector('#unlock') && !document.querySelector('textarea') && !document.body.innerHTML.includes('UNSAVED synthetic text')");
        await web.ExecuteScriptAsync("document.querySelector('#unlock input').value='synthetic-test-123'; qaClick('#unlock .primary')");
        await WaitFor("document.querySelector('#entryReview.resumed') && !document.querySelector('#entryReview').innerHTML.includes('UNSAVED')");
        await web.ExecuteScriptAsync("qaClick('#entryReview.resumed .primary')");
        await WaitFor("document.querySelector('#entry textarea')?.value==='UNSAVED synthetic text'");
        await web.ExecuteScriptAsync("qaClick('#entry [data-do=delete]')");
        await WaitFor("document.querySelector('#confirmedDelete .notice')");
        await web.ExecuteScriptAsync("qaClick('#confirmedDelete .secondary')");
        await WaitFor("document.querySelector('#entry textarea')?.value==='UNSAVED synthetic text'");
        await web.ExecuteScriptAsync("qaClick('#entry .modalhead button')");
        await WaitFor("document.querySelector('#entryReview')");
        await web.ExecuteScriptAsync("qaClick('[data-do=discardDraft]')");
        await WaitFor("!document.querySelector('dialog').open");
        await web.ExecuteScriptAsync("qaClick('header [data-do=settings]')");
        await WaitFor("document.querySelector('.storageRow')");
        await web.ExecuteScriptAsync("qaClick('.shortcutRow')");
        await WaitFor("document.querySelectorAll('#todaySetup [name=shortcut]:checked').length===3");
        await web.ExecuteScriptAsync("qaClick('#todaySetup [value=periods]')");
        await WaitFor("document.querySelector('#todaySetup .primary:enabled') && !document.querySelector('#todaySetup input:checked')");
        await web.ExecuteScriptAsync("qaClick('#todaySetup .secondary')");
        await WaitFor("document.querySelector('.storageRow')");
        await web.ExecuteScriptAsync("qaClick('.storageRow')");
        await WaitFor("document.querySelector('.storageTop')?.textContent.includes('Windows') && document.querySelector('.journalHint')?.textContent.includes('Encrypted') && !document.querySelector('#checkUpdate')");
        await web.ExecuteScriptAsync("qaClick('#appStorage .modalhead button')");
        await WaitFor("document.querySelector('#settings')");
        await web.ExecuteScriptAsync("qaClick('#settings .modalhead button')");
        // A second WebView shares the smoke test's isolated profile. Exercise
        // real storage notifications while the first view has an active draft.
        var controller = await env.CreateCoreWebView2ControllerAsync(parent);
        try
        {
            controller.IsVisible = false;
            var other = controller.CoreWebView2;
            other.SetVirtualHostNameToFolderMapping("mahora.local",
                Path.Combine(AppContext.BaseDirectory, "web"), CoreWebView2HostResourceAccessKind.Deny);
            other.Navigate("https://mahora.local/index.html");
            await WaitFor("document.querySelector('#unlock')", other);
            await other.ExecuteScriptAsync("document.querySelector('#unlock input').value='synthetic-test-123'; document.querySelector('#unlock .primary').click()");
            await WaitFor("document.querySelector('.hero')", other);
            await web.ExecuteScriptAsync("qaClick('[data-do=log]'); document.querySelector('textarea').value='First draft'");
            await other.ExecuteScriptAsync("document.querySelector('[data-do=log]').click(); document.querySelector('textarea').value='Other note'");
            await WaitFor("document.querySelector('#entry')", other);
            await other.ExecuteScriptAsync("document.querySelector('#entry .primary').click()");
            await WaitFor("document.querySelector('.updateNotice') && document.querySelector('textarea').value==='First draft'");
            await web.ExecuteScriptAsync("qaClick('#entry .primary')");
            await WaitFor("document.querySelectorAll('#resolve .note').length===2");
            await web.ExecuteScriptAsync("qaClick('#resolve [value=mine]'); qaClick('#resolve .primary')");
            await WaitFor("!document.querySelector('dialog').open");
            await WaitFor("document.querySelector('.quickrow small') && document.querySelector('[data-do=notes] small').textContent==='Edit note'",other);
            await web.ExecuteScriptAsync("qaClick('[data-do=log]')");
            await WaitFor("document.querySelector('textarea')?.value==='First draft'");
            await web.ExecuteScriptAsync("qaClick('#entry .modalhead button')");
        }
        finally { controller.Close(); }
        await web.ExecuteScriptAsync("qaClick('.homeDates summary')");
        await WaitFor("document.querySelector('.homeDates .date.today')");
        await WaitFor("document.querySelector('.batchOpen').offsetHeight");
        await web.ExecuteScriptAsync("qaClick('.batchOpen')");
        await WaitFor("document.querySelector('.batchDay[aria-current]')");
        await web.ExecuteScriptAsync("qaClick('.batchDay[aria-current]'); qaClick('#periodDays .primary')");
        await WaitFor("document.querySelectorAll('.batchReview li').length===1");
        await web.ExecuteScriptAsync("qaClick('#periodDays .primary')");
        await WaitFor("!document.querySelector('dialog').open && document.querySelector('.today.period')");
        // Remove the synthetic day before the comparison check.
        await web.ExecuteScriptAsync("qaClick('.batchOpen')");
        await WaitFor("document.querySelector('.batchDay.kept')");
        await web.ExecuteScriptAsync("qaClick('.batchDay.kept'); qaClick('#periodDays .primary')");
        await WaitFor("document.querySelector('.batchReview')");
        await web.ExecuteScriptAsync("qaClick('#periodDays .primary')");
        await WaitFor("!document.querySelector('dialog').open && !document.querySelector('.today.period')");
        // Three starts give one historical estimate and one cycle without a prior interval.
        await web.ExecuteScriptAsync("qaClick('nav [value=Insights]')");
        await WaitFor("document.querySelector('[data-do=addPeriods]')");
        await web.ExecuteScriptAsync("qaClick('[data-do=addPeriods]')");
        await WaitFor("document.querySelector('[name=first1]')");
        await web.ExecuteScriptAsync("qaClick('[data-do=morePeriods]')");
        await WaitFor("document.querySelector('[name=first2]')");
        await web.ExecuteScriptAsync("qaClick('[data-do=morePeriods]')");
        await WaitFor("document.querySelector('[name=first3]')");
        await web.ExecuteScriptAsync("""
            document.querySelector('[name=first1]').value='2025-01-29';
            document.querySelector('[name=first2]').value='2024-12-04';
            document.querySelector('[name=first3]').value='2025-01-01';
            qaClick('#addPeriods .primary');
            """);
        await WaitFor("document.querySelectorAll('.rangeResults li').length===3");
        await web.ExecuteScriptAsync("qaClick('#periodReview .primary')");
        await WaitFor("!document.querySelector('dialog').open && document.querySelector('.cycleRecords summary span')?.textContent==='3'");
        await web.ExecuteScriptAsync("qaClick('.cycleRecords summary')");
        await WaitFor("document.querySelectorAll('.periodHistory tbody tr').length===3");
        await web.ExecuteScriptAsync("qaClick('.revisionAction')");
        await WaitFor("document.querySelectorAll('#revision .batchReview li').length===3");
        await web.ExecuteScriptAsync("qaClick('#revision .primary')");
        await WaitFor("!document.querySelector('dialog').open && !document.querySelector('.cycleRecords') && document.querySelector('.revisionAction').title==='Redo last change'");
        await web.ExecuteScriptAsync("qaClick('.revisionAction')");
        await WaitFor("document.querySelector('#revision')");
        await web.ExecuteScriptAsync("qaClick('#revision .primary')");
        await WaitFor("!document.querySelector('dialog').open && document.querySelector('.cycleRecords summary span')?.textContent==='3'");
        await web.ExecuteScriptAsync("qaClick('[data-do=report]')");
        await WaitFor("document.querySelector('#reportFormat')");
        await web.ExecuteScriptAsync("""
            const fields = document.querySelector('#summary').elements;
            fields.from.value = '2024-12-01';
            fields.to.value = '2025-02-01';
            qaClick('#reportFormat [value=timeline]');
            qaClick('#summary .primary');
            """);
        await WaitFor("document.querySelectorAll('.timelineRow').length===3 && !document.querySelector('.report section')");
        await web.ExecuteScriptAsync("qaClick('#preview .fileToggle')");
        await WaitFor("document.querySelector('#reportText').textContent.startsWith('Mahora | Visit summary') && document.querySelector('.report').hidden");
        await web.ExecuteScriptAsync("qaClick('#preview .fileToggle')");
        await WaitFor("document.querySelector('#reportText').hidden && !document.querySelector('.report').hidden");
        await web.ExecuteScriptAsync("qaClick('#preview .modalhead button')");
        await WaitFor("!document.querySelector('dialog').open");
        await web.ExecuteScriptAsync("qaClick('.cycleRecords summary')");
        await WaitFor("document.querySelector('.cycleRecords[open]') && document.querySelectorAll('.periodHistory tbody tr').length===3");
        await WaitFor("document.querySelectorAll('.lengthBar').length===2 && document.querySelector('.lengthBar:last-child[aria-pressed=true]')");
        await web.ExecuteScriptAsync("qaClick('.lengthBar:first-child')");
        await WaitFor("document.querySelector('.lengthDetail').value===document.querySelector('.lengthBar:first-child').value");
        await web.ExecuteScriptAsync("qaClick('.periodHistory [data-do=cycleView][value=\"2025-01-01\"]')");
        await WaitFor("document.querySelectorAll('.cycleCell').length===28");
        await web.ExecuteScriptAsync("qaClick('.cycleMode [data-mode=dates]')");
        await WaitFor("document.querySelector('.recordedDate') && !document.querySelector('.cycleCell')");
        await web.ExecuteScriptAsync("qaClick('.cycleMode [data-mode=grid]')");
        await WaitFor("document.querySelectorAll('.cycleCell').length===28");
        await web.ExecuteScriptAsync("qaClick('.cycleCell[value=\"17\"]')");
        await WaitFor("document.querySelector('.cycleDetail [data-do=reviewDate]')?.value==='2025-01-17'");
        await web.ExecuteScriptAsync("qaClick('#cycleView [data-step=previous]')");
        await WaitFor("document.querySelector('.cycleDetail [data-do=reviewDate]')?.value==='2024-12-20'");
        await web.ExecuteScriptAsync("qaClick('#cycleView .modalhead button')");
        await WaitFor("!document.querySelector('dialog').open");
        await web.ExecuteScriptAsync("qaClick('nav [value=Calendar]')");
        await WaitFor("document.querySelector('[data-do=yearView]')");
        await web.ExecuteScriptAsync("qaClick('[data-do=yearView]')");
        await WaitFor("document.querySelectorAll('.yearMonth').length===12");
        await web.ExecuteScriptAsync("document.querySelector('#calendarYear').value='2025'; document.querySelector('#calendarYear').dispatchEvent(new Event('change',{bubbles:true}))");
        await WaitFor("document.querySelectorAll('.yearDay.hit').length===2");
        await web.ExecuteScriptAsync("qaClick('.yearDay.hit')");
        await WaitFor("document.querySelector('.date.selected')?.value==='2025-01-01'");
        await web.ExecuteScriptAsync("qaClick('nav [value=Calendar]')");
        await WaitFor("document.querySelector('.date.selected')?.value==='2025-01-01'");
        await web.ExecuteScriptAsync("qaClick('[data-do=weekView]')");
        await WaitFor("document.querySelectorAll('.agendaDay').length===7 && document.querySelector('.date.selected.period')");
        await web.ExecuteScriptAsync("qaClick('[data-do=monthView]')");
        await WaitFor("document.querySelectorAll('.monthGrid .date').length>=28");
        await web.ExecuteScriptAsync("qaClick('[data-do=markPeriod]')");
        await WaitFor("document.querySelector('.rangeBar')");
        await web.ExecuteScriptAsync("qaClick('.monthGrid .selected')");
        await WaitFor("document.querySelector('.previewBand') && !document.querySelector('[data-do=reviewMark]').disabled");
        await web.ExecuteScriptAsync("qaClick('.rangeBar .flowDaysOpen')");
        await WaitFor("document.querySelectorAll('.amountDay').length===1");
        await web.ExecuteScriptAsync("qaClick('.amountDay [value=Medium]')");
        await web.ExecuteScriptAsync("qaClick('#flowDays .primary')");
        await WaitFor("document.querySelectorAll('.previewBand .amount i').length===2");
        await web.ExecuteScriptAsync("qaClick('[data-do=reviewMark]')");
        await WaitFor("document.querySelector('#periodReview [name=confirmFlow]')");
        await web.ExecuteScriptAsync("qaClick('#periodReview .secondary')");
        await WaitFor("!document.querySelector('dialog').open && document.querySelectorAll('.previewBand .amount i').length===2");
        await web.ExecuteScriptAsync("qaClick('.rangeBar [data-do=cancelMark]')");
        await WaitFor("!document.querySelector('.rangeBar') && document.querySelector('.date.selected.period')");
        await web.ExecuteScriptAsync("qaClick('nav [value=Insights]')");
        await WaitFor("!document.querySelector('#comparison') && document.querySelectorAll('.chartChoice').length===3");
        await web.ExecuteScriptAsync("qaClick('.chartChoice[value=comparison]')");
        await WaitFor("document.querySelector('.compareTab') && !document.querySelector('.compareDay')");
        await web.ExecuteScriptAsync("qaClick('.compareTab[value=first]')");
        await WaitFor("document.querySelectorAll('.compareDay').length===14");
        await web.ExecuteScriptAsync("qaClick('[data-do=estimateReview]')");
        await WaitFor("document.querySelector('.pastRanges:not([open])') && !document.querySelector('.reviewScore')");
        await web.ExecuteScriptAsync("qaClick('.pastRanges > summary')");
        await WaitFor("document.querySelector('.reviewScore strong')?.textContent==='1 of 1' && document.querySelectorAll('.estimateRow.skipped').length===1");
        await web.ExecuteScriptAsync("qaClick('#estimateReview .modalhead button')");
        await WaitFor("!document.querySelector('dialog').open");
        await web.ExecuteScriptAsync("qaClick('.compareDay')");
        await WaitFor("document.querySelector('.comparisonDate')");
        await web.ExecuteScriptAsync("qaClick('[value=Cramps][name=symptoms]')");
        await WaitFor("document.querySelector('[name=symptoms][value=Cramps]').getAttribute('aria-pressed')==='true'");
        await web.ExecuteScriptAsync("qaClick('#entry [name=impact][value=Sleep]')");
        await WaitFor("document.querySelector('#entry [name=impact][value=Sleep]').getAttribute('aria-pressed')==='true'");
        await web.ExecuteScriptAsync("qaClick('#entry .primary')");
        await WaitFor("document.querySelector('.compareDay.high')");
        // The fixed 2025 fixture falls outside the rolling Insights range.
        await web.ExecuteScriptAsync("document.querySelector('#cycleMetric').value='impact'; document.querySelector('#cycleMetric').dispatchEvent(new Event('change',{bubbles:true}))");
        await WaitFor("document.querySelector('.compareDay.high')?.getAttribute('aria-label').includes('Any disruption')");
        await web.ExecuteScriptAsync("qaClick('nav [value=Journal]')");
        await WaitFor("document.querySelector('[data-do=filterJournal]')");
        await web.ExecuteScriptAsync("qaClick('.monthJump')");
        await WaitFor("document.querySelectorAll('.journalTile').length===12 && document.querySelector('.journalTile:enabled')");
        await web.ExecuteScriptAsync("qaClick('.journalTile:enabled')");
        await WaitFor("!document.querySelector('dialog').open && document.querySelector('.oneMonth .entryrow')");
        await web.ExecuteScriptAsync("qaClick('.clearMonth')");
        await WaitFor("!document.querySelector('.oneMonth') && document.querySelector('.journalMonth')");
        await web.ExecuteScriptAsync("qaClick('[data-do=filterJournal]')");
        await WaitFor("document.querySelector('#journalFilters')");
        await web.ExecuteScriptAsync("document.querySelector('#journalFilters [name=symptom]').value='Cramps'; qaClick('#journalFilters .primary')");
        await WaitFor("document.querySelectorAll('.entryrow').length===1 && document.querySelector('.entryrow').textContent.includes('Cramps')");
        await web.ExecuteScriptAsync("qaClick('.openCalendar')");
        await WaitFor("document.querySelector('.monthGrid .selected.journalMatch') && document.querySelectorAll('.recordStep:disabled').length===2");
        await web.ExecuteScriptAsync("qaClick('.recordListLink')");
        await WaitFor("document.querySelector('.filterPill') && document.activeElement===document.querySelector('.openCalendar')");
        await web.ExecuteScriptAsync("qaClick('nav [value=Today]')");
        await web.ExecuteScriptAsync("qaClick('[data-do=log]')");
        await WaitFor("document.querySelector('#entry [name=context]')");
        await web.ExecuteScriptAsync("document.querySelector('[name=context]').value='Other change'; qaClick('#entry .primary')");
        await WaitFor("document.querySelector('[data-do=reviewChanges]')");
        await web.ExecuteScriptAsync("qaClick('header [data-do=settings]')");
        await WaitFor("document.querySelector('#settings')");
        await web.ExecuteScriptAsync("qaClick('.cyclePrefs summary')");
        await web.ExecuteScriptAsync("const calendarChoice=document.querySelector('[name=calendar]'); calendarChoice.value='fa'; calendarChoice.dispatchEvent(new Event('change',{bubbles:true}))");
        await WaitFor("!document.querySelector('#settings .end').hidden");
        await web.ExecuteScriptAsync("qaClick('#settings .primary')");
        await WaitFor("!document.querySelector('dialog').open && document.querySelector('.homeDates summary')");
        await web.ExecuteScriptAsync("qaClick('.homeDates summary')");
        await WaitFor("document.querySelector('.homeDates .grid[dir=rtl]')");
        await web.ExecuteScriptAsync("qaClick('footer .language')");
        await WaitFor("document.documentElement.lang==='fa' && document.querySelector('.hero h2').textContent==='تخمین متوقف است'");
        await WaitFor("document.fonts.check('16px Vazirmatn') && [...document.fonts].some(f=>f.family==='Vazirmatn' && f.status==='loaded')");
        await web.ExecuteScriptAsync("qaClick('header [data-do=settings]')");
        await WaitFor("document.querySelector('#settings')");
        await web.ExecuteScriptAsync("qaClick('.dataPrefs summary')");
        await web.ExecuteScriptAsync("qaClick('[data-do=backup]')");
        await WaitFor("document.querySelector('#backup')");
        await web.ExecuteScriptAsync("""
            qaPass();
            qaClick('#backup .primary');
            """);
        await WaitFor("!document.querySelector('dialog').open");
        var path = await download.WaitAsync(TimeSpan.FromSeconds(8));
        await WaitFor("document.querySelector('#toast [data-do=restore]')");
        var json = await File.ReadAllTextAsync(path);
        using var parsed = JsonDocument.Parse(json);
        if (parsed.RootElement.GetProperty("format").GetString() != "mahora-1" || json.Contains("Great") || json.Contains("Other change"))
            throw new IOException("Unexpected backup format");

        // Simulate a destination held open by another application in this disposable profile.
        var folder = Path.GetDirectoryName(path)!;
        var existing = Directory.GetFiles(folder).Order().ToArray();
        try
        {
            await FileExport.StageAsync(path, async stream => {
                await stream.WriteAsync(new byte[] { 1, 2, 3 });
                await stream.FlushAsync();
                throw new IOException("Synthetic disk full", unchecked((int)0x80070070));
            });
            throw new InvalidOperationException("Partial write reported success");
        }
        catch (IOException ex) when (ex.HResult == unchecked((int)0x80070070)) { }
        if (await File.ReadAllTextAsync(path) != json || !existing.SequenceEqual(Directory.GetFiles(folder).Order()))
            throw new IOException("Partial write damaged the previous backup");
        using (File.Open(path, FileMode.Open, FileAccess.Read, FileShare.None))
        {
            try
            {
                await FileExport.WriteAsync(path, "incomplete");
                throw new InvalidOperationException("Replaced a locked file");
            }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException) { }
        }
        if (await File.ReadAllTextAsync(path) != json || !existing.SequenceEqual(Directory.GetFiles(folder).Order()))
            throw new IOException("Backup damaged or staging file retained");
        await FileExport.WriteAsync(path, json + "\n");
        if (await File.ReadAllTextAsync(path) != json + "\n") throw new IOException("Replacement failed");
        await FileExport.WriteAsync(path, json);

        // The isolated smoke profile supplies only its own synthetic export.
        // Use the browser's file input so selection reads the actual file on disk.
        async Task ReviewBackup()
        {
            await web.ExecuteScriptAsync("qaClick('header [data-do=settings]')");
            await web.ExecuteScriptAsync("qaClick('.dataPrefs summary')");
            await web.ExecuteScriptAsync("qaClick('[data-do=restore]')");
            await WaitFor("document.querySelector('#restore input[type=file]')");
            using var document = JsonDocument.Parse(await web.CallDevToolsProtocolMethodAsync("DOM.getDocument", "{}"));
            int root = document.RootElement.GetProperty("root").GetProperty("nodeId").GetInt32();
            using var selected = JsonDocument.Parse(await web.CallDevToolsProtocolMethodAsync("DOM.querySelector",
                JsonSerializer.Serialize(new { nodeId = root, selector = "#restore input[type=file]" })));
            int node = selected.RootElement.GetProperty("nodeId").GetInt32();
            await web.CallDevToolsProtocolMethodAsync("DOM.setFileInputFiles",
                JsonSerializer.Serialize(new { nodeId = node, files = new[] {path} }));
            await WaitFor("document.querySelector('#restore input[type=file]').files[0]?.name==='Mahora.json' && !document.querySelector('#restore .fileKey').hidden");
            await web.ExecuteScriptAsync("qaPass(); qaClick('#restore .primary')");
            await WaitFor("document.querySelector('#backupReview') && !document.querySelector('[name=confirmation]')");
        }
        await WaitFor("document.querySelector('.savedMood:not([open]) summary') && !document.querySelector('.mood[aria-pressed=true]').checkVisibility()");
        await web.ExecuteScriptAsync("qaClick('.savedMood summary'); qaClick('.mood[aria-pressed=true]')");
        await WaitFor("!document.querySelector('.mood[aria-pressed=true]')");
        await ReviewBackup();
        await web.ExecuteScriptAsync("qaClick('[data-do=selectImport]')");
        await WaitFor("document.querySelectorAll('#selectImport [data-item]').length===1");
        await web.ExecuteScriptAsync("qaClick('[data-pick=missing]'); qaClick('#selectImport .primary')");
        await WaitFor("document.querySelector('#applyImport')");
        await web.ExecuteScriptAsync("qaClick('#applyImport .primary')");
        await WaitFor("!document.querySelector('dialog').open && document.querySelector('.mood[aria-pressed=true]')");
        await ReviewBackup();
        await WaitFor("!document.querySelector('[data-do=selectImport]')");
        await web.ExecuteScriptAsync("qaClick('[data-do=reviewRestore]')");
        await WaitFor("document.querySelector('#applyRestore .primary').disabled");
        await web.ExecuteScriptAsync("""
            document.querySelector('[name=confirmation]').value='REPLACE';
            document.querySelector('[name=confirmation]').dispatchEvent(new Event('input',{bubbles:true}));
            qaClick('#applyRestore .primary');
            """);
        await WaitFor("!document.querySelector('dialog').open && document.querySelector('.mood[aria-pressed=true]')");
        await web.ExecuteScriptAsync("if (!document.querySelector('.homeDates details').open) qaClick('.homeDates summary')");
        await WaitFor("document.querySelector('.homeDates .grid[dir=rtl]') && document.querySelector('[data-do=reviewChanges]')");
        power(Microsoft.Win32.PowerModes.Suspend);
        await WaitFor("document.querySelector('#uncover') && getComputedStyle(document.querySelector('#root')).visibility==='hidden'");
        power(Microsoft.Win32.PowerModes.Resume);
        await WaitFor("document.querySelector('#uncover') && getComputedStyle(document.querySelector('#root')).visibility==='hidden'");
        await web.ExecuteScriptAsync("qaClick('#uncover')");
        await WaitFor("!document.querySelector('#screenCover')");
        await web.ExecuteScriptAsync("qaClick('header [data-do=settings]')");
        await WaitFor("document.querySelector('.screenRow')");
        await web.ExecuteScriptAsync("qaClick('.screenRow')");
        await WaitFor("document.querySelector('#screen')");
        await web.ExecuteScriptAsync("document.querySelector('#screen [value=lock]').checked=true; qaClick('#screen .primary')");
        await WaitFor("!document.querySelector('dialog').open");
        session(Microsoft.Win32.SessionSwitchReason.SessionLock);
        await WaitFor("document.querySelector('#unlock')");
        session(Microsoft.Win32.SessionSwitchReason.SessionUnlock);
        await WaitFor("document.querySelector('#unlock') && !document.querySelector('.hero')");
        await web.ExecuteScriptAsync("""
            window.chrome.webview.addEventListener('message',e=>{
                if(e.data==='smoke-reminded')window.qaReminderReceived=true;
            });
            localStorage.setItem('mahora-reminder-v1',JSON.stringify({time:'00:00',from:'2000-01-01',system:true}));
            document.dispatchEvent(new Event('visibilitychange'));
            """);
        await WaitFor("window.qaReminderReceived && document.querySelector('#unlock')");
    }
}
