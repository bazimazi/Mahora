using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Diagnostics;
using System.Text.Json;

// Run the packaged client on the same origin as Mahora, with disposable profiles.
// Nothing is injected into a user's journal or the distributed application.
internal static class History
{
    const string Home = "https://mahora.local/index.html";

    public static int Run(string root)
    {
        if (!File.Exists(Path.Combine(root,"index.html"))) return 2;
        using var timeout = new System.Threading.Timer(_ => Environment.Exit(3), null, 360000, Timeout.Infinite);
        ApplicationConfiguration.Initialize();
        using var owner = new Form { ShowInTaskbar = false, Opacity = 0, ClientSize = new Size(960,800) };
        int code = 1;
        owner.Shown += async (_,_) => {
            try
            {
                var source = await File.ReadAllTextAsync(Path.Combine(AppContext.BaseDirectory,"history.js"));
                foreach (var language in new[]{"en","fa"})
                {
                    await using var profile = new TestProfile();
                    await Exercise(owner,root,profile.FullName,language,source,true);
                    await Exercise(owner,root,profile.FullName,language,source,false);
                }
                code = 0;
            }
            catch (Exception ex) { Console.Error.WriteLine(ex); }
            finally { owner.Close(); }
        };
        Application.Run(owner);
        return code;
    }

    static async Task Exercise(Form owner,string root,string profile,string language,string source,bool seed)
    {
        var clock = Stopwatch.StartNew();
        var env = await CoreWebView2Environment.CreateAsync(userDataFolder:profile);
        var exited = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        env.BrowserProcessExited += (_,_) => exited.TrySetResult();
        using var view = new WebView2 { Dock = DockStyle.Fill };
        owner.Controls.Add(view);
        await view.EnsureCoreWebView2Async(env);
        var web = view.CoreWebView2;
        web.Settings.IsPasswordAutosaveEnabled = false;
        web.Settings.IsGeneralAutofillEnabled = false;
        web.NavigationStarting += (_,e) => e.Cancel = e.Uri != Home;
        web.NewWindowRequested += (_,e) => e.Handled = true;
        web.PermissionRequested += (_,e) => e.State = CoreWebView2PermissionState.Deny;
        web.SetVirtualHostNameToFolderMapping("mahora.local",Path.GetFullPath(root),CoreWebView2HostResourceAccessKind.Deny);
        var loaded = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
        web.NavigationCompleted += (_,e) => loaded.TrySetResult(e.IsSuccess);
        web.Navigate(Home);
        if (!await loaded.Task.WaitAsync(TimeSpan.FromSeconds(45))) throw new IOException("Navigation failed");
        var selector = seed ? ".startDates" : "#unlock input";
        while(await web.ExecuteScriptAsync($"!!document.querySelector('{selector}')") != "true")
        {
            if(clock.Elapsed.TotalSeconds>60) throw new TimeoutException("Initial controls missing");
            await Task.Delay(20);
        }
        var launchMs = clock.ElapsedMilliseconds;
        await web.ExecuteScriptAsync($"window.historyWindows='{language}'; window.historyAfterSeed={(seed?"false":"true")};"+source);
        while(true)
        {
            var json = await web.ExecuteScriptAsync("window.historyResult || null");
            if (json != "null")
            {
                using var result=JsonDocument.Parse(json);
                var metrics=result.RootElement;
                if (metrics.TryGetProperty("error",out var error)) throw new IOException(error.GetString());
                if (seed && !metrics.GetProperty("seeded").GetBoolean()) throw new IOException("Missing seed");
                if (!seed)
                {
                    foreach (var metric in new[]{"unlockMs","calendarP95Ms","editorP95Ms","saveP95Ms","calendarMaxMs","editorMaxMs","saveMaxMs",
                        "editorWorkP95Ms","editorWorkMaxMs","saveGapP95Ms","saveGapMaxMs","initialMonthDays",
                        "firstEditorMs","firstEditorWorkMs","repeatEditorMaxMs","todayP95Ms","todayMaxMs",
                        "todayWorkP95Ms","todayWorkMaxMs","initialHomeDates","expandTodayMs",
                        "prepareP95Ms","encryptP95Ms","persistP95Ms","finishP95Ms",
                        "prepareMaxMs","encryptMaxMs","persistMaxMs","finishMaxMs",
                        "lockRequests","dispatchP95Ms","dispatchMaxMs","lockWaitP95Ms","lockWaitMaxMs",
                        "firstCloseMs","firstRefreshMs","firstFrameWaitMs","firstFrameTwoMs","firstFrameThreeMs",
                        "closeP95Ms","refreshP95Ms","frameWaitP95Ms","frameTwoP95Ms","frameThreeP95Ms",
                        "firstSaveMs","firstVerifiedMs","verifiedP95Ms","verifiedMaxMs","verifiedAtSlowestMs","finishAtSlowestMs",
                        "slowestEdit","dispatchAtSlowestMs","lockWaitAtSlowestMs","prepareAtSlowestMs","saveGapAtSlowestMs"})
                        if (metrics.GetProperty(metric).GetInt32()<0) throw new IOException("Invalid timing");
                    Console.WriteLine($"PASS {language} WebView2 1825 days, 20 edits, relock and comparison. Start to unlock form {launchMs} ms. {json}");
                }
                break;
            }
            if(clock.Elapsed.TotalSeconds>120) throw new TimeoutException("History test stalled");
            await Task.Delay(100);
        }
        view.Dispose();
        await exited.Task.WaitAsync(TimeSpan.FromSeconds(15));
    }
}
