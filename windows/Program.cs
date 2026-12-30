using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

internal static class Program
{
    [STAThread]
    static void Main(string[] args)
    {
        var startup = System.Diagnostics.Stopwatch.StartNew();
        bool smoke = args.Contains("--smoke-test");
        if (smoke) Environment.ExitCode = 1;
        ApplicationConfiguration.Initialize();
        using var testProfile = smoke ? new TestProfile() : null;
        using var window = new Form
        {
            Text = "Mahora",
            Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath),
            ClientSize = new Size(1280, 925),
            MinimumSize = new Size(370, 550),
            StartPosition = FormStartPosition.CenterScreen,
            BackColor = Color.FromArgb(252, 249, 248)
        };
        var browser = new WebView2 { Dock = DockStyle.Fill, AllowExternalDrop = false };
        window.Controls.Add(browser);
        using var clock = new System.Windows.Forms.Timer { Interval = 30_000 };
        using var hideIcon = new System.Windows.Forms.Timer { Interval = 45_000 };
        using var tray = new NotifyIcon { Text = "Mahora", Icon = window.Icon };
        tray.BalloonTipClicked += (_, _) => {
            if (window.WindowState == FormWindowState.Minimized) window.WindowState = FormWindowState.Normal;
            window.Activate();
        };
        hideIcon.Tick += (_, _) => { tray.Visible = false; hideIcon.Stop(); };
        window.Load += async (_, _) =>
        {
            try
            {
                string profile = testProfile?.FullName ??
                    Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Mahora", "Profile");
                var env = await CoreWebView2Environment.CreateAsync(userDataFolder: profile);
                await browser.EnsureCoreWebView2Async(env);
                var web = browser.CoreWebView2;
                web.Settings.AreDevToolsEnabled = false;
                web.Settings.IsGeneralAutofillEnabled = false;
                web.Settings.IsPasswordAutosaveEnabled = false;
                web.Settings.IsWebMessageEnabled = true;
                web.Settings.AreHostObjectsAllowed = false;
                web.Settings.AreDefaultContextMenusEnabled = false;
                web.NewWindowRequested += (_, e) => e.Handled = true;
                web.PermissionRequested += (_, e) => e.State = CoreWebView2PermissionState.Deny;
                const string home = "https://mahora.local/index.html";
                var export = smoke ? new TaskCompletionSource<string>(TaskCreationOptions.RunContinuationsAsynchronously) : null;
                bool persian = false;
                web.WebMessageReceived += async (_, e) =>
                {
                    if (e.Source != home || web.Source != home) return;
                    if (e.WebMessageAsJson is "\"language-en\"" or "\"language-fa\"")
                    {
                        persian = e.WebMessageAsJson == "\"language-fa\"";
                        return;
                    }
                    if (e.WebMessageAsJson is "\"daily-check-in\"" or "\"daily-check-in-fa\"")
                    {
                        if (!smoke)
                        {
                            hideIcon.Stop();
                            tray.Visible = true;
                            tray.ShowBalloonTip(10000, persian ? "ماهورا" : "Mahora", persian ? "وقت ثبت روزانه است" : "Time for a check-in", ToolTipIcon.None);
                            hideIcon.Start();
                        }
                        else web.PostWebMessageAsString("smoke-reminded");
                        return;
                    }
                    var result = await FileExport.SaveAsync(window, e, smoke ? profile : null, export, persian);
                    if (result != null && !browser.IsDisposed && web.Source == home)
                        web.PostWebMessageAsString(result);
                };
                // Wake the page even when WebView2 throttles background timers.
                clock.Tick += (_, _) => {
                    if (!browser.IsDisposed && web.Source == home) web.PostWebMessageAsString("clock");
                };
                clock.Start();
                void Signal(bool leaving)
                {
                    if (window.IsDisposed || browser.IsDisposed || !window.IsHandleCreated) return;
                    if (window.InvokeRequired)
                    {
                        try { window.BeginInvoke(() => Signal(leaving)); }
                        catch (InvalidOperationException) { /* The window closed during the notification. */ }
                        return;
                    }
                    if (web.Source == home) web.PostWebMessageAsString(leaving ? "background" : "foreground");
                }
                window.Deactivate += (_, _) => Signal(true);
                window.Activated += (_, _) => Signal(false);
                void PowerChanged(object? sender, Microsoft.Win32.PowerModeChangedEventArgs e)
                {
                    if (e.Mode == Microsoft.Win32.PowerModes.Suspend) Signal(true);
                    if (e.Mode == Microsoft.Win32.PowerModes.Resume) Signal(false);
                }
                void SessionChanged(object? sender, Microsoft.Win32.SessionSwitchEventArgs e)
                {
                    if (e.Reason is Microsoft.Win32.SessionSwitchReason.SessionLock
                        or Microsoft.Win32.SessionSwitchReason.RemoteDisconnect
                        or Microsoft.Win32.SessionSwitchReason.ConsoleDisconnect) Signal(true);
                    if (e.Reason is Microsoft.Win32.SessionSwitchReason.SessionUnlock
                        or Microsoft.Win32.SessionSwitchReason.RemoteConnect
                        or Microsoft.Win32.SessionSwitchReason.ConsoleConnect) Signal(false);
                }
                Microsoft.Win32.SystemEvents.PowerModeChanged += PowerChanged;
                Microsoft.Win32.SystemEvents.SessionSwitch += SessionChanged;
                window.FormClosed += (_, _) => {
                    Microsoft.Win32.SystemEvents.PowerModeChanged -= PowerChanged;
                    Microsoft.Win32.SystemEvents.SessionSwitch -= SessionChanged;
                };
                bool closing = false, checking = false;
                window.FormClosing += async (_, e) =>
                {
                    if (closing || e.CloseReason != CloseReason.UserClosing || web.Source != home) return;
                    e.Cancel = true;
                    if (checking) return;
                    checking = true;
                    bool proceed;
                    try
                    {
                        var result = await web.ExecuteScriptAsync(
                            "window.dispatchEvent(new Event('mahora-window-close',{cancelable:true}))")
                            .WaitAsync(TimeSpan.FromSeconds(5));
                        proceed = result == "true";
                    }
                    catch (Exception)
                    {
                        if (window.IsDisposed) return;
                        proceed = MessageBox.Show(window, persian
                            ? "بررسی تغییرات ذخیره‌نشده ممکن نیست. پنجره بسته شود؟"
                            : "Unable to check for unsaved changes. Close the window anyway?",
                            "Mahora", MessageBoxButtons.YesNo, MessageBoxIcon.Warning,
                            MessageBoxDefaultButton.Button2) == DialogResult.Yes;
                    }
                    finally { checking = false; }
                    if (!proceed || window.IsDisposed) return;
                    closing = true;
                    window.BeginInvoke(window.Close);
                };
                window.FormClosed += (_, _) => clock.Stop();
                web.NavigationStarting += (_, e) => e.Cancel = e.Uri != home;
                web.SetVirtualHostNameToFolderMapping("mahora.local",
                    Path.Combine(AppContext.BaseDirectory, "web"), CoreWebView2HostResourceAccessKind.Deny);
                if (smoke)
                {
                    var exited = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
                    env.BrowserProcessExited += (_, _) => exited.TrySetResult();
                    web.NavigationCompleted += async (_, e) =>
                    {
                        try
                        {
                            if (!e.IsSuccess) throw new IOException("Navigation failed");
                            await Smoke.CheckAsync(web, export!.Task, env, window.Handle, browser, startup,
                                mode => PowerChanged(null, new Microsoft.Win32.PowerModeChangedEventArgs(mode)),
                                reason => SessionChanged(null, new Microsoft.Win32.SessionSwitchEventArgs(reason)));
                            if (args.Contains("--transfer-test"))
                            {
                                // The transfer runner needs only the synthetic encrypted export.
                                string folder = Path.Combine(Path.GetTempPath(), "MahoraSmoke", Guid.NewGuid().ToString());
                                Directory.CreateDirectory(folder);
                                string copy = Path.Combine(folder, "Mahora.json");
                                File.Copy(await export.Task, copy);
                                Console.Error.WriteLine("Synthetic transfer file: " + copy);
                            }
                            Environment.ExitCode = 0;
                        }
                        catch (Exception failure)
                        {
                            Console.Error.WriteLine(failure);
                        }
                        finally
                        {
                            // Pump WebView2 shutdown messages before the temporary profile
                            // is removed. Returning from Main first can leave its lock held.
                            closing = true;
                            clock.Stop();
                            browser.Dispose();
                            try { await exited.Task.WaitAsync(TimeSpan.FromSeconds(30)); }
                            catch (TimeoutException)
                            {
                                Console.Error.WriteLine("WebView2 did not exit after the smoke check");
                                Environment.ExitCode = 1;
                            }
                            window.Close();
                        }
                    };
                }
                web.Navigate(home);
            }
            catch (Exception e)
            {
                if (!smoke) MessageBox.Show(window, "Mahora could not start. Check Microsoft Edge WebView2.\n" + e.Message, "Mahora");
                window.Close();
            }
        };
        Application.Run(window);
    }
}
