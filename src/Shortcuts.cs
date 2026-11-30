using System;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;

namespace Ineffa
{
    /// <summary>
    /// Shortcut management. Every shortcut carries Antigravity's AppUserModelID so the running
    /// window groups with the pinned icon on the taskbar.
    /// </summary>
    internal static class Shortcuts
    {
        const string AppId = "electron.app.Antigravity";
        const string ThemedName = "伊涅芙 · Antigravity.lnk";
        const string OriginalName = "Antigravity.lnk";

        static string Desktop { get { return Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory); } }
        static string StartMenu { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs)); } }
        static string Taskbar
        {
            get
            {
                return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
                    @"Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar");
            }
        }

        public static string Install(string self, string clientExe)
        {
            var done = new List<string>();
            foreach (string dir in new[] { Desktop, StartMenu })
            {
                string path = Path.Combine(dir, ThemedName);
                Write(path, self, clientExe, "启动带伊涅芙主题的 Antigravity");
                done.Add(path);
            }
            return "已创建快捷方式：\n" + string.Join("\n", done) + "\n\n原版 Antigravity 的入口保持不变。";
        }

        /// <summary>Re-points the existing desktop and taskbar Antigravity shortcuts at the launcher.</summary>
        public static string TakeOver(string self, string clientExe, string dataDir)
        {
            string backup = Path.Combine(dataDir, "shortcut-backup");
            Directory.CreateDirectory(backup);
            var done = new List<string>();
            foreach (var pair in new[] { new[] { Desktop, "Desktop" }, new[] { Taskbar, "TaskBar" } })
            {
                string path = Path.Combine(pair[0], OriginalName);
                if (!File.Exists(path)) continue;
                string saved = Path.Combine(backup, pair[1] + "-" + OriginalName);
                if (!File.Exists(saved) && !string.Equals(Target(path), self, StringComparison.OrdinalIgnoreCase))
                    File.Copy(path, saved, false);
                Write(path, self, clientExe, "Antigravity（伊涅芙主题）");
                done.Add(path);
            }
            if (done.Count == 0)
            {
                string path = Path.Combine(Desktop, ThemedName);
                Write(path, self, clientExe, "启动带伊涅芙主题的 Antigravity");
                done.Add(path);
            }
            return "已接管入口：\n" + string.Join("\n", done) + "\n\n原快捷方式备份在：\n" + backup
                + "\n运行 IneffaAntigravity.exe --restore 可以还原。";
        }

        public static string Restore(string clientExe, string dataDir)
        {
            string backup = Path.Combine(dataDir, "shortcut-backup");
            var done = new List<string>();
            foreach (var pair in new[] { new[] { Desktop, "Desktop" }, new[] { Taskbar, "TaskBar" } })
            {
                string path = Path.Combine(pair[0], OriginalName);
                string saved = Path.Combine(backup, pair[1] + "-" + OriginalName);
                if (File.Exists(saved)) { File.Copy(saved, path, true); done.Add(path); }
                else if (File.Exists(path)) { Write(path, clientExe, clientExe, "Antigravity"); done.Add(path); }
            }
            foreach (string dir in new[] { Desktop, StartMenu })
            {
                string themed = Path.Combine(dir, ThemedName);
                if (File.Exists(themed)) { File.Delete(themed); done.Add(themed + "（已删除）"); }
            }
            return done.Count == 0 ? "没有需要还原的快捷方式。" : "已还原：\n" + string.Join("\n", done);
        }

        // ---------- COM ----------

        [ComImport, Guid("00021401-0000-0000-C000-000000000046")] class ShellLink { }

        [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("000214F9-0000-0000-C000-000000000046")]
        interface IShellLinkW
        {
            void GetPath([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder file, int max, IntPtr findData, int flags);
            void GetIDList(out IntPtr ppidl);
            void SetIDList(IntPtr pidl);
            void GetDescription([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder name, int max);
            void SetDescription([MarshalAs(UnmanagedType.LPWStr)] string name);
            void GetWorkingDirectory([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder dir, int max);
            void SetWorkingDirectory([MarshalAs(UnmanagedType.LPWStr)] string dir);
            void GetArguments([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder args, int max);
            void SetArguments([MarshalAs(UnmanagedType.LPWStr)] string args);
            void GetHotkey(out short hotkey);
            void SetHotkey(short hotkey);
            void GetShowCmd(out int showCmd);
            void SetShowCmd(int showCmd);
            void GetIconLocation([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder path, int max, out int index);
            void SetIconLocation([MarshalAs(UnmanagedType.LPWStr)] string path, int index);
            void SetRelativePath([MarshalAs(UnmanagedType.LPWStr)] string path, int reserved);
            void Resolve(IntPtr hwnd, int flags);
            void SetPath([MarshalAs(UnmanagedType.LPWStr)] string file);
        }

        [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("0000010b-0000-0000-C000-000000000046")]
        interface IPersistFile
        {
            void GetClassID(out Guid id);
            [PreserveSig] int IsDirty();
            void Load([MarshalAs(UnmanagedType.LPWStr)] string file, int mode);
            void Save([MarshalAs(UnmanagedType.LPWStr)] string file, [MarshalAs(UnmanagedType.Bool)] bool remember);
            void SaveCompleted([MarshalAs(UnmanagedType.LPWStr)] string file);
            void GetCurFile([MarshalAs(UnmanagedType.LPWStr)] out string file);
        }

        [StructLayout(LayoutKind.Sequential, Pack = 4)] struct PropertyKey { public Guid FormatId; public int PropertyId; }
        [StructLayout(LayoutKind.Sequential)] struct PropVariant { public ushort Type; public ushort R1, R2, R3; public IntPtr Value; public IntPtr Value2; }

        [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99")]
        interface IPropertyStore
        {
            void GetCount(out int count);
            void GetAt(int index, out PropertyKey key);
            void GetValue(ref PropertyKey key, out PropVariant value);
            void SetValue(ref PropertyKey key, ref PropVariant value);
            void Commit();
        }

        [DllImport("ole32.dll")] static extern int PropVariantClear(ref PropVariant value);

        static void Write(string path, string target, string iconSource, string description)
        {
            var link = (IShellLinkW)new ShellLink();
            try
            {
                link.SetPath(target);
                link.SetWorkingDirectory(Path.GetDirectoryName(target));
                link.SetArguments("");
                link.SetDescription(description);
                link.SetIconLocation(File.Exists(iconSource) ? iconSource : target, 0);
                var store = (IPropertyStore)link;
                var key = new PropertyKey { FormatId = new Guid("9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3"), PropertyId = 5 };
                var value = new PropVariant { Type = 31 /* VT_LPWSTR */, Value = Marshal.StringToCoTaskMemUni(AppId) };
                try { store.SetValue(ref key, ref value); store.Commit(); }
                finally { PropVariantClear(ref value); }
                ((IPersistFile)link).Save(path, true);
            }
            finally { Marshal.FinalReleaseComObject(link); }
        }

        static string Target(string path)
        {
            var link = (IShellLinkW)new ShellLink();
            try
            {
                ((IPersistFile)link).Load(path, 0);
                var sb = new StringBuilder(1024);
                link.GetPath(sb, sb.Capacity, IntPtr.Zero, 0);
                return sb.ToString();
            }
            catch (Exception) { return ""; }
            finally { Marshal.FinalReleaseComObject(link); }
        }
    }
}
