// Only the directory created by this instance is owned by this test.
// Never scan the temp folder for other runs or accept an existing path.
internal sealed class TestProfile : IAsyncDisposable, IDisposable
{
    readonly DirectoryInfo directory = Directory.CreateTempSubdirectory("MahoraTest-");
    public string FullName => directory.FullName;

    // The smoke executable disposes the directory after its UI loop exits.
    public void Dispose() => DisposeAsync().AsTask().GetAwaiter().GetResult();

    public async ValueTask DisposeAsync()
    {
        // WebView2 can briefly retain handles after the view is disposed,
        // especially if an assertion interrupted the normal shutdown path.
        for (int attempt = 0; ; attempt++)
        {
            directory.Refresh();
            if (!directory.Exists) return;
            if (directory.LinkTarget != null ||
                !string.Equals(directory.Parent?.FullName, Path.TrimEndingDirectorySeparator(Path.GetFullPath(Path.GetTempPath())),
                    StringComparison.OrdinalIgnoreCase))
                throw new IOException("Unexpected temporary profile path");
            try
            {
                directory.Delete(recursive: true);
                return;
            }
            catch (IOException) when (attempt < 20) { await Task.Delay(250).ConfigureAwait(false); }
        }
    }
}
