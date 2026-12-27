using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

// Operate only the dialog belonging to the isolated WebView2 test. No global
// key presses, clipboard writes or discovery of other desktop windows.
internal static class WebPicker
{
    [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr h, uint flag);
    [DllImport("user32.dll")] static extern IntPtr GetDlgItem(IntPtr h, int id);
    [DllImport("user32.dll")] static extern int GetDlgCtrlID(IntPtr h);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsWindowEnabled(IntPtr h);
    [DllImport("user32.dll")] static extern IntPtr GetParent(IntPtr h);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr h,StringBuilder name,int size);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern IntPtr SendMessageTimeout(IntPtr h, uint msg, IntPtr w, string text, uint flags, uint timeout, out IntPtr result);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern IntPtr SendMessageTimeout(IntPtr h, uint msg, IntPtr w, StringBuilder text, uint flags, uint timeout, out IntPtr result);
    [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h,uint msg,IntPtr w,IntPtr l);
    delegate bool Child(IntPtr h,IntPtr data);
    [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr h,Child callback,IntPtr data);
    [DllImport("user32.dll")] static extern bool EnumThreadWindows(uint id,Child callback,IntPtr data);
    static string ClassName(IntPtr handle) {
        var buffer = new StringBuilder(128);
        GetClassName(handle,buffer,buffer.Capacity);
        return buffer.ToString();
    }

    public static int Run() {
        using var timeout = new System.Threading.Timer(_=>Environment.Exit(3),null,105000,Timeout.Infinite);
        var profile = Directory.CreateTempSubdirectory("MahoraPicker-");
        ApplicationConfiguration.Initialize();
        using var owner = new Form {ShowInTaskbar=false,Opacity=0,ClientSize=new Size(880,760)};
        int result=1;
        owner.Shown += async (_,_) => {
            try {
                await Exercise(owner,profile.FullName);
                result=0;
            } catch (Exception ex) {Console.Error.WriteLine(ex);}
            finally {owner.Close();}
        };
        Application.Run(owner);
        return result;
    }

    static async Task Exercise(Form owner,string profile) {
        const string home="https://mahora.local/index.html";
        string client=Path.GetFullPath("artifacts/windows/web");
        if (!File.Exists(Path.Combine(client,"index.html"))) throw new IOException("Run from the repository after publishing Windows");
        using var view=new WebView2 {Dock=DockStyle.Fill};
        owner.Controls.Add(view);
        await view.EnsureCoreWebView2Async(await CoreWebView2Environment.CreateAsync(userDataFolder:profile));
        var web=view.CoreWebView2;
        web.Settings.IsPasswordAutosaveEnabled=false;
        web.Settings.IsGeneralAutofillEnabled=false;
        web.Settings.AreDevToolsEnabled=false;
        web.NavigationStarting+=(_,e)=>e.Cancel=e.Uri!=home;
        web.NewWindowRequested+=(_,e)=>e.Handled=true;
        web.PermissionRequested+=(_,e)=>e.State=CoreWebView2PermissionState.Deny;
        web.SetVirtualHostNameToFolderMapping("mahora.local",client,CoreWebView2HostResourceAccessKind.Deny);
        var loaded=new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
        web.NavigationCompleted+=(_,e)=>loaded.TrySetResult(e.IsSuccess);
        web.Navigate(home);
        if(!await loaded.Task.WaitAsync(TimeSpan.FromSeconds(35)))throw new IOException("Page load failed");
        async Task Wait(string test) {
            for(int i=0;i<100;i++){
                if(await web.ExecuteScriptAsync("!!("+test+")")=="true")return;
                await Task.Delay(100);
            }
            throw new IOException("Timed out checking "+test);
        }
        await web.ExecuteScriptAsync("window.q=s=>document.querySelector(s)");
        await Wait("q('footer [data-do=restore]') && !localStorage.getItem('mahora-v1')");
        await web.ExecuteScriptAsync("""
            (async()=>{
              const {makeKey,seal}=await import('./vault.js');
              const {blank,todayKey}=await import('./model.js');
              const data=blank();data.days[todayKey()]={pain:0,note:'Fictional practice note'};
              window.practiceFile=JSON.stringify(await seal(data,await makeKey('synthetic-picker-only')));
            })();
            q('footer [data-do=restore]').click();
            """);
        await Wait("window.practiceFile && q('#restore input[type=file]')");
        await web.ExecuteScriptAsync("window.fileCancelCount=0;q('#restore [name=file]').addEventListener('cancel',()=>fileCancelCount++)");
        var file=Path.Combine(profile,"Practice-"+Guid.NewGuid().ToString("N")+".json");
        string bytes=JsonSerializer.Deserialize<string>(await web.ExecuteScriptAsync("window.practiceFile"))!;
        await File.WriteAllTextAsync(file,bytes);
        try {
            int cancelled=0;
            bool selected=false;
            foreach(bool cancel in new[]{true,false,true}) {
                var popup=HandleOwnedPicker(owner.Handle,web,file,cancel);
                view.Focus();
                var position=JsonSerializer.Deserialize<double[]>(await web.ExecuteScriptAsync("(()=>{const b=q('.filePicker');b.scrollIntoView({block:'center'});const r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()"))!;
                foreach(var type in new[]{"mousePressed","mouseReleased"})
                    await web.CallDevToolsProtocolMethodAsync("Input.dispatchMouseEvent",JsonSerializer.Serialize(new {
                        type, x=position[0],y=position[1],button="left",clickCount=1
                    }));
                await popup;
                if(cancel) {
                    await Wait($"window.fileCancelCount==={++cancelled}");
                    if(await web.ExecuteScriptAsync("!!q('dialog[open] #restore')")!="true")
                        throw new IOException("File input cancel closed the backup form");
                }
                await web.ExecuteScriptAsync("q('#uncover')?.click()");
                if(!cancel)selected=true;
                if(!selected)await Wait("q('#restore [name=file]').files.length===0 && q('#restore [name=password]').disabled");
                else await Wait("q('#restore [name=file]').files.length===1 && !q('#restore [name=password]').disabled");
                Console.Error.WriteLine(cancel?(selected?"PASS cancelled change retains selected file":"PASS native WebView2 picker cancellation"):"PASS native WebView2 selection");
            }
            await web.ExecuteScriptAsync("q('#restore [name=password]').value='synthetic-picker-only';q('#restore .primary').click()");
            await Wait("q('#backupReview .verified') && !localStorage.getItem('mahora-v1')");
            if(await File.ReadAllTextAsync(file)!=bytes)throw new IOException("Source file changed");
            Console.Error.WriteLine("PASS verified encrypted backup with no automatic restore");
        } finally {File.Delete(file);}
    }

    static async Task HandleOwnedPicker(IntPtr owner,CoreWebView2 web,string file,bool cancel) {
        IntPtr dialog=IntPtr.Zero;
        for(int i=0;i<80;i++) {
            await Task.Delay(150);
            // Current WebView2 opens this dialog on a utility process thread.
            // Require both an isolated WebView2 process and this exact top-level owner.
            var matches=new HashSet<IntPtr>();
            foreach(var info in web.Environment.GetProcessInfos()){
                if(info.Kind!=CoreWebView2ProcessKind.Utility && info.Kind!=CoreWebView2ProcessKind.Browser)continue;
                try {
                    using var process=System.Diagnostics.Process.GetProcessById(info.ProcessId);
                    foreach(System.Diagnostics.ProcessThread thread in process.Threads)
                        EnumThreadWindows((uint)thread.Id,(h,_)=>{
                            GetWindowThreadProcessId(h,out uint pid);
                            if(pid==info.ProcessId && IsWindowVisible(h) && GetAncestor(h,3)==owner && ClassName(h)=="#32770")
                                matches.Add(h);
                            return true;
                        },0);
                } catch(ArgumentException) { /* A utility process has already ended. */ }
            }
            if(matches.Count!=1)continue;
            var popup=matches.Single();
            var button=GetDlgItem(popup,cancel?2:1);
            if(button==IntPtr.Zero || !IsWindowEnabled(button))continue;
            dialog=popup;
            if(!cancel) {
                IntPtr edit=IntPtr.Zero;
                EnumChildWindows(popup,(h,_)=>{
                    if(ClassName(h)=="Edit" && IsWindowVisible(h)) {
                        var parent=GetParent(h);
                        if(GetDlgCtrlID(parent)==1148 || GetDlgCtrlID(GetParent(parent))==1148)edit=h;
                    }
                    return true;
                },IntPtr.Zero);
                if(edit==IntPtr.Zero)continue;
                var read=new StringBuilder(file.Length+10);
                if(SendMessageTimeout(edit,0x000C,0,file,2,1000,out _)==IntPtr.Zero ||
                   SendMessageTimeout(edit,0x000D,read.Capacity,read,2,1000,out _)==IntPtr.Zero ||
                   read.ToString()!=file)throw new IOException("Unexpected file field");
            }
            if(!PostMessage(button,0x00F5,0,0))throw new IOException("Could not operate owned dialog");
            for(int j=0;j<60;j++){
                await Task.Delay(100);
                if(!IsWindowVisible(popup))return;
            }
            throw new IOException("Owned dialog did not close");
        }
        throw new IOException(dialog==IntPtr.Zero?"WebView2 picker unavailable":"File name field unavailable");
    }
}
