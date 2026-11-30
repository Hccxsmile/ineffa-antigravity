using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Management;
using System.Runtime.InteropServices;

namespace Ineffa
{
    /// <summary>Win32 helpers: DPI, loopback listener ownership, process discovery, window focus.</summary>
    internal static class Native
    {
        // ---------- DPI ----------
        [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr value);
        [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
        [DllImport("shcore.dll")] static extern int GetDpiForMonitor(IntPtr monitor, int dpiType, out uint dpiX, out uint dpiY);
        [DllImport("user32.dll")] static extern IntPtr MonitorFromPoint(POINT pt, uint flags);
        [StructLayout(LayoutKind.Sequential)] struct POINT { public int X, Y; }

        public static void EnablePerMonitorDpi()
        {
            try { if (SetProcessDpiAwarenessContext(new IntPtr(-4))) return; } catch (EntryPointNotFoundException) { }
            try { SetProcessDPIAware(); } catch (EntryPointNotFoundException) { }
        }

        /// <summary>Scale factor of the monitor that holds a physical point (1.0 = 96 dpi).</summary>
        public static double ScaleAt(Point physical)
        {
            try
            {
                POINT p; p.X = physical.X; p.Y = physical.Y;
                IntPtr monitor = MonitorFromPoint(p, 2 /* MONITOR_DEFAULTTONEAREST */);
                uint x, y;
                if (GetDpiForMonitor(monitor, 0, out x, out y) == 0 && x > 0) return x / 96.0;
            }
            catch (DllNotFoundException) { }
            catch (EntryPointNotFoundException) { }
            return 1.0;
        }

        // ---------- TCP listener ownership ----------
        [DllImport("iphlpapi.dll", SetLastError = true)]
        static extern uint GetExtendedTcpTable(IntPtr table, ref int size, bool sort, int ipVersion, int tableClass, uint reserved);

        [StructLayout(LayoutKind.Sequential)]
        struct TcpRow { public uint State, LocalAddr, LocalPort, RemoteAddr, RemotePort, OwningPid; }

        /// <summary>True only when the port listens on 127.0.0.1 and every IPv4 listener on it belongs to pid.</summary>
        public static bool IsLoopbackListenerOwnedBy(int port, int pid)
        {
            int size = 0;
            GetExtendedTcpTable(IntPtr.Zero, ref size, false, 2, 3 /* TCP_TABLE_OWNER_PID_LISTENER */, 0);
            if (size <= 0) return false;
            IntPtr buffer = Marshal.AllocHGlobal(size);
            try
            {
                if (GetExtendedTcpTable(buffer, ref size, false, 2, 3, 0) != 0) return false;
                int count = Marshal.ReadInt32(buffer);
                int rowSize = Marshal.SizeOf(typeof(TcpRow));
                bool found = false;
                for (int i = 0; i < count; i++)
                {
                    var row = (TcpRow)Marshal.PtrToStructure(new IntPtr(buffer.ToInt64() + 4 + i * rowSize), typeof(TcpRow));
                    int rowPort = (int)(((row.LocalPort & 0xFF) << 8) | ((row.LocalPort >> 8) & 0xFF));
                    if (rowPort != port) continue;
                    if (row.OwningPid != (uint)pid) return false;
                    if (row.LocalAddr != 0x0100007F) return false; // must be 127.0.0.1 only
                    found = true;
                }
                return found;
            }
            finally { Marshal.FreeHGlobal(buffer); }
        }

        // ---------- processes ----------
        internal sealed class ProcInfo
        {
            public int Pid;
            public int ParentPid;
            public string Path;
            public string CommandLine;
        }

        public static List<ProcInfo> FindProcesses(string imageName)
        {
            var list = new List<ProcInfo>();
            try
            {
                string query = "SELECT ProcessId, ParentProcessId, ExecutablePath, CommandLine FROM Win32_Process WHERE Name='"
                    + imageName.Replace("'", "") + "'";
                using (var searcher = new ManagementObjectSearcher(query))
                using (var results = searcher.Get())
                {
                    foreach (ManagementObject mo in results)
                    {
                        using (mo)
                        {
                            list.Add(new ProcInfo
                            {
                                Pid = Convert.ToInt32(mo["ProcessId"]),
                                ParentPid = Convert.ToInt32(mo["ParentProcessId"]),
                                Path = mo["ExecutablePath"] as string ?? "",
                                CommandLine = mo["CommandLine"] as string ?? "",
                            });
                        }
                    }
                }
            }
            catch (ManagementException) { }
            catch (COMException) { }
            return list;
        }

        public static bool IsAlive(int pid)
        {
            try { using (var p = Process.GetProcessById(pid)) return !p.HasExited; }
            catch (ArgumentException) { return false; }
            catch (InvalidOperationException) { return false; }
        }

        // ---------- focus ----------
        [DllImport("user32.dll")] public static extern bool AllowSetForegroundWindow(int pid);
        [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hwnd);
        [DllImport("user32.dll")] public static extern bool ReleaseCapture();
        [DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr hwnd, int msg, IntPtr wParam, IntPtr lParam);

        // ---------- DWM (transparent opening window) ----------
        [StructLayout(LayoutKind.Sequential)] public struct MARGINS { public int Left, Right, Top, Bottom; }
        [DllImport("dwmapi.dll")] public static extern int DwmSetWindowAttribute(IntPtr hwnd, int attribute, ref uint value, int size);
        [DllImport("dwmapi.dll")] public static extern int DwmExtendFrameIntoClientArea(IntPtr hwnd, ref MARGINS margins);
    }
}
