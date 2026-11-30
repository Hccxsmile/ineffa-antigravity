using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Net.WebSockets;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;

namespace Ineffa
{
    /// <summary>Minimal Chrome DevTools Protocol client for one page target.</summary>
    internal sealed class CdpSession : IDisposable
    {
        public static readonly JavaScriptSerializer Json = new JavaScriptSerializer { MaxJsonLength = int.MaxValue, RecursionLimit = 512 };

        readonly ClientWebSocket socket = new ClientWebSocket();
        readonly SemaphoreSlim sendGate = new SemaphoreSlim(1, 1);
        readonly ConcurrentDictionary<int, TaskCompletionSource<Dictionary<string, object>>> pending =
            new ConcurrentDictionary<int, TaskCompletionSource<Dictionary<string, object>>>();
        readonly CancellationTokenSource life = new CancellationTokenSource();
        int nextId;
        int closed;

        public event Action<string, Dictionary<string, object>> EventReceived;
        public event Action Closed;
        public bool IsOpen { get { return closed == 0 && socket.State == WebSocketState.Open; } }

        public static async Task<CdpSession> ConnectAsync(string url, int timeoutMs)
        {
            var session = new CdpSession();
            session.socket.Options.Proxy = null;
            session.socket.Options.KeepAliveInterval = TimeSpan.FromSeconds(20);
            using (var cts = new CancellationTokenSource(timeoutMs))
            {
                await session.socket.ConnectAsync(new Uri(url), cts.Token).ConfigureAwait(false);
            }
            var loop = Task.Run(() => session.ReceiveLoop());
            return session;
        }

        public async Task<Dictionary<string, object>> SendAsync(string method, Dictionary<string, object> parameters, int timeoutMs)
        {
            int id = Interlocked.Increment(ref nextId);
            var tcs = new TaskCompletionSource<Dictionary<string, object>>();
            pending[id] = tcs;
            var message = new Dictionary<string, object>();
            message["id"] = id;
            message["method"] = method;
            message["params"] = parameters ?? new Dictionary<string, object>();
            byte[] bytes = Encoding.UTF8.GetBytes(Json.Serialize(message));
            await sendGate.WaitAsync().ConfigureAwait(false);
            try
            {
                using (var cts = new CancellationTokenSource(Math.Max(timeoutMs, 5000)))
                {
                    await socket.SendAsync(new ArraySegment<byte>(bytes), WebSocketMessageType.Text, true, cts.Token).ConfigureAwait(false);
                }
            }
            finally { sendGate.Release(); }
            var finished = await Task.WhenAny(tcs.Task, Task.Delay(timeoutMs)).ConfigureAwait(false);
            TaskCompletionSource<Dictionary<string, object>> removed;
            pending.TryRemove(id, out removed);
            if (finished != tcs.Task) throw new TimeoutException(method + " timed out");
            var response = tcs.Task.Result;
            if (response.ContainsKey("error")) throw new InvalidOperationException(method + ": " + Json.Serialize(response["error"]));
            object result;
            return response.TryGetValue("result", out result) ? result as Dictionary<string, object> ?? new Dictionary<string, object>()
                                                               : new Dictionary<string, object>();
        }

        /// <summary>Runtime.evaluate returning the JSON-converted value, or null when the page threw.</summary>
        public async Task<object> EvaluateAsync(string expression, int timeoutMs)
        {
            var p = new Dictionary<string, object>();
            p["expression"] = expression;
            p["awaitPromise"] = true;
            p["returnByValue"] = true;
            var result = await SendAsync("Runtime.evaluate", p, timeoutMs).ConfigureAwait(false);
            if (result.ContainsKey("exceptionDetails"))
            {
                Log.Write("evaluate-exception", "details", Json.Serialize(result["exceptionDetails"]));
                return null;
            }
            object remote;
            if (!result.TryGetValue("result", out remote)) return null;
            var dict = remote as Dictionary<string, object>;
            object value;
            return dict != null && dict.TryGetValue("value", out value) ? value : null;
        }

        async Task ReceiveLoop()
        {
            var buffer = new byte[64 * 1024];
            var message = new MemoryStream();
            try
            {
                while (socket.State == WebSocketState.Open && !life.IsCancellationRequested)
                {
                    var segment = new ArraySegment<byte>(buffer);
                    WebSocketReceiveResult received = await socket.ReceiveAsync(segment, life.Token).ConfigureAwait(false);
                    if (received.MessageType == WebSocketMessageType.Close) break;
                    message.Write(buffer, 0, received.Count);
                    if (!received.EndOfMessage) continue;
                    string text = Encoding.UTF8.GetString(message.GetBuffer(), 0, (int)message.Length);
                    message.SetLength(0);
                    Dispatch(text);
                }
            }
            catch (Exception) { }
            finally { Shutdown(); }
        }

        void Dispatch(string text)
        {
            Dictionary<string, object> msg;
            try { msg = Json.DeserializeObject(text) as Dictionary<string, object>; }
            catch (Exception) { return; }
            if (msg == null) return;
            object idValue;
            if (msg.TryGetValue("id", out idValue))
            {
                TaskCompletionSource<Dictionary<string, object>> tcs;
                if (pending.TryGetValue(Convert.ToInt32(idValue), out tcs)) tcs.TrySetResult(msg);
                return;
            }
            object method;
            if (msg.TryGetValue("method", out method))
            {
                object prms;
                msg.TryGetValue("params", out prms);
                var handler = EventReceived;
                if (handler != null)
                {
                    try { handler(Convert.ToString(method), prms as Dictionary<string, object> ?? new Dictionary<string, object>()); }
                    catch (Exception ex) { Log.Write("cdp-handler-error", "error", ex.Message); }
                }
            }
        }

        void Shutdown()
        {
            if (Interlocked.Exchange(ref closed, 1) != 0) return;
            foreach (var tcs in pending.Values) tcs.TrySetException(new IOException("target closed"));
            var handler = Closed;
            if (handler != null) { try { handler(); } catch (Exception) { } }
        }

        public void Dispose()
        {
            life.Cancel();
            try
            {
                if (socket.State == WebSocketState.Open)
                    socket.CloseOutputAsync(WebSocketCloseStatus.NormalClosure, "bye", CancellationToken.None).Wait(500);
            }
            catch (Exception) { }
            socket.Dispose();
            Shutdown();
        }
    }

    internal static class Http
    {
        public static object GetJson(string url, int timeoutMs)
        {
            var request = (HttpWebRequest)WebRequest.Create(url);
            request.Proxy = null;
            request.Timeout = timeoutMs;
            request.ReadWriteTimeout = timeoutMs;
            request.AllowAutoRedirect = false;
            using (var response = (HttpWebResponse)request.GetResponse())
            using (var reader = new StreamReader(response.GetResponseStream(), Encoding.UTF8))
            {
                return CdpSession.Json.DeserializeObject(reader.ReadToEnd());
            }
        }
    }
}
