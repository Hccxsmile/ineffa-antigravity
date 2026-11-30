using System;
using System.Collections.Generic;
using System.IO;
using System.Security.Cryptography;
using System.Text;

namespace Ineffa
{
    /// <summary>
    /// Builds the script injected into Antigravity: the files in web/ plus local assets as base64.
    /// Everything is read from disk at launch, so editing web/theme.css needs no rebuild.
    /// </summary>
    internal sealed class Payload
    {
        static readonly string[] Scripts = { "iris.js", "birgitta.js", "scene.js", "overdrive.js", "serene.js", "runtime.js" };

        // name -> (file, mime). Missing files are simply skipped; the theme degrades gracefully.
        static readonly string[][] Assets =
        {
            new[] { "wallpaper", "ineffa-daily.jpg", "image/jpeg" },
            new[] { "splash", "ineffa-splash.png", "image/png" },
            new[] { "clip", "ineffa-awakening.mp4", "video/mp4" },
            new[] { "avatar", "ineffa-icon.png", "image/png" },
            new[] { "thinking", "ineffa-thinking.png", "image/png" },
            new[] { "search", "ineffa-search.png", "image/png" },
            new[] { "signature", "ineffa-signature.apng", "image/png" },
            new[] { "signatureStill", "ineffa-signature.png", "image/png" },
        };

        public string Revision { get; private set; }
        public string Script { get; private set; }
        public string ThemeCss { get; private set; }
        public List<string> PresentAssets { get; private set; }

        public static Payload Build(string appRoot)
        {
            string web = Path.Combine(appRoot, "web");
            string assets = Path.Combine(appRoot, "assets");
            var hash = SHA256.Create();
            var digest = new MemoryStream();
            Func<string, string> readWeb = name =>
            {
                string text = File.ReadAllText(Path.Combine(web, name), Encoding.UTF8);
                byte[] b = Encoding.UTF8.GetBytes(text);
                digest.Write(b, 0, b.Length);
                return text;
            };

            var payload = new Payload { PresentAssets = new List<string>() };
            var boot = new Dictionary<string, object>();
            string[] scripts = Scripts;
            var styles = new Dictionary<string, string> {
                { "css", "theme.css" }, { "sceneCss", "scene.css" }, { "overdriveCss", "overdrive.css" }, { "sereneCss", "serene.css" },
            };
            // web/manifest.json lists the injected files, so new scripts need no launcher rebuild.
            try
            {
                var manifest = CdpSession.Json.DeserializeObject(File.ReadAllText(Path.Combine(web, "manifest.json"), Encoding.UTF8)) as Dictionary<string, object>;
                object list, map;
                if (manifest != null && manifest.TryGetValue("scripts", out list) && list is object[])
                    scripts = Array.ConvertAll((object[])list, o => Convert.ToString(o));
                if (manifest != null && manifest.TryGetValue("styles", out map) && map is Dictionary<string, object>)
                {
                    styles.Clear();
                    foreach (var kv in (Dictionary<string, object>)map) styles[kv.Key] = Convert.ToString(kv.Value);
                }
            }
            catch (IOException) { }
            catch (ArgumentException) { }
            foreach (var kv in styles)
            {
                if (!SafeName(kv.Value) || !File.Exists(Path.Combine(web, kv.Value))) continue;
                boot[kv.Key] = readWeb(kv.Value);
            }
            object themeCss;
            payload.ThemeCss = boot.TryGetValue("css", out themeCss) ? (string)themeCss : "";
            var sources = new StringBuilder();
            foreach (string name in scripts)
            {
                if (!SafeName(name) || !File.Exists(Path.Combine(web, name))) continue;
                sources.Append(readWeb(name)).Append("\n;\n");
            }

            var assetMap = new Dictionary<string, object>();
            foreach (var a in Assets)
            {
                string file = Path.Combine(assets, a[1]);
                if (!File.Exists(file)) continue;
                byte[] bytes = File.ReadAllBytes(file);
                if (bytes.Length == 0 || bytes.Length > 24 * 1024 * 1024) continue;
                byte[] fileHash = hash.ComputeHash(bytes);
                digest.Write(fileHash, 0, fileHash.Length);
                var entry = new Dictionary<string, object>();
                entry["type"] = a[2];
                entry["data"] = Convert.ToBase64String(bytes);
                assetMap[a[0]] = entry;
                payload.PresentAssets.Add(a[0]);
            }
            boot["assets"] = assetMap;
            // Host-owned settings the page can read (and change through the __ineffaHost binding).
            var settings = new Dictionary<string, object>();
            settings["opening"] = !File.Exists(Path.Combine(Program.DataDir, "no-opening"));
            boot["settings"] = settings;
            payload.Revision = BitConverter.ToString(hash.ComputeHash(digest.ToArray())).Replace("-", "").Substring(0, 16).ToLowerInvariant();
            boot["revision"] = payload.Revision;

            payload.Script = "(async function () {\n"
                + "if (window.top !== window) return { supported: false };\n"
                + sources
                + "return await ineffaRuntime(" + CdpSession.Json.Serialize(boot) + ");\n"
                + "})()";
            return payload;
        }

        /// <summary>Plain file names inside web/ only (no paths, no traversal).</summary>
        static bool SafeName(string name)
        {
            return !string.IsNullOrEmpty(name) && name.IndexOfAny(Path.GetInvalidFileNameChars()) < 0
                && name.IndexOf("..", StringComparison.Ordinal) < 0;
        }

        public static string CssUpdateExpression(string css)
        {
            return "window.__INEFFA__ ? window.__INEFFA__.updateCss(" + CdpSession.Json.Serialize(css) + ") : false";
        }
    }
}
