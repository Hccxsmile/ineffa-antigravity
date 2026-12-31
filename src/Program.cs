using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace Ineffa
{
    /// <summary>
    /// 伊涅芙 · Antigravity launcher.
    ///   IneffaAntigravity.exe                 start Antigravity with the theme (or wake the running one)
    ///   IneffaAntigravity.exe --plain         start the unmodified client
    ///   IneffaAntigravity.exe --install       create "伊涅芙 · Antigravity" shortcuts
    ///   IneffaAntigravity.exe --take-over     point the existing Antigravity shortcuts here (backed up)
    ///   IneffaAntigravity.exe --restore       put the original shortcuts back
    /// Developer/test switches: --profile &lt;dir&gt; --no-opening --exit-when-ready --exe &lt;path&gt;
    /// </summary>
    internal static class Program
    {
        public const string Version = "2.0.3";
        const string Title = "伊涅芙 · Antigravity";
        public static readonly string DataDir = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "IneffaAntigravity");

        static string appRoot;
        static string clientExe;
        static string profileDir;
        static bool fixture;
        static bool hiddenClient; // tests: start the client without showing its window

        [STAThread]
        static int Main(string[] argv)
        {
            Native.EnablePerMonitorDpi();
            Log.Init(DataDir);
            var args = new List<string>(argv);
            Func<string, bool> flag = name => args.RemoveAll(a => string.Equals(a, name, StringComparison.OrdinalIgnoreCase)) > 0;
            Func<string, string> option = name =>
            {
                int i = args.FindIndex(a => string.Equals(a, name, StringComparison.OrdinalIgnoreCase));
                if (i < 0 || i + 1 >= args.Count) return null;
                string value = args[i + 1];
                args.RemoveRange(i, 2);
                return value;
            };

            bool plain = flag("--plain");
            bool install = flag("--install"), takeOver = flag("--take-over"), restore = flag("--restore");
            bool noOpening = flag("--no-opening");
            bool exitWhenReady = flag("--exit-when-ready");
            hiddenClient = flag("--hidden-client");
            string exeOverride = option("--exe");
            string profileOverride = option("--profile");

            appRoot = FindAppRoot();
            clientExe = exeOverride ?? Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "antigravity", "Antigravity.exe");
            fixture = profileOverride != null;
            profileDir = Path.GetFullPath(profileOverride ?? Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "Antigravity")).TrimEnd('\\');

            try
            {
                if (install || takeOver || restore)
                {
                    string self = Application.ExecutablePath;
                    string summary = install ? Shortcuts.Install(self, clientExe)
                                   : takeOver ? Shortcuts.TakeOver(self, clientExe, DataDir)
                                   : Shortcuts.Restore(clientExe, DataDir);
                    Log.Write("shortcuts", "action", install ? "install" : takeOver ? "take-over" : "restore", "summary", summary);
                    MessageBox.Show(summary, Title, MessageBoxButtons.OK, MessageBoxIcon.Information);
                    return 0;
                }
                if (!File.Exists(clientExe))
                {
                    Log.Write("client-missing", "exe", clientExe);
                    MessageBox.Show("没有找到 Antigravity：\n" + clientExe + "\n\n请先安装 Antigravity，或用 --exe 指定它的位置。",
                        Title, MessageBoxButtons.OK, MessageBoxIcon.Warning);
                    return 2;
                }
                if (plain) { StartPlain(args); return 0; }
                if (appRoot == null)
                {
                    Log.Write("web-missing");
                    StartPlain(args);
                    return 0;
                }
                return Launch(args, noOpening, exitWhenReady);
            }
            catch (Exception ex)
            {
                Log.Write("launcher-error", "error", ex.ToString());
                if (!fixture && FindMainClient() == null) { try { StartPlain(args); } catch (Exception) { } }
                return 1;
            }
        }

        static int Launch(List<string> passThrough, bool noOpening, bool exitWhenReady)
        {
            string key = ShortHash(profileDir.ToLowerInvariant());
            int code = 0;
            Mutex session = null;
            bool sessionOwned = false;
            try
            {
                // Keep the launch mutex only for the pre-session handshake so subsequent taskbar clicks
                // can reach the wake-themed path instead of seeing createdNew=false for the whole session.
                using (var launching = new Mutex(false, @"Local\IneffaAntigravity.Launch." + key))
                {
                    if (!TryAcquire(launching))
                    {
                        Log.Write("duplicate-click");
                        return 0;
                    }
                    try
                    {
                        // A themed session for this profile already runs: just bring Antigravity forward.
                        session = new Mutex(false, @"Local\IneffaAntigravity.Session." + key);
                        sessionOwned = TryAcquire(session);
                        if (!sessionOwned)
                        {
                            session.Dispose();
                            session = null;
                            Log.Write("wake-themed");
                            if (!fixture)
                            {
                                Native.AllowSetForegroundWindow(-1);
                                StartPlain(passThrough);
                            }
                            return 0;
                        }
                        var running = FindMainClient();
                        if (running != null)
                        {
                            bool updated = Regex.IsMatch(running.CommandLine, @"(^|\s)--updated(\s|$)");
                            var answer = MessageBox.Show(
                                (updated ? "Antigravity 刚刚完成更新，正以原版界面运行。" : "Antigravity 正以原版界面运行。")
                                + "\n\n要重新启动它并换上伊涅芙主题吗？\n（选择“否”会直接切换到已打开的窗口）",
                                Title, MessageBoxButtons.YesNo, MessageBoxIcon.Question, MessageBoxDefaultButton.Button1,
                                MessageBoxOptions.DefaultDesktopOnly);
                            if (answer != DialogResult.Yes)
                            {
                                Log.Write("wake-unthemed", "pid", running.Pid);
                                Native.AllowSetForegroundWindow(running.Pid);
                                StartPlain(passThrough);
                                return 0;
                            }
                            if (!StopClient(running.Pid))
                            {
                                Log.Write("switch-failed", "pid", running.Pid);
                                Native.AllowSetForegroundWindow(running.Pid);
                                StartPlain(passThrough);
                                return 0;
                            }
                        }
                    }
                    finally
                    {
                        try { launching.ReleaseMutex(); } catch (Exception) { }
                    }
                }
                code = RunSession(passThrough, noOpening, exitWhenReady);
            }
            finally
            {
                if (session != null)
                {
                    if (sessionOwned) { try { session.ReleaseMutex(); } catch (Exception) { } }
                    session.Dispose();
                }
            }
            // The session lock is released first, so a click during the watch starts a fresh themed session.
            if (code == 0 && !fixture && !exitWhenReady) WatchForUpdateRestart();
            return code;
        }

        static bool TryAcquire(Mutex mutex)
        {
            try { return mutex.WaitOne(0); }
            catch (AbandonedMutexException) { return true; }
        }

        static int RunSession(List<string> passThrough, bool noOpening, bool exitWhenReady)
        {
            Payload payload = Payload.Build(appRoot);
            Log.Write("session-start", "version", Version, "client", FileVersionInfo.GetVersionInfo(clientExe).ProductVersion,
                "revision", payload.Revision, "assets", string.Join(",", payload.PresentAssets), "fixture", fixture);

            OpeningWindow opening = null;
            bool openingAllowed = !noOpening && !File.Exists(Path.Combine(DataDir, "no-opening"))
                                  && File.Exists(Path.Combine(appRoot, "web", "opening.html"));
            string boundsCachePath = fixture ? null : Path.Combine(DataDir, "last-window-bounds.json");
            Injector injector = null;
            ClientWindowGuard holdGuard = null;
            Process client = null;
            Func<IntPtr, bool, bool, bool> beforeReveal = (overlayHwnd, animate, dragged) =>
            {
                return holdGuard != null && holdGuard.RevealUnderOpening(overlayHwnd, !hiddenClient, dragged, boundsCachePath);
            };
            if (openingAllowed)
            {
                try
                {
                    Application.EnableVisualStyles();
                    opening = new OpeningWindow(appRoot, profileDir, boundsCachePath, () => injector != null && injector.Ready.IsSet, beforeReveal);
                    opening.Show();
                }
                catch (Exception ex)
                {
                    Log.Write("opening-unavailable", "error", ex.Message);
                    opening = null;
                }
            }

            DateTime startedUtc = DateTime.UtcNow;
            var startInfo = new ProcessStartInfo(clientExe)
            {
                UseShellExecute = hiddenClient,
                WindowStyle = hiddenClient ? ProcessWindowStyle.Hidden : ProcessWindowStyle.Normal,
                WorkingDirectory = Path.GetDirectoryName(clientExe),
                Arguments = BuildArguments(new[] { "--remote-debugging-address=127.0.0.1", "--remote-debugging-port=0" }
                    .Concat(fixture ? new[] { "--user-data-dir=" + profileDir } : new string[0])
                    .Concat(passThrough)),
            };
            client = Process.Start(startInfo);
            Log.Write("client-started", "clientPid", client.Id);
            if (opening != null && !hiddenClient)
            {
                holdGuard = new ClientWindowGuard(client);
            }

            injector = new Injector(client, profileDir, appRoot, payload, startedUtc);
            var cancel = new CancellationTokenSource();
            var context = new ApplicationContext();
            Action enterWorkbench = () => injector.Broadcast("window.__INEFFA__ && window.__INEFFA__.enter()");

            injector.Note += note =>
            {
                if (note != "ready") return;
                if (opening == null) enterWorkbench();
                if (exitWhenReady) { Thread.Sleep(900); cancel.Cancel(); }
            };
            if (opening != null)
            {
                // No workbench entrance after the opening: the opening's own fade is the transition. The
                // entrance starts the wallpaper, sidebar and composer from transparent, so playing it on a
                // workbench the user can already see made everything blink out and back in.
                opening.FormClosed += (s, e) =>
                {
                    Log.Write("opening-closed", "reason", opening.CloseReason);
                    if (holdGuard != null)
                    {
                        holdGuard.ReleaseAndFocus(!hiddenClient, boundsCachePath);
                    }
                    else if (!hiddenClient)
                    {
                        FocusClient(client);
                        SaveLastWindowBounds(client, IntPtr.Zero, boundsCachePath);
                    }
                };
            }

            var work = Task.Run(async () =>
            {
                try { await injector.RunAsync(cancel.Token).ConfigureAwait(false); }
                catch (Exception ex) { Log.Write("injector-error", "error", ex.ToString()); }
                // Keep the session (and its mutex) until the client is gone.
                while (!cancel.IsCancellationRequested && !client.HasExited)
                {
                    if (!hiddenClient) SaveLastWindowBounds(client, IntPtr.Zero, boundsCachePath);
                    try { await Task.Delay(5000, cancel.Token).ConfigureAwait(false); } catch (TaskCanceledException) { }
                }
            });
            work.ContinueWith(t =>
            {
                try { context.ExitThread(); } catch (Exception) { }
            });
            // If the theme never comes up, let the opening go so the plain client is usable.
            Task.Run(async () =>
            {
                await Task.Delay(20000).ConfigureAwait(false);
                if (!injector.Ready.IsSet) Log.Write("theme-not-ready-20s");
            });

            try
            {
                Application.Run(context);
            }
            finally
            {
                if (holdGuard != null)
                {
                    holdGuard.ReleaseAndFocus(!hiddenClient, boundsCachePath);
                    holdGuard.Dispose();
                }
                if (opening != null && !opening.IsDisposed) opening.Dispose();
            }

            if (exitWhenReady)
            {
                if (!client.HasExited) { try { client.Kill(); } catch (Exception) { } }
                if (fixture) KillFixtureLeftovers();
                Log.Write("session-end", "reason", "exit-when-ready", "ready", injector.Ready.IsSet);
                return injector.Ready.IsSet ? 0 : 3;
            }
            Log.Write("session-end", "reason", "client-exited", "code", SafeExitCode(client));
            return 0;
        }

        /// <summary>
        /// Antigravity's updater quits the client and starts the new version with --updated. If that
        /// happens right after our session ends, swap the plain restart for a themed one.
        /// </summary>
        static void WatchForUpdateRestart()
        {
            var clock = Stopwatch.StartNew();
            while (clock.Elapsed < TimeSpan.FromSeconds(75))
            {
                Thread.Sleep(800);
                var main = FindMainClient();
                if (main == null) continue;
                if (!Regex.IsMatch(main.CommandLine, @"(^|\s)--updated(\s|$)"))
                {
                    Log.Write("update-watch-stop", "reason", "plain-start", "pid", main.Pid);
                    return;
                }
                Thread.Sleep(1500);
                Log.Write("update-detected", "pid", main.Pid);
                if (StopClient(main.Pid))
                {
                    Process.Start(new ProcessStartInfo(Application.ExecutablePath) { UseShellExecute = false });
                    Log.Write("update-relaunch");
                }
                return;
            }
        }

        // ---------- helpers ----------

        static string FindAppRoot()
        {
            string dir = Path.GetDirectoryName(Application.ExecutablePath);
            for (int i = 0; i < 3 && dir != null; i++)
            {
                if (File.Exists(Path.Combine(dir, "web", "runtime.js"))) return dir;
                dir = Path.GetDirectoryName(dir);
            }
            return null;
        }

        static readonly Regex NodeMode = new Regex(@"(^|\s)(--type=|--import(=|\s)|--require(=|\s)|--loader(=|\s)|--inspect|--eval(=|\s)|-e\s|-r\s|--squirrel-)|\.(mjs|cjs|js)[""']?(\s|$)", RegexOptions.IgnoreCase);

        /// <summary>The client's browser process for our profile (renderers and Node sidecars excluded).</summary>
        static Native.ProcInfo FindMainClient()
        {
            string defaultProfile = Path.GetFullPath(Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "Antigravity")).TrimEnd('\\');
            foreach (var p in Native.FindProcesses("Antigravity.exe"))
            {
                if (!string.Equals(p.Path, clientExe, StringComparison.OrdinalIgnoreCase)) continue;
                if (NodeMode.IsMatch(p.CommandLine)) continue;
                bool hasDataDir = p.CommandLine.IndexOf("--user-data-dir", StringComparison.OrdinalIgnoreCase) >= 0;
                bool mentionsProfile = p.CommandLine.IndexOf(profileDir, StringComparison.OrdinalIgnoreCase) >= 0;
                if (fixture ? mentionsProfile : (!hasDataDir || p.CommandLine.IndexOf(defaultProfile, StringComparison.OrdinalIgnoreCase) >= 0))
                    return p;
            }
            return null;
        }

        static bool StopClient(int pid)
        {
            try
            {
                using (var p = Process.GetProcessById(pid))
                {
                    if (p.CloseMainWindow()) p.WaitForExit(6000);
                    if (!p.HasExited)
                    {
                        foreach (var child in Native.FindProcesses("Antigravity.exe").Where(c => c.ParentPid == pid))
                        {
                            try { using (var c = Process.GetProcessById(child.Pid)) c.Kill(); } catch (Exception) { }
                        }
                        p.Kill();
                        p.WaitForExit(5000);
                    }
                }
            }
            catch (ArgumentException) { }
            catch (Exception ex) { Log.Write("stop-client-error", "error", ex.Message); }
            var clock = Stopwatch.StartNew();
            while (clock.Elapsed < TimeSpan.FromSeconds(6))
            {
                if (FindMainClient() == null) return true;
                Thread.Sleep(200);
            }
            return FindMainClient() == null;
        }

        /// <summary>
        /// Test runs kill the client abruptly, which orphans the agent sidecar Antigravity starts through
        /// &lt;profile&gt;\bin\agy-node.cmd. Clean up everything that references the throwaway profile.
        /// </summary>
        static void KillFixtureLeftovers()
        {
            for (int pass = 0; pass < 3; pass++)
            {
                var victims = Native.FindProcesses("cmd.exe").Concat(Native.FindProcesses("Antigravity.exe"))
                    .Where(p => p.CommandLine.IndexOf(profileDir, StringComparison.OrdinalIgnoreCase) >= 0).ToList();
                var ids = new HashSet<int>(victims.Select(v => v.Pid));
                var children = Native.FindProcesses("Antigravity.exe").Where(p => ids.Contains(p.ParentPid)).ToList();
                if (victims.Count == 0 && children.Count == 0) return;
                foreach (var p in children.Concat(victims))
                {
                    try { using (var proc = Process.GetProcessById(p.Pid)) proc.Kill(); } catch (Exception) { }
                }
                Thread.Sleep(400);
            }
        }

        static void StartPlain(IEnumerable<string> passThrough)
        {
            var info = new ProcessStartInfo(clientExe)
            {
                UseShellExecute = false,
                WorkingDirectory = Path.GetDirectoryName(clientExe),
                Arguments = BuildArguments((fixture ? new[] { "--user-data-dir=" + profileDir } : new string[0]).Concat(passThrough)),
            };
            using (Process.Start(info)) { }
        }

        static string lastBoundsKey;

        static void SaveLastWindowBounds(Process client, IntPtr hintHwnd, string boundsCachePath)
        {
            if (string.IsNullOrEmpty(boundsCachePath) || client == null) return;
            try
            {
                if (client.HasExited) return;
                uint pid = unchecked((uint)client.Id);
                IntPtr hwnd = Native.IsWindowValid(hintHwnd) ? hintHwnd : Native.FindMainWindow(pid);
                Native.WindowBounds b;
                if (hwnd == IntPtr.Zero || !Native.TryGetWindowBounds(hwnd, out b)) return;
                string key = b.Left + "," + b.Top + "," + b.Right + "," + b.Bottom + "," + b.IsMaximized;
                if (key == lastBoundsKey) return;
                lastBoundsKey = key;
                Directory.CreateDirectory(Path.GetDirectoryName(boundsCachePath));
                string json = string.Format("{{\"left\":{0},\"top\":{1},\"right\":{2},\"bottom\":{3},\"isMaximized\":{4}}}",
                    b.Left, b.Top, b.Right, b.Bottom, b.IsMaximized ? "true" : "false");
                File.WriteAllText(boundsCachePath, json, new UTF8Encoding(false));
            }
            catch (Exception) { }
        }

        sealed class ClientWindowGuard : IDisposable
        {
            const uint EventObjectShow = 0x8002;
            const uint EventSystemForeground = 0x0003;
            const uint WinEventOutOfContext = 0x0000;

            readonly Process client;
            readonly uint ownerPid;
            readonly object gate = new object();
            Native.WinEventDelegate winEventCb;
            Thread hookThread;
            ApplicationContext hookContext;
            volatile bool holding = true;
            volatile bool revealed;
            volatile bool disposed;
            IntPtr heldHwnd;
            int hideCount;

            public ClientWindowGuard(Process client)
            {
                this.client = client;
                ownerPid = unchecked((uint)client.Id);
                Start();
            }

            void SuppressIfNeeded(IntPtr hwnd)
            {
                if (!holding || hwnd == IntPtr.Zero) return;
                if (!Native.IsMainCandidate(hwnd, ownerPid)) return;
                if (heldHwnd == IntPtr.Zero) heldHwnd = hwnd;
                if (Native.IsWindowVisibleSafe(hwnd))
                {
                    Native.HideWindow(hwnd);
                    int count = Interlocked.Increment(ref hideCount);
                    if (count == 1) Log.Write("client-window-held", "hwnd", hwnd.ToInt64());
                }
            }

            void Start()
            {
                hookThread = new Thread(() =>
                {
                    IntPtr showHook = IntPtr.Zero, fgHook = IntPtr.Zero;
                    System.Windows.Forms.Timer poll = null;
                    var ctx = new ApplicationContext();
                    lock (gate)
                    {
                        if (!holding) return;
                        hookContext = ctx;
                    }
                    try
                    {
                        winEventCb = (hook, evt, hwnd, idObj, idChild, tid, time) =>
                        {
                            if (!holding) return;
                            if (evt == EventObjectShow && (idObj != 0 || idChild != 0)) return;
                            SuppressIfNeeded(hwnd);
                        };
                        showHook = Native.SetWinEventHook(EventObjectShow, EventObjectShow, IntPtr.Zero, winEventCb, ownerPid, 0, WinEventOutOfContext);
                        fgHook = Native.SetWinEventHook(EventSystemForeground, EventSystemForeground, IntPtr.Zero, winEventCb, ownerPid, 0, WinEventOutOfContext);
                        poll = new System.Windows.Forms.Timer { Interval = 10 };
                        poll.Tick += (s, e) =>
                        {
                            if (!holding || client.HasExited)
                            {
                                poll.Stop();
                                ctx.ExitThread();
                                return;
                            }
                            SuppressIfNeeded(Native.FindMainWindow(ownerPid));
                        };
                        poll.Start();
                        SuppressIfNeeded(Native.FindMainWindow(ownerPid));
                        Application.Run(ctx);
                    }
                    catch (Exception) { }
                    finally
                    {
                        if (poll != null) { try { poll.Stop(); poll.Dispose(); } catch (Exception) { } }
                        if (showHook != IntPtr.Zero) { try { Native.UnhookWinEvent(showHook); } catch (Exception) { } }
                        if (fgHook != IntPtr.Zero) { try { Native.UnhookWinEvent(fgHook); } catch (Exception) { } }
                        lock (gate) { if (ReferenceEquals(hookContext, ctx)) hookContext = null; }
                        try { ctx.Dispose(); } catch (Exception) { }
                    }
                })
                {
                    IsBackground = true,
                    Name = "IneffaColdStartGuard"
                };
                hookThread.SetApartmentState(ApartmentState.STA);
                hookThread.Start();
            }

            void StopHold()
            {
                holding = false;
                ApplicationContext ctx;
                lock (gate) { ctx = hookContext; }
                if (ctx != null) { try { ctx.ExitThread(); } catch (Exception) { } }
                try { if (hookThread != null && hookThread.IsAlive) hookThread.Join(300); } catch (Exception) { }
            }

            public bool RevealUnderOpening(IntPtr overlayHwnd, bool shouldShow, bool userDragged, string boundsCachePath)
            {
                StopHold();
                if (!shouldShow || revealed) return false;
                revealed = true;
                try
                {
                    if (client.HasExited) return false;
                    IntPtr target = Native.IsWindowValid(heldHwnd) ? heldHwnd : Native.FindMainWindow(ownerPid);
                    if (target != IntPtr.Zero)
                    {
                        if (overlayHwnd != IntPtr.Zero) Native.AlignWindowsForReveal(overlayHwnd, target, userDragged);
                        SaveLastWindowBounds(client, target, boundsCachePath);
                        Native.RevealWindowNoActivate(target);
                        Log.Write("client-window-revealed", "hwnd", target.ToInt64(), "heldCount", hideCount, "dragged", userDragged);
                        return hideCount > 0;
                    }
                }
                catch (Exception) { }
                return false;
            }

            public void ReleaseAndFocus(bool shouldShow, string boundsCachePath)
            {
                StopHold();
                if (!shouldShow) return;
                try
                {
                    if (client.HasExited) return;
                    IntPtr target = Native.IsWindowValid(heldHwnd) ? heldHwnd : Native.FindMainWindow(ownerPid);
                    Native.BringToFront(ownerPid, target);
                    SaveLastWindowBounds(client, target, boundsCachePath);
                }
                catch (Exception) { }
            }

            public void Dispose()
            {
                if (disposed) return;
                disposed = true;
                StopHold();
            }
        }

        static void FocusClient(Process client)
        {
            try
            {
                Native.BringToFront(unchecked((uint)client.Id), IntPtr.Zero);
            }
            catch (Exception) { }
        }

        static string BuildArguments(IEnumerable<string> args)
        {
            var sb = new StringBuilder();
            foreach (string a in args)
            {
                if (sb.Length > 0) sb.Append(' ');
                if (a.Length > 0 && a.IndexOfAny(new[] { ' ', '\t', '"' }) < 0) { sb.Append(a); continue; }
                sb.Append('"');
                int slashes = 0;
                foreach (char c in a)
                {
                    if (c == '\\') { slashes++; continue; }
                    if (c == '"') { sb.Append('\\', slashes * 2 + 1); sb.Append('"'); }
                    else { sb.Append('\\', slashes); sb.Append(c); }
                    slashes = 0;
                }
                sb.Append('\\', slashes * 2);
                sb.Append('"');
            }
            return sb.ToString();
        }

        static string ShortHash(string text)
        {
            using (var sha = SHA256.Create())
                return BitConverter.ToString(sha.ComputeHash(Encoding.UTF8.GetBytes(text))).Replace("-", "").Substring(0, 16);
        }

        static object SafeExitCode(Process p)
        {
            try { return p.ExitCode; } catch (Exception) { return null; }
        }
    }
}
