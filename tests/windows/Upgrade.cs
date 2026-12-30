using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Text.RegularExpressions;

// Two packaged clients, a single synthetic profile, and a full WebView2 shutdown in between.
internal static class Upgrade
{
    public static int Run(string[] args)
    {
        if (args.Length != 3 || args[0] != "--upgrade") return 2;
        using var timeout = new System.Threading.Timer(_ => Environment.Exit(3), null, 180000, Timeout.Infinite);
        ApplicationConfiguration.Initialize();
        using var owner = new Form { ShowInTaskbar = false, Opacity = 0, ClientSize = new Size(960,800) };
        int code = 1;
        owner.Shown += async (_,_) => {
            try
            {
                string VersionOf(string root) {
                    var source = File.ReadAllText(Path.Combine(root,"offline.js"));
                    string version = Regex.Match(source, @"export const version = '(\d+\.\d+\.\d+)'").Groups[1].Value;
                    return version.Length > 0 ? version : throw new IOException("Missing archive version");
                }
                var previous = VersionOf(args[1]);
                var current = VersionOf(args[2]);
                if (Version.Parse(previous) >= Version.Parse(current)) throw new IOException("Expected newer second archive");
                await using (var profile = new TestProfile())
                {
                    var original = await Exercise(owner, profile.FullName, args[1], previous, null);
                    await Exercise(owner, profile.FullName, args[2], current, original);
                }
                Console.Error.WriteLine($"PASS WebView2 upgrade {previous} to {current}, encrypted record, unlock, reminder and edit");
                code = 0;
            }
            catch (Exception ex) { Console.Error.WriteLine(ex); }
            finally { owner.Close(); }
        };
        Application.Run(owner);
        return code;
    }

    static async Task<string> Exercise(Form owner, string profile, string root, string version, string? original)
    {
        const string home = "https://mahora.local/index.html";
        var env = await CoreWebView2Environment.CreateAsync(userDataFolder:profile);
        var exited = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        env.BrowserProcessExited += (_,_) => exited.TrySetResult();
        using var view = new WebView2 { Dock = DockStyle.Fill };
        owner.Controls.Add(view);
        await view.EnsureCoreWebView2Async(env);
        var web = view.CoreWebView2;
        web.Settings.IsPasswordAutosaveEnabled = false;
        web.Settings.IsGeneralAutofillEnabled = false;
        web.NavigationStarting += (_,e) => e.Cancel = e.Uri != home;
        web.NewWindowRequested += (_,e) => e.Handled = true;
        web.SetVirtualHostNameToFolderMapping("mahora.local", Path.GetFullPath(root), CoreWebView2HostResourceAccessKind.Deny);
        var loaded = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
        web.NavigationCompleted += (_,e) => loaded.TrySetResult(e.IsSuccess);
        Console.Error.WriteLine($"Opening WebView2 version {version}");
        web.Navigate(home);
        if (!await loaded.Task.WaitAsync(TimeSpan.FromSeconds(45))) throw new IOException("Load failed");
        Task<string> Js(string source) => web.ExecuteScriptAsync(source);
        async Task WaitFor(string condition) {
            for (int i=0;i<100;i++) {
                if (await Js("!!("+condition+")") == "true") return;
                await Task.Delay(100);
            }
            throw new IOException("Timed out checking "+condition);
        }
        await Js("window.q=s=>document.querySelector(s); window.tap=s=>q(s).click()");
        const string record = "localStorage.getItem('mahora-v1')";
        const string snapshot = "JSON.stringify([localStorage.getItem('mahora-v1'),localStorage.getItem('mahora-reminder-v1')])";
        if (original == null)
        {
            await WaitFor("q('.startDates') && !localStorage.getItem('mahora-v1')");
            await Js("tap('.startDates [data-do=startPeriod]')");
            await WaitFor("q('#privacy')");
            await Js("for(const i of document.querySelectorAll('#privacy [type=password]')) i.value='synthetic-upgrade-test';tap('#privacy .primary')");
            await WaitFor("q('header [data-do=lock]')");
            await WaitFor("!q('dialog').open");
            await Js("tap('header [data-do=reminder]'); tap('#reminder [name=enabled]')");
            await WaitFor("q('#reminder [name=system]').checked");
            await Js("tap('.repeatBlock summary');tap('.repeatDay[value=\"0\"]');tap('#reminder [name=system]');tap('#reminder .primary')");
            await WaitFor("!q('dialog').open && JSON.parse(localStorage.getItem('mahora-reminder-v1'))?.days===126");
        }
        else
        {
            await WaitFor("q('#unlock') && !q('.hero')");
            if (await Js(snapshot) != original) throw new IOException("Stored ciphertext or reminder changed");
            await Js("q('#unlock input').value='synthetic-upgrade-test';tap('#unlock .primary')");
            await WaitFor("q('header [data-do=lock]')");
            await Js("tap('[data-do=log]')");
            await WaitFor("q('#entry [name=flow][aria-pressed=true]')");
            await Js("const note=q('#entry textarea');note.value='Synthetic upgrade edit';note.dispatchEvent(new Event('input',{bubbles:true}));tap('#entry .end .primary')");
            await WaitFor("!q('dialog').open");
            if (await Js(snapshot) == original) throw new IOException("The new edit did not persist");
            await Js("tap('[data-do=log]')");
            await WaitFor("q('#entry textarea')?.value==='Synthetic upgrade edit'");
            await Js("tap('#entry .modalhead button')");
        }
        await WaitFor($"JSON.parse({record}).format==='mahora-1' && !{record}.includes('Synthetic')");
        await Js("tap('header [data-do=settings]')");
        await WaitFor($"q('.storageRow')?.textContent.includes('{version}')");
        var saved = await Js(snapshot);
        view.Dispose();
        await exited.Task.WaitAsync(TimeSpan.FromSeconds(15));
        return saved;
    }
}
