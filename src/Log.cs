using System;
using System.Collections.Generic;
using System.IO;
using System.Text;
using System.Web.Script.Serialization;

namespace Ineffa
{
    /// <summary>Line-delimited JSON log under %LOCALAPPDATA%\IneffaAntigravity\logs. Never throws.</summary>
    internal static class Log
    {
        static readonly object Gate = new object();
        static string file;
        static readonly JavaScriptSerializer Json = new JavaScriptSerializer();

        public static string Directory { get; private set; }

        public static void Init(string dataDir)
        {
            try
            {
                Directory = Path.Combine(dataDir, "logs");
                System.IO.Directory.CreateDirectory(Directory);
                file = Path.Combine(Directory, "launcher.log");
                var info = new FileInfo(file);
                if (info.Exists && info.Length > 512 * 1024)
                {
                    string old = Path.Combine(Directory, "launcher.1.log");
                    if (File.Exists(old)) File.Delete(old);
                    File.Move(file, old);
                }
            }
            catch (Exception) { file = null; }
        }

        public static void Write(string evt, params object[] pairs)
        {
            if (file == null) return;
            try
            {
                var entry = new Dictionary<string, object>();
                entry["at"] = DateTime.Now.ToString("o");
                entry["pid"] = System.Diagnostics.Process.GetCurrentProcess().Id;
                entry["event"] = evt;
                for (int i = 0; i + 1 < pairs.Length; i += 2) entry[Convert.ToString(pairs[i])] = pairs[i + 1];
                string line = Json.Serialize(entry) + Environment.NewLine;
                lock (Gate) File.AppendAllText(file, line, new UTF8Encoding(false));
            }
            catch (Exception) { }
        }
    }
}
