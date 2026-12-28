using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;

namespace Ineffa
{
    /// <summary>
    /// Attaches to the Antigravity client this launcher started (verified by its loopback DevTools
    /// listener), keeps every workbench page themed, and reports when the composer is ready.
    /// </summary>
    internal sealed class Injector
    {
        static readonly Regex PageUrl = new Regex(@"^https?://127\.0\.0\.1:\d+/(?:(?:c|s|customizations|settings|artifact|onboarding)(?:/[^?#]*)?)?(?:[?#]|$)");
        static readonly Regex TargetId = new Regex("^[A-Za-z0-9-]+$");

        readonly Process client;
        readonly string profileDir;
        readonly string appRoot;
        readonly DateTime startedUtc;
        readonly ConcurrentDictionary<string, Attached> attached = new ConcurrentDictionary<string, Attached>();
        Payload payload;
        DateTime cssStamp;

        public readonly ManualResetEventSlim Ready = new ManualResetEventSlim(false);
        public event Action<string> Note;

        sealed class Attached
        {
            public CdpSession Session;
            public string ScriptId;
        }

        public Injector(Process client, string profileDir, string appRoot, Payload payload, DateTime startedUtc)
        {
            this.client = client;
            this.profileDir = profileDir;
            this.appRoot = appRoot;
            this.payload = payload;
            this.startedUtc = startedUtc;
            cssStamp = StampOf(Path.Combine(appRoot, "web", "theme.css"));
        }

        public async Task RunAsync(CancellationToken cancel)
        {
            string host = await DiscoverAsync(cancel).ConfigureAwait(false);
            if (host == null) return;
            while (!cancel.IsCancellationRequested && !client.HasExited)
            {
                try
                {
                    await SyncTargetsAsync(host).ConfigureAwait(false);
                    await HotReloadCssAsync().ConfigureAwait(false);
                }
                catch (Exception ex) { Log.Write("sync-error", "error", ex.Message); }
                try { await Task.Delay(Ready.IsSet ? 2000 : 600, cancel).ConfigureAwait(false); }
                catch (TaskCanceledException) { break; }
            }
            foreach (var a in attached.Values) a.Session.Dispose();
            attached.Clear();
        }

        /// <summary>Waits for this client's DevToolsActivePort and proves the listener is ours.</summary>
        async Task<string> DiscoverAsync(CancellationToken cancel)
        {
            string portFile = Path.Combine(profileDir, "DevToolsActivePort");
            var clock = Stopwatch.StartNew();
            while (!cancel.IsCancellationRequested && !client.HasExited && clock.Elapsed < TimeSpan.FromSeconds(40))
            {
                try
                {
                    var info = new FileInfo(portFile);
                    if (info.Exists && info.LastWriteTimeUtc >= startedUtc.AddSeconds(-2))
                    {
                        string[] lines = File.ReadAllLines(portFile);
                        int port;
                        if (lines.Length >= 2 && int.TryParse(lines[0].Trim(), out port) && port > 1023 && port < 65536
                            && Regex.IsMatch(lines[1].Trim(), "^/devtools/browser/[A-Za-z0-9-]+$")
                            && Native.IsLoopbackListenerOwnedBy(port, client.Id))
                        {
                            string host = "127.0.0.1:" + port;
                            var version = Http.GetJson("http://" + host + "/json/version", 2000) as Dictionary<string, object>;
                            object ws;
                            if (version != null && version.TryGetValue("webSocketDebuggerUrl", out ws)
                                && Convert.ToString(ws) == "ws://" + host + lines[1].Trim())
                            {
                                Log.Write("devtools-verified", "port", port, "elapsedMs", (long)clock.Elapsed.TotalMilliseconds);
                                return host;
                            }
                        }
                    }
                }
                catch (Exception) { }
                try { await Task.Delay(250, cancel).ConfigureAwait(false); }
                catch (TaskCanceledException) { break; }
            }
            Log.Write("devtools-unavailable", "clientExited", client.HasExited);
            return null;
        }

        async Task SyncTargetsAsync(string host)
        {
            var list = Http.GetJson("http://" + host + "/json/list", 2000) as object[];
            if (list == null) return;
            var live = new HashSet<string>();
            foreach (var item in list.OfType<Dictionary<string, object>>())
            {
                string type = Get(item, "type"), url = Get(item, "url"), id = Get(item, "id"), ws = Get(item, "webSocketDebuggerUrl");
                if (type != "page" || !TargetId.IsMatch(id) || ws != "ws://" + host + "/devtools/page/" + id) continue;
                live.Add(id);
                if (attached.ContainsKey(id) || !PageUrl.IsMatch(url)) continue;
                await AttachAsync(id, ws).ConfigureAwait(false);
            }
            foreach (var id in attached.Keys.Where(k => !live.Contains(k)).ToList())
            {
                Attached gone;
                if (attached.TryRemove(id, out gone)) gone.Session.Dispose();
            }
        }

