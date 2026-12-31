using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Runtime.Serialization;
using System.Runtime.Serialization.Json;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Ineffa
{
    /// <summary>
    /// Borderless, transparent WebView2 window that plays web/opening.html over the spot where
    /// Antigravity's window will appear, then dissolves once the themed workbench is ready.
    /// </summary>
    internal sealed class OpeningWindow : Form
    {
        const int RevealMs = 440;
        const int PrepareRevealMs = 160;
        const int WaitHintDelayMs = 300;
        const int NoStartLimitMs = 6000;
        const int HardLimitMs = 16000;

        readonly string appRoot;
        readonly Func<bool> themeReady;
        readonly Func<IntPtr, bool, Point, bool> beforeReveal;
        readonly WebView2 view = new WebView2();
        readonly System.Windows.Forms.Timer timer = new System.Windows.Forms.Timer();
        readonly Stopwatch age = Stopwatch.StartNew();
        readonly Stopwatch prepareClock = new Stopwatch();
        readonly Stopwatch revealClock = new Stopwatch();
        readonly Point initialLocation;
        bool playing, quiet, waitingShown, closing, frameExtended, revealPrepared;
        long doneAt = -1;

        public string CloseReason { get; private set; }
        public bool Played { get { return playing; } }

        protected override bool ShowWithoutActivation { get { return true; } }

        protected override CreateParams CreateParams
        {
            get
            {
                var cp = base.CreateParams;
                cp.ExStyle |= 0x00200000; // WS_EX_NOREDIRECTIONBITMAP: let DWM compose the transparent WebView
                cp.ExStyle |= 0x00000080; // WS_EX_TOOLWINDOW: keep out of Alt+Tab
                return cp;
            }
        }

        public OpeningWindow(string appRoot, string profileDir, string boundsCachePath, Func<bool> themeReady, Func<IntPtr, bool, Point, bool> beforeReveal)
        {
            this.appRoot = appRoot;
            this.themeReady = themeReady;
            this.beforeReveal = beforeReveal;
            CloseReason = "none";
            Text = "伊涅芙 · Antigravity";
            BackColor = Color.Black;
            FormBorderStyle = FormBorderStyle.None;
            StartPosition = FormStartPosition.Manual;
            AutoScaleMode = AutoScaleMode.None;
            ShowInTaskbar = false;
            KeyPreview = true;
            Bounds = CompactOpeningBounds(TargetBounds(profileDir, boundsCachePath));
            initialLocation = Location;
            KeyDown += (s, e) => { if (e.KeyCode == Keys.Escape) Finish("skip", false); };
            view.Dock = DockStyle.Fill;
            view.DefaultBackgroundColor = Color.Transparent;
            Controls.Add(view);
            Shown += (s, e) => InitializeAsync();
            timer.Interval = 40;
            timer.Tick += (s, e) => Tick();
            timer.Start();
        }

        [DataContract]
        sealed class SavedWindow
        {
            [DataMember(Name = "x")] public int X { get; set; }
            [DataMember(Name = "y")] public int Y { get; set; }
            [DataMember(Name = "width")] public int Width { get; set; }
            [DataMember(Name = "height")] public int Height { get; set; }
            [DataMember(Name = "isMaximized")] public bool IsMaximized { get; set; }
        }

        [DataContract]
        sealed class PhysicalBounds
        {
            [DataMember(Name = "left")] public int Left { get; set; }
            [DataMember(Name = "top")] public int Top { get; set; }
            [DataMember(Name = "right")] public int Right { get; set; }
            [DataMember(Name = "bottom")] public int Bottom { get; set; }
            [DataMember(Name = "isMaximized")] public bool IsMaximized { get; set; }
        }

        static Rectangle ClampToWorkArea(Rectangle physical, bool isMaximized)
        {
            var area = Screen.FromRectangle(physical).WorkingArea;
            if (isMaximized) return area;
            if (physical.Width >= 320 && physical.Height >= 200 && area.IntersectsWith(physical))
            {
                int w = Math.Min(area.Width, physical.Width), h = Math.Min(area.Height, physical.Height);
                return new Rectangle(Math.Max(area.Left, Math.Min(physical.Left, area.Right - w)),
                                     Math.Max(area.Top, Math.Min(physical.Top, area.Bottom - h)), w, h);
            }
            var screen = Screen.FromPoint(Cursor.Position).WorkingArea;
            int width = (int)(screen.Width * .72), height = (int)(screen.Height * .78);
            return new Rectangle(screen.Left + (screen.Width - width) / 2, screen.Top + (screen.Height - height) / 2, width, height);
        }

        /// <summary>Prefer exact physical ExtendedFrame bounds captured on the previous run; fall back to Antigravity's DIP window_state.json.</summary>
        static Rectangle TargetBounds(string profileDir, string boundsCachePath)
        {
            if (!string.IsNullOrEmpty(boundsCachePath) && File.Exists(boundsCachePath))
            {
                try
                {
                    using (var stream = new FileStream(boundsCachePath, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
                    {
                        var cached = (PhysicalBounds)new DataContractJsonSerializer(typeof(PhysicalBounds)).ReadObject(stream);
                        if (cached != null && cached.Right - cached.Left >= 320 && cached.Bottom - cached.Top >= 200)
                        {
                            var rect = new Rectangle(cached.Left, cached.Top, cached.Right - cached.Left, cached.Bottom - cached.Top);
                            return ClampToWorkArea(rect, cached.IsMaximized);
                        }
                    }
                }
                catch (Exception) { }
            }
            try
            {
                string path = Path.Combine(profileDir, "window_state.json");
                using (var stream = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
                {
                    var saved = (SavedWindow)new DataContractJsonSerializer(typeof(SavedWindow)).ReadObject(stream);
                    if (saved != null && saved.Width >= 320 && saved.Height >= 200)
                    {
                        double scale = Native.ScaleAt(new Point(saved.X + saved.Width / 2, saved.Y + saved.Height / 2));
                        var physical = new Rectangle((int)Math.Round(saved.X * scale), (int)Math.Round(saved.Y * scale),
                                                     (int)Math.Round(saved.Width * scale), (int)Math.Round(saved.Height * scale));
                        return ClampToWorkArea(physical, saved.IsMaximized);
                    }
                }
            }
            catch (Exception) { }
            var screen = Screen.FromPoint(Cursor.Position).WorkingArea;
            int width = (int)(screen.Width * .72), height = (int)(screen.Height * .78);
            return new Rectangle(screen.Left + (screen.Width - width) / 2, screen.Top + (screen.Height - height) / 2, width, height);
        }

        static Rectangle CompactOpeningBounds(Rectangle targetRect)
        {
            var area = Screen.FromRectangle(targetRect).WorkingArea;
            double scale = Native.ScaleAt(new Point(targetRect.Left + targetRect.Width / 2, targetRect.Top + targetRect.Height / 2));
            // Compact cinematic card (~960x560 DIP, capped to ~54% of the monitor work area), centered over Antigravity.
            int maxW = Math.Min((int)Math.Round(960 * scale), (int)Math.Round(area.Width * 0.54));
            int maxH = Math.Min((int)Math.Round(560 * scale), (int)Math.Round(area.Height * 0.56));
            int w = Math.Max(Math.Min(640, area.Width), Math.Min(targetRect.Width, maxW));
            int h = Math.Max(Math.Min(380, area.Height), Math.Min(targetRect.Height, maxH));
            int cx = targetRect.Left + targetRect.Width / 2;
            int cy = targetRect.Top + targetRect.Height / 2;
            int x = Math.Max(area.Left, Math.Min(cx - w / 2, area.Right - w));
            int y = Math.Max(area.Top, Math.Min(cy - h / 2, area.Bottom - h));
            return new Rectangle(x, y, w, h);
        }

        protected override void OnHandleCreated(EventArgs e)
        {
            base.OnHandleCreated(e);
            uint noBorder = 0xFFFFFFFE; // DWMWA_BORDER_COLOR = none
            Native.DwmSetWindowAttribute(Handle, 34, ref noBorder, 4);
            uint round = 2;             // DWMWCP_ROUND: crisp Win11 rounded corners for the compact card
            Native.DwmSetWindowAttribute(Handle, 33, ref round, 4);
            uint noBackdrop = 1;         // DWMSBT_NONE
            Native.DwmSetWindowAttribute(Handle, 38, ref noBackdrop, 4);
            var margins = new Native.MARGINS { Left = -1, Right = -1, Top = -1, Bottom = -1 };
            frameExtended = Native.DwmExtendFrameIntoClientArea(Handle, ref margins) == 0;
        }

        protected override void OnPaintBackground(PaintEventArgs e)
        {
            if (frameExtended) e.Graphics.Clear(Color.Black);
            else base.OnPaintBackground(e);
        }

        async void InitializeAsync()
        {
            try
            {
                string dataDir = Path.Combine(Program.DataDir, "WebView2");
                var options = new CoreWebView2EnvironmentOptions("--autoplay-policy=no-user-gesture-required");
                var env = await CoreWebView2Environment.CreateAsync(null, dataDir, options);
                if (IsDisposed) return;
                await view.EnsureCoreWebView2Async(env);
                if (IsDisposed) return;
                var core = view.CoreWebView2;
                core.Settings.AreDevToolsEnabled = false;
                core.Settings.AreDefaultContextMenusEnabled = false;
                core.Settings.IsStatusBarEnabled = false;
                core.Settings.IsZoomControlEnabled = false;
                core.SetVirtualHostNameToFolderMapping("ineffa.local", appRoot, CoreWebView2HostResourceAccessKind.Allow);
                const string page = "https://ineffa.local/web/opening.html";
                core.NavigationStarting += (s, n) => { if (!n.Uri.StartsWith(page, StringComparison.Ordinal)) n.Cancel = true; };
                core.NewWindowRequested += (s, n) => { n.Handled = true; };
                core.WebMessageReceived += (s, m) =>
                {
                    if (!m.Source.StartsWith("https://ineffa.local/", StringComparison.Ordinal)) return;
                    OnMessage(m.TryGetWebMessageAsString());
                };
                core.ProcessFailed += (s, f) => Finish("webview-failed", false);
                core.Navigate(page);
            }
            catch (Exception ex)
            {
                Log.Write("opening-init-failed", "error", ex.Message);
                Finish("init-failed", false);
            }
        }

        void OnMessage(string message)
        {
            switch (message)
            {
                case "ready":
                case "ready-reduced":
                    if (playing) return;
                    playing = true;
                    quiet = message == "ready-reduced";
                    TopMost = true;
                    Activate();
                    view.Focus();
                    Exec("window.beginOpening()");
                    Log.Write("opening-playing", "ms", age.ElapsedMilliseconds, "reducedMotion", quiet);
                    break;
                case "done":
                    if (doneAt < 0) doneAt = age.ElapsedMilliseconds;
                    break;
                case "skip":
                    Finish("skip", false);
                    break;
                case "drag":
                    if (Control.MouseButtons == MouseButtons.Left)
                    {
                        Native.ReleaseCapture();
                        Native.SendMessage(Handle, 0x00A1, (IntPtr)2, IntPtr.Zero); // WM_NCLBUTTONDOWN, HTCAPTION
                    }
                    break;
            }
        }

        void Tick()
        {
            if (closing) return;
            long now = age.ElapsedMilliseconds;
            if (prepareClock.IsRunning)
            {
                if (prepareClock.ElapsedMilliseconds >= PrepareRevealMs)
                {
                    prepareClock.Stop();
                    Exec("window.revealOpening()");
                    revealClock.Start();
                }
                return;
            }
            if (revealClock.IsRunning)
            {
                if (revealClock.ElapsedMilliseconds >= RevealMs) CloseNow();
                return;
            }
            if (!playing && now > NoStartLimitMs) { Finish("no-start", false); return; }
            if (now > HardLimitMs) { Finish("timeout", true); return; }
            if (doneAt < 0) return;
            if (themeReady()) { Finish("ready", true); return; }
            if (!waitingShown && now - doneAt > WaitHintDelayMs)
            {
                waitingShown = true;
                Exec("window.showOpeningWait()");
            }
        }

        bool NotifyBeforeReveal(bool animate)
        {
            if (revealPrepared) return false;
            revealPrepared = true;
            if (beforeReveal != null)
            {
                try
                {
                    var delta = new Point(Location.X - initialLocation.X, Location.Y - initialLocation.Y);
                    return beforeReveal(IsHandleCreated ? Handle : IntPtr.Zero, animate, delta);
                }
                catch (Exception) { }
            }
            return false;
        }

        void Finish(string reason, bool animate)
        {
            if (prepareClock.IsRunning || revealClock.IsRunning || closing) return;
            CloseReason = reason;
            Log.Write("opening-finish", "reason", reason, "ms", age.ElapsedMilliseconds);
            bool revealedHeldWindow = NotifyBeforeReveal(animate);
            if (animate && playing && !quiet)
            {
                if (revealedHeldWindow)
                {
                    // Give Chromium a brief window to paint behind this still-opaque TopMost overlay
                    // before the 440 ms dissolve begins.
                    prepareClock.Start();
                }
                else
                {
                    Exec("window.revealOpening()");
                    revealClock.Start();
                }
                timer.Interval = 16;
            }
            else CloseNow();
        }

        void CloseNow()
        {
            if (closing) return;
            closing = true;
            NotifyBeforeReveal(false);
            timer.Stop();
            TopMost = false;
            Close();
        }

        void Exec(string script)
        {
            try
            {
                var core = view.CoreWebView2;
                if (core != null) core.ExecuteScriptAsync(script);
            }
            catch (Exception) { }
        }

        protected override void Dispose(bool disposing)
        {
            if (disposing) { timer.Dispose(); view.Dispose(); }
            base.Dispose(disposing);
        }
    }
}
