using Microsoft.Web.WebView2.Core;

internal static class FileExport
{
    // Accept data only. The document never supplies a filesystem path.
    public static async Task<string?> SaveAsync(Form window, CoreWebView2WebMessageReceivedEventArgs message,
        string? testProfile, TaskCompletionSource<string>? completion, bool persian)
    {
        string? id = null;
        try
        {
            string payload = message.TryGetWebMessageAsString();
            if (payload.Length < 34 || payload[32] != '\n' || !Guid.TryParseExact(payload[..32], "N", out _))
                return null;
            id = payload[..32];
            string text = payload[33..];
            const string recoveryPrefix = "recovery\n";
            bool recovery = text.StartsWith(recoveryPrefix, StringComparison.Ordinal);
            if (recovery) text = text[recoveryPrefix.Length..];
            bool report = !recovery && text.StartsWith("Mahora | Visit summary\n", StringComparison.Ordinal);
            if (text.Length > (report ? 2_000_000 : 10_000_000) ||
                (!report && !text.StartsWith("{\"format\":\"mahora-1\"", StringComparison.Ordinal)))
                throw new InvalidDataException("Unknown file type.");

            // Open the system dialog after leaving the WebView callback.
            await Task.Yield();
            string name = report ? "Visit-summary.txt" : recovery ? "Mahora-recovery.json" : "Mahora.json";
            string path;
            if (testProfile != null) path = Path.Combine(testProfile, name);
            else
            {
                using var picker = CreatePicker(name, report, persian);
                if (picker.ShowDialog(window) != DialogResult.OK) return $"file:{id}:cancelled";
                path = picker.FileName;
            }

            await WriteAsync(path, text);
            completion?.TrySetResult(path);
            return $"file:{id}:saved";
        }
        catch (Exception error)
        {
            completion?.TrySetException(error);
            return id == null ? null : $"file:{id}:failed";
        }
    }

    internal static SaveFileDialog CreatePicker(string name, bool report, bool persian) => new()
    {
        Title = persian ? (report ? "ذخیره خلاصه بدون رمزگذاری" : "ذخیره نسخه پشتیبان رمزگذاری‌شده") : (report ? "Save unencrypted visit summary" : "Save encrypted backup"),
        FileName = name,
        Filter = persian ? (report ? "فایل متنی (*.txt)|*.txt" : "نسخه پشتیبان (*.json)|*.json") : (report ? "Plain text (*.txt)|*.txt" : "Encrypted Mahora backup (*.json)|*.json"),
        AddExtension = true,
        AddToRecent = false,
        OverwritePrompt = true,
        RestoreDirectory = true
    };

    internal static Task WriteAsync(string path, string text)
    {
        var bytes = System.Text.Encoding.UTF8.GetBytes(text);
        return StageAsync(path, file => file.WriteAsync(bytes).AsTask(), bytes);
    }

    internal static async Task StageAsync(string path, Func<Stream,Task> write, byte[]? expected = null)
    {
        // Flush the complete file before replacing a previous backup on the same volume.
        string staging = Path.Combine(Path.GetDirectoryName(path)!, Path.GetRandomFileName());
        bool created = false;
        try
        {
            await using (var file = new FileStream(staging, FileMode.CreateNew, FileAccess.ReadWrite, FileShare.None,
                65536, FileOptions.Asynchronous | FileOptions.WriteThrough))
            {
                created = true;
                await write(file);
                await file.FlushAsync();
                if (expected != null)
                {
                    if (file.Length != expected.Length) throw new IOException("Incomplete staged export");
                    file.Position = 0;
                    byte[] buffer = new byte[16384];
                    for (int offset = 0; offset < expected.Length; )
                    {
                        int count = await file.ReadAsync(buffer);
                        if (count == 0 || !buffer.AsSpan(0, count).SequenceEqual(expected.AsSpan(offset, count)))
                            throw new IOException("Staged export verification failed");
                        offset += count;
                    }
                }
            }
            File.Move(staging, path, true);
            created = false;
        }
        finally { if (created) File.Delete(staging); }
    }
}