        async Task AttachAsync(string id, string ws)
        {
            CdpSession session;
            try { session = await CdpSession.ConnectAsync(ws, 3000).ConfigureAwait(false); }
            catch (Exception ex) { Log.Write("attach-failed", "target", id, "error", ex.Message); return; }
            var entry = new Attached { Session = session };
            if (!attached.TryAdd(id, entry)) { session.Dispose(); return; }
            session.Closed += () => { Attached gone; attached.TryRemove(id, out gone); };
            session.EventReceived += (method, p) =>
            {
                if (method != "Runtime.bindingCalled" || Get(p, "name") != "__ineffaHost") return;
                OnHostMessage(Get(p, "payload"));
            };
            try
            {
                await session.SendAsync("Runtime.addBinding", Params("name", "__ineffaHost"), 4000).ConfigureAwait(false);
                await session.SendAsync("Page.enable", null, 4000).ConfigureAwait(false);
                var added = await session.SendAsync("Page.addScriptToEvaluateOnNewDocument", Params("source", payload.Script), 15000).ConfigureAwait(false);
                entry.ScriptId = Get(added, "identifier");
                var status = await session.EvaluateAsync(payload.Script, 60000).ConfigureAwait(false) as Dictionary<string, object>;
                Log.Write("target-themed", "target", id, "status", status);
                object composer;
                if (status != null && status.TryGetValue("composer", out composer) && composer is bool && (bool)composer) MarkReady("evaluate");
            }
            catch (Exception ex) { Log.Write("theme-failed", "target", id, "error", ex.Message); }
        }

        void OnHostMessage(string json)
        {
            Dictionary<string, object> msg;
            try { msg = CdpSession.Json.DeserializeObject(json) as Dictionary<string, object>; }
            catch (Exception) { return; }
            if (msg == null) return;
            string type = Get(msg, "type");
            if (type == "ready") MarkReady("binding");
            else if (type == "mode") Log.Write("mode", "mode", Get(msg, "mode"));
            else if (type == "trace") Log.Write("boot-trace", "events", Get(msg, "events"));
            else if (type == "setting" && Get(msg, "key") == "opening")
            {
                // The cold-start opening is the only setting the host itself has to honour.
                string flag = Path.Combine(Program.DataDir, "no-opening");
                bool on = string.Equals(Get(msg, "value"), "true", StringComparison.OrdinalIgnoreCase);
                try
                {
                    Directory.CreateDirectory(Program.DataDir);
                    if (on) { if (File.Exists(flag)) File.Delete(flag); }
                    else File.WriteAllText(flag, "");
                    Log.Write("setting", "key", "opening", "value", on);
                }
                catch (Exception ex) { Log.Write("setting-failed", "error", ex.Message); }
            }
        }

        void MarkReady(string via)
        {
            if (Ready.IsSet) return;
            Ready.Set();
            Log.Write("theme-ready", "via", via, "elapsedMs", (long)(DateTime.UtcNow - startedUtc).TotalMilliseconds);
            var note = Note;
            if (note != null) note("ready");
        }

        /// <summary>Editing web/theme.css restyles the running app within a couple of seconds.</summary>
        async Task HotReloadCssAsync()
        {
            string path = Path.Combine(appRoot, "web", "theme.css");
            DateTime stamp = StampOf(path);
            if (stamp == cssStamp) return;
            cssStamp = stamp;
            Payload next;
            try { next = Payload.Build(appRoot); }
            catch (Exception ex) { Log.Write("css-reload-failed", "error", ex.Message); return; }
            if (next.ThemeCss == payload.ThemeCss) return;
            payload = next;
            foreach (var a in attached.Values.ToList())
            {
                try
                {
                    await a.Session.EvaluateAsync(Payload.CssUpdateExpression(next.ThemeCss), 5000).ConfigureAwait(false);
                    if (a.ScriptId != null)
                        await a.Session.SendAsync("Page.removeScriptToEvaluateOnNewDocument", Params("identifier", a.ScriptId), 5000).ConfigureAwait(false);
                    var added = await a.Session.SendAsync("Page.addScriptToEvaluateOnNewDocument", Params("source", next.Script), 15000).ConfigureAwait(false);
                    a.ScriptId = Get(added, "identifier");
                }
                catch (Exception) { }
            }
            Log.Write("css-hot-reloaded", "bytes", next.ThemeCss.Length);
        }

        /// <summary>Runs a small expression on every themed page (e.g. the entrance after the opening).</summary>
        public void Broadcast(string expression)
        {
            foreach (var a in attached.Values.ToList())
            {
                var session = a.Session;
                Task.Run(async () =>
                {
                    try { await session.EvaluateAsync(expression, 3000).ConfigureAwait(false); } catch (Exception) { }
                });
            }
        }

        static DateTime StampOf(string path)
        {
            try { return File.GetLastWriteTimeUtc(path); } catch (Exception) { return DateTime.MinValue; }
        }

        static string Get(Dictionary<string, object> d, string key)
        {
            object v;
            return d != null && d.TryGetValue(key, out v) && v != null ? Convert.ToString(v) : "";
        }

        static Dictionary<string, object> Params(string key, object value)
        {
            var d = new Dictionary<string, object>();
            d[key] = value;
            return d;
        }
    }
}
