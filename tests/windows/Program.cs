using System.Runtime.InteropServices;
using System.Text;

// A separate test executable. It only addresses dialogs owned by this test's
// window, in this process, with a matching title. Never type into the desktop.
internal static class Program
{
    [DllImport("user32.dll")] static extern IntPtr GetLastActivePopup(IntPtr owner);
    [DllImport("user32.dll")] static extern IntPtr GetActiveWindow();
    [DllImport("user32.dll")] static extern IntPtr GetDlgItem(IntPtr window, int id);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr handle, out uint process);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    static extern int GetWindowText(IntPtr handle, StringBuilder value, int capacity);
    [DllImport("user32.dll")] static extern bool PostMessage(IntPtr handle, uint message, IntPtr command, IntPtr data);

    private static void Exercise(Form owner, FileDialog picker, string path, bool cancel)
    {
        using (picker)
        using (var timer = new System.Windows.Forms.Timer { Interval = 500 })
        {
            picker.ClientGuid = Guid.NewGuid();
            picker.InitialDirectory = Path.GetDirectoryName(path);
            picker.FileName = Path.GetFileName(path);
            picker.RestoreDirectory = true;
            picker.AddToRecent = false;
            picker.FileOk += (_, e) => e.Cancel = cancel || !string.Equals(
                Path.GetFullPath(picker.FileName), path, StringComparison.OrdinalIgnoreCase);
            timer.Tick += (_, _) => {
                var popup = GetLastActivePopup(owner.Handle);
                if (popup == IntPtr.Zero || popup == owner.Handle) popup = GetActiveWindow();
                if (popup == IntPtr.Zero || popup == owner.Handle) return;
                GetWindowThreadProcessId(popup, out uint pid);
                if (pid != Environment.ProcessId) return;
                var title = new StringBuilder(160);
                GetWindowText(popup, title, title.Capacity);
                if (title.ToString() != picker.Title) return;
                var button = GetDlgItem(popup, cancel ? 2 : 1);
                if (button != IntPtr.Zero) PostMessage(button, 0x00F5, 0, IntPtr.Zero);
                else PostMessage(popup, 0x0111, cancel ? 2 : 1, IntPtr.Zero);
            };
            Console.Error.WriteLine($"Testing {picker.Title}, cancel={cancel}");
            timer.Start();
            var result = picker.ShowDialog(owner);
            timer.Stop();
            if (result != (cancel ? DialogResult.Cancel : DialogResult.OK))
                throw new IOException("Unexpected file dialog result");
            if (!cancel && !string.Equals(picker.FileName, path, StringComparison.OrdinalIgnoreCase))
                throw new IOException("Unexpected file selected");
        }
    }

    [STAThread]
    static int Main(string[] args)
    {
        if (args.Length == 1 && args[0] == "--web-picker") return WebPicker.Run();
        if (args.Length == 2 && args[0] == "--history") return History.Run(args[1]);
        if (args.Length != 0) return Upgrade.Run(args);
        using var timeout = new System.Threading.Timer(_ => {
            Console.Error.WriteLine("Timed out waiting for an owned system dialog");
            Environment.Exit(2);
        }, null, 45000, Timeout.Infinite);
        var directory = Directory.CreateTempSubdirectory("MahoraDialogTest-");
        var path = Path.Combine(directory.FullName, "Mahora.json");
        try
        {
            ApplicationConfiguration.Initialize();
            using var owner = new Form { ShowInTaskbar = false, Opacity = 0 };
            owner.Show();
            Exercise(owner, FileExport.CreatePicker("Mahora.json", false, false), path, true);
            if (File.Exists(path)) throw new IOException("Cancellation left a file");
            Exercise(owner, FileExport.CreatePicker("Mahora.json", false, true), path, false);
            const string sample = "{\"synthetic\":true}";
            Task.Run(() => FileExport.WriteAsync(path, sample)).GetAwaiter().GetResult();
            Exercise(owner, new OpenFileDialog { Title = "Open synthetic backup" }, path, true);
            Exercise(owner, new OpenFileDialog { Title = "Open synthetic backup" }, path, false);
            if (File.ReadAllText(path) != sample) throw new IOException("File changed");
            byte[] expected = Encoding.UTF8.GetBytes(new string('x', 32768) + "نمونه");
            foreach (var bad in new[] { expected[..^1], new byte[expected.Length], new byte[expected.Length+1] })
            {
                bool rejected = false;
                try { Task.Run(() => FileExport.StageAsync(path, file => file.WriteAsync(bad).AsTask(), expected)).GetAwaiter().GetResult(); }
                catch (IOException) { rejected = true; }
                if (!rejected || File.ReadAllText(path) != sample || directory.GetFiles().Length != 1)
                    throw new IOException("Damaged staging write affected a previous export");
            }
            Task.Run(() => FileExport.WriteAsync(path, Encoding.UTF8.GetString(expected))).GetAwaiter().GetResult();
            if (!File.ReadAllBytes(path).SequenceEqual(expected)) throw new IOException("Replacement contents changed");
            Console.Error.WriteLine("PASS Windows verified overwrite and rejection of truncated, changed and extended files");
            Console.Error.WriteLine("PASS Windows Save As and Open, cancel and accept, English and Persian picker titles");
            return 0;
        }
        catch (Exception ex) { Console.Error.WriteLine(ex); return 1; }
        finally
        {
            File.Delete(path);
            directory.Delete();
        }
    }
}
