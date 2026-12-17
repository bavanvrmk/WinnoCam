using System;
using System.IO;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Security.Cryptography;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;

static class Portable
{
    static readonly Assembly Bundle = typeof(Portable).Assembly;

    [STAThread]
    static int Main(string[] args)
    {
        bool check = args.Length == 1 && args[0] == "--check";
        AppDomain.CurrentDomain.AssemblyResolve += ResolveWebView;
        try {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            // Keep the verified native file open for reading while the SDK uses it.
            using (var loader = OpenLoader())
                Run(Path.GetDirectoryName(loader.Name), check);
            return Environment.ExitCode;
        } catch (Exception ex) {
            if (!check) MessageBox.Show("WinnoCam could not start.\n\n" + ex.Message, "WinnoCam");
            return 1;
        }
    }

    // Install the resolver before the CLR compiles anything referencing WebView2.
    [MethodImpl(MethodImplOptions.NoInlining)]
    static void Run(string loaderFolder, bool check)
    {
        CoreWebView2Environment.SetLoaderDllFolderPath(loaderFolder);
        Application.Run(new MainWindow(check));
    }

    static byte[] ReadResource(string name)
    {
        using (var stream = Bundle.GetManifestResourceStream(name)) {
            if (stream == null) throw new FileNotFoundException("Missing embedded resource: " + name);
            using (var reader = new BinaryReader(stream))
                return reader.ReadBytes(checked((int)stream.Length));
        }
    }

    static readonly Lazy<Assembly> Core = new Lazy<Assembly>(
        () => Assembly.Load(ReadResource("Microsoft.Web.WebView2.Core.dll")));
    static readonly Lazy<Assembly> Forms = new Lazy<Assembly>(
        () => Assembly.Load(ReadResource("Microsoft.Web.WebView2.WinForms.dll")));

    static Assembly ResolveWebView(object sender, ResolveEventArgs args)
    {
        switch (new AssemblyName(args.Name).Name) {
            case "Microsoft.Web.WebView2.Core": return Core.Value;
            case "Microsoft.Web.WebView2.WinForms": return Forms.Value;
            default: return null;
        }
    }

    // Native libraries need a filesystem path. Key the cache by the exact SDK
    // binary, and publish a complete file atomically even on concurrent starts.
    static FileStream OpenLoader()
    {
        const string file = "WebView2Loader.dll";
        var bytes = ReadResource(file);
        using (var sha = SHA256.Create()) {
            var digest = BitConverter.ToString(sha.ComputeHash(bytes)).Replace("-", "");
            var folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "WinnoCam", "Loader", digest);
            Directory.CreateDirectory(folder);
            var path = Path.Combine(folder, file);
            for (int attempt = 0; attempt < 2; ++attempt) {
                if (File.Exists(path)) {
                    var stream = File.Open(path, FileMode.Open, FileAccess.Read, FileShare.Read);
                    if (stream.Length == bytes.Length &&
                        BitConverter.ToString(sha.ComputeHash(stream)).Replace("-", "") == digest) return stream;
                    stream.Dispose();
                }
                if (attempt != 0) break;
                var temp = Path.Combine(folder, Guid.NewGuid().ToString("N") + ".tmp");
                try {
                    File.WriteAllBytes(temp, bytes);
                    if (File.Exists(path)) File.Replace(temp, path, null);
                    else File.Move(temp, path);
                } catch (IOException) {
                    if (!File.Exists(path)) throw;
                    // Another process may have published it first. Verify again.
                } finally { File.Delete(temp); }
            }
            throw new InvalidDataException("The cached WebView2 loader failed verification.");
        }
    }

    public static string Notices()
    {
        var sections = new string[] { "LICENSE.txt", "WebView2-LICENSE.txt", "WebView2-NOTICE.txt" };
        return string.Join("\n\n", Array.ConvertAll(sections, name =>
            name + "\n\n" + System.Text.Encoding.UTF8.GetString(ReadResource(name))));
    }
}
