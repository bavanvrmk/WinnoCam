using System;
using System.Drawing;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("WinnoCam")]
[assembly: AssemblyDescription("WinnoCam color picker for Windows")]
[assembly: AssemblyCompany("bavanvrmk")]
[assembly: AssemblyProduct("WinnoCam")]
[assembly: AssemblyCopyright("Windows port © 2026 bavanvrmk. Based on nocamera © 2026 Cody Collier.")]
[assembly: AssemblyVersion("1.1.1.0")]

sealed partial class MainWindow : Form
{
    const string Origin = "https://winnocam.invalid/";
    readonly WebView2 view = new WebView2 { Dock = DockStyle.Fill };
    readonly JavaScriptSerializer json = new JavaScriptSerializer();
    readonly Timer timer = new Timer { Interval = 32 };
    Sensor sensor;
    bool picking, ready;
    DateTime cameraUntil;
    CoreWebView2 Web { get { return view.CoreWebView2; } }

    readonly bool checkOnly;

    internal MainWindow(bool check)
    {
        checkOnly = check;
        Text = "WinnoCam";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor = Color.White;
        FormBorderStyle = FormBorderStyle.None;
        StartPosition = FormStartPosition.Manual;
        Bounds = Screen.PrimaryScreen.Bounds;
        if (checkOnly) {
            Environment.ExitCode = 1;
            ShowInTaskbar = false;
            Opacity = 0;
            timer.Interval = 20000;
            timer.Tick += delegate { Close(); };
            timer.Start();
        }
#if TEST
        Bounds = new Rectangle(-5000, 0, 1440, 900);
#endif
        Controls.Add(view);
        Shown += Start;
        Deactivate += delegate { if (ready) Send(new { type = "blur" }); };
        Activated += delegate { if (ready) Send(new { type = "focus" }); };
        FormClosing += delegate {
            ready = false;
            timer.Dispose();
            if (sensor != null) sensor.Dispose();
        };
    }

    async void Start(object sender, EventArgs args)
    {
        try {
            var profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "WinnoCam", "WebView2");
#if TEST
            profile = Path.Combine(Application.StartupPath, "test-profile");
#endif
            var env = await CoreWebView2Environment.CreateAsync(null, profile);
            await view.EnsureCoreWebView2Async(env);
            var settings = Web.Settings;
            settings.AreDefaultContextMenusEnabled = false;
            settings.AreBrowserAcceleratorKeysEnabled = false;
            settings.AreDevToolsEnabled = false;
            settings.IsStatusBarEnabled = false;
            settings.IsZoomControlEnabled = false;
            settings.IsPinchZoomEnabled = false;
            Web.NewWindowRequested += (s, e) => e.Handled = true;
            Web.NavigationStarting += (s, e) => e.Cancel = e.Uri != Origin;
            Web.PermissionRequested += (s, e) => {
                bool allow = e.Uri == Origin && e.PermissionKind == CoreWebView2PermissionKind.Camera
                    && DateTime.UtcNow < cameraUntil && ActiveForm == this;
                e.SavesInProfile = false;
                e.State = allow ? CoreWebView2PermissionState.Allow : CoreWebView2PermissionState.Deny;
                cameraUntil = DateTime.MinValue;
            };
            Web.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All);
            Web.WebResourceRequested += (s, e) => {
                var uri = new Uri(e.Request.Uri);
                if (uri.Scheme == "blob" || uri.Scheme == "data") return;
                var file = uri.AbsolutePath.TrimStart('/');
                if (file == "") file = "index.html";
                bool asset = file == "index.html" || file.EndsWith(".js") || file.EndsWith(".css");
                var stream = uri.Host == "winnocam.invalid" && asset ? Assembly.GetExecutingAssembly().GetManifestResourceStream(file) : null;
                var mime = file.EndsWith(".js") ? "text/javascript" : file.EndsWith(".css") ? "text/css" :
                    file.EndsWith(".svg") ? "image/svg+xml" : "text/html";
                e.Response = stream == null ? env.CreateWebResourceResponse(null, 404, "Missing", "") :
                    env.CreateWebResourceResponse(stream, 200, "OK", "Content-Type: " + mime + "; charset=utf-8\r\nCache-Control: no-store");
            };
            Web.WebMessageReceived += Receive;
#if TEST
            await Web.AddScriptToExecuteOnDocumentCreatedAsync("window.addEventListener('error',e=>chrome.webview.postMessage('error:'+e.message+' '+e.filename+' '+e.lineno))");
#endif
            Web.NavigationCompleted += (s, e) => {
                if (e.IsSuccess && !checkOnly) view.Focus();
            };
            Web.Navigate(Origin);
        } catch (Exception ex) {
#if TEST
            TestFailure(ex);
#else
            if (!checkOnly) MessageBox.Show("WinnoCam needs the Microsoft Edge WebView2 Runtime.\n\n" + ex.Message, Text);
            Close();
#endif
        }
    }

    void Send(object message)
    {
        if (!IsDisposed && Web != null) Web.PostWebMessageAsJson(json.Serialize(message));
    }

    async void Receive(object sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        if (e.Source != Origin) return;
        string message = e.TryGetWebMessageAsString();
        switch (message) {
            case "ready":
                if (ready) return;
                ready = true;
                if (checkOnly) {
                    Environment.ExitCode = 0;
                    BeginInvoke(new Action(Close));
                    return;
                }
                sensor = new Sensor();
                Send(new { type = "ready", sensor = sensor.Available, interval = sensor.Interval });
                timer.Tick += delegate {
                    var reading = sensor.Poll();
                    if (reading != null) Send(reading);
                    if (!sensor.Available) timer.Stop();
                };
                if (sensor.Available) timer.Start();
#if TEST
                await Smoke();
#endif
                break;
            case "camera":
                cameraUntil = DateTime.UtcNow.AddSeconds(5);
                Send(new { type = "authorized" });
                break;
            case "stop": cameraUntil = DateTime.MinValue; break;
            case "pick": if (!picking) await PickDesktop(); break;
            case "home": OpenLink("https://github.com/bavanvrmk/WinnoCam"); break;
            case "about": OpenLink("https://github.com/os6/nocamera"); break;
            case "licenses": Send(new { type = "licenses", text = Portable.Notices() }); break;
            case "follow": OpenLink("https://x.com/codycollier"); break;
            case "quit": Close(); break;
            default:
#if TEST
                if (message.StartsWith("error:")) { TestFailure(new Exception(message)); return; }
#endif
                if (message.StartsWith("copy:") && message.Length < 100) {
                    var value = message.Substring(5);
                    try {
#if !TEST
                        Clipboard.SetText(value);
#endif
                        Send(new { type = "copied", value });
                    } catch (Exception) { Send(new { type = "copyError" }); }
                }
                break;
        }
    }

    void OpenLink(string address)
    {
        try { Process.Start(address); }
        catch (System.ComponentModel.Win32Exception) { Send(new { type = "linkError" }); }
    }

    async Task PickDesktop()
    {
        picking = true;
        string hex = null;
        bool failed = false;
        Hide();
        try {
            await Task.Delay(240);
            using (var picker = new DesktopPicker()) {
                if (picker.ShowDialog() == DialogResult.OK) hex = picker.Hex;
            }
        } catch (Exception) { failed = true; }
        finally {
            picking = false;
            Show();
            Activate();
            view.Focus();
            Send(new { type = "desktop", hex, failed });
        }
    }
}
