using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Management;
using System.Runtime.InteropServices;
using System.Text;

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

        // ---------- focus & window hold ----------
        public struct WindowBounds
        {
            public int Left, Top, Right, Bottom;
            public bool IsMaximized;
            public int Width { get { return Right - Left; } }
            public int Height { get { return Bottom - Top; } }
        }

        delegate bool EnumWindowsProc(IntPtr hwnd, IntPtr lParam);
        public delegate void WinEventDelegate(IntPtr hWinEventHook, uint eventType, IntPtr hwnd, int idObject, int idChild, uint dwEventThread, uint dwmsEventTime);

        [StructLayout(LayoutKind.Sequential)] struct RECT { public int Left, Top, Right, Bottom; }
        [StructLayout(LayoutKind.Sequential)] struct MONITORINFO { public int Size; public RECT Monitor; public RECT Work; public uint Flags; }

        const int GwlExStyle = -20;
        const long WsExToolWindow = 0x00000080L;
        const int SwHide = 0;
        const int SwShow = 5;
        const int SwRestore = 9;
        const uint SwpNoSize = 0x0001;
        const uint SwpNoMove = 0x0002;
        const uint SwpNoZOrder = 0x0004;
        const uint SwpNoActivate = 0x0010;
        const uint SwpShowWindow = 0x0040;
        const uint SwpHideWindow = 0x0080;
        const uint SwpAsyncWindowPos = 0x4000;
        const int DwmwaExtendedFrameBounds = 9;
        static readonly IntPtr HwndTopMost = new IntPtr(-1);
        static readonly IntPtr HwndBottom = new IntPtr(1);

        [DllImport("user32.dll")] public static extern bool AllowSetForegroundWindow(int pid);
        [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hwnd);
        [DllImport("user32.dll")] public static extern bool ReleaseCapture();
        [DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr hwnd, int msg, IntPtr wParam, IntPtr lParam);
        [DllImport("user32.dll")] static extern bool EnumWindows(EnumWindowsProc callback, IntPtr data);
        [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);
        [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr hwnd, out RECT rect);
        [DllImport("user32.dll")] static extern bool IsWindow(IntPtr hwnd);
        [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hwnd);
        [DllImport("user32.dll")] static extern bool IsIconic(IntPtr hwnd);
        [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr hwnd);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowTextLength(IntPtr hwnd);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr hwnd, StringBuilder buffer, int maxCount);
        [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")] static extern IntPtr GetWindowLongPtr(IntPtr hwnd, int index);
        [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr hwnd, int cmd);
        [DllImport("user32.dll")] static extern bool ShowWindowAsync(IntPtr hwnd, int cmd);
        [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr hwnd, IntPtr insertAfter, int x, int y, int cx, int cy, uint flags);
        [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr hwnd, uint flags);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool GetMonitorInfo(IntPtr monitor, ref MONITORINFO info);
        [DllImport("user32.dll")] public static extern IntPtr SetWinEventHook(uint eventMin, uint eventMax, IntPtr module, WinEventDelegate cb, uint pid, uint threadId, uint flags);
        [DllImport("user32.dll")] public static extern bool UnhookWinEvent(IntPtr hook);

        public static bool IsMainCandidate(IntPtr hwnd, uint ownerPid)
        {
            if (hwnd == IntPtr.Zero || !IsWindow(hwnd)) return false;
            uint pid;
            GetWindowThreadProcessId(hwnd, out pid);
            if (pid != ownerPid) return false;
            long exStyle = GetWindowLongPtr(hwnd, GwlExStyle).ToInt64();
            if ((exStyle & WsExToolWindow) != 0) return false;
            var cls = new StringBuilder(64);
            if (GetClassName(hwnd, cls, cls.Capacity) <= 0) return false;
            if (!string.Equals(cls.ToString(), "Chrome_WidgetWin_1", StringComparison.Ordinal)) return false;
            if (IsIconic(hwnd)) return true;
            RECT r;
            if (!GetWindowRect(hwnd, out r)) return false;
            return (r.Right - r.Left) >= 320 && (r.Bottom - r.Top) >= 180;
        }

        public static IntPtr FindMainWindow(uint ownerPid)
        {
            IntPtr selected = IntPtr.Zero;
            long best = -1;
            EnumWindows((hwnd, data) =>
            {
                if (!IsMainCandidate(hwnd, ownerPid)) return true;
                RECT r;
                if (!GetWindowRect(hwnd, out r)) return true;
                bool minimized = IsIconic(hwnd);
                long width = Math.Max(0, r.Right - r.Left), height = Math.Max(0, r.Bottom - r.Top);
                long score = (IsWindowVisible(hwnd) ? 200000000L : 100000000L)
                    + (GetWindowTextLength(hwnd) > 0 ? 50000000L : 0)
                    + (minimized ? 10000000L : width * height);
                if (score > best) { selected = hwnd; best = score; }
                return true;
            }, IntPtr.Zero);
            return selected;
        }

        public static bool IsWindowValid(IntPtr hwnd) { return hwnd != IntPtr.Zero && IsWindow(hwnd); }
        public static bool IsWindowVisibleSafe(IntPtr hwnd) { return hwnd != IntPtr.Zero && IsWindow(hwnd) && IsWindowVisible(hwnd); }

        public static bool HideWindow(IntPtr hwnd)
        {
            if (hwnd == IntPtr.Zero || !IsWindow(hwnd)) return false;
            SetWindowPos(hwnd, HwndBottom, 0, 0, 0, 0, SwpNoMove | SwpNoSize | SwpNoActivate | SwpHideWindow | SwpAsyncWindowPos);
            return ShowWindow(hwnd, SwHide);
        }

        public static bool RevealWindowNoActivate(IntPtr hwnd)
        {
            if (hwnd == IntPtr.Zero || !IsWindow(hwnd)) return false;
            return SetWindowPos(hwnd, IntPtr.Zero, 0, 0, 0, 0,
                SwpNoMove | SwpNoSize | SwpNoZOrder | SwpNoActivate | SwpShowWindow | SwpAsyncWindowPos);
        }

        public static bool BringToFront(uint ownerPid, IntPtr hintHwnd)
        {
            IntPtr hwnd = IsWindowValid(hintHwnd) ? hintHwnd : FindMainWindow(ownerPid);
            if (hwnd == IntPtr.Zero) return false;
            try { AllowSetForegroundWindow(unchecked((int)ownerPid)); } catch (Exception) { }
            if (IsIconic(hwnd)) ShowWindowAsync(hwnd, SwRestore);
            else if (!IsWindowVisible(hwnd)) ShowWindowAsync(hwnd, SwShow);
            SetForegroundWindow(hwnd);
            return true;
        }

        public static bool TryGetWindowBounds(IntPtr hwnd, out WindowBounds bounds)
        {
            bounds = new WindowBounds();
            if (hwnd == IntPtr.Zero || !IsWindow(hwnd) || IsIconic(hwnd)) return false;
            bool zoomed = IsZoomed(hwnd);
            if (zoomed)
            {
                IntPtr mon = MonitorFromWindow(hwnd, 2);
                var mi = new MONITORINFO { Size = Marshal.SizeOf(typeof(MONITORINFO)) };
                if (mon != IntPtr.Zero && GetMonitorInfo(mon, ref mi))
                {
                    bounds.Left = mi.Work.Left;
                    bounds.Top = mi.Work.Top;
                    bounds.Right = mi.Work.Right;
                    bounds.Bottom = mi.Work.Bottom;
                    bounds.IsMaximized = true;
                    return bounds.Width >= 320 && bounds.Height >= 180;
                }
            }
            RECT r;
            if (DwmGetWindowAttribute(hwnd, DwmwaExtendedFrameBounds, out r, Marshal.SizeOf(typeof(RECT))) != 0
                || (r.Right - r.Left) < 320 || (r.Bottom - r.Top) < 180)
            {
                if (!GetWindowRect(hwnd, out r)) return false;
            }
            bounds.Left = r.Left;
            bounds.Top = r.Top;
            bounds.Right = r.Right;
            bounds.Bottom = r.Bottom;
            bounds.IsMaximized = zoomed;
            return bounds.Width >= 320 && bounds.Height >= 180;
        }

        public static bool AlignWindowsForReveal(IntPtr overlayHwnd, IntPtr targetHwnd, bool userDragged)
        {
            if (overlayHwnd == IntPtr.Zero || !IsWindow(overlayHwnd)) return false;
            if (targetHwnd == IntPtr.Zero || !IsWindow(targetHwnd) || IsIconic(targetHwnd)) return false;

            if (userDragged && !IsZoomed(targetHwnd))
            {
                RECT overlayRect;
                RECT targetWinRect;
                if (GetWindowRect(overlayHwnd, out overlayRect) && GetWindowRect(targetHwnd, out targetWinRect))
                {
                    int insetLeft = 0, insetTop = 0;
                    int frameW = targetWinRect.Right - targetWinRect.Left;
                    int frameH = targetWinRect.Bottom - targetWinRect.Top;
                    RECT targetExt;
                    if (DwmGetWindowAttribute(targetHwnd, DwmwaExtendedFrameBounds, out targetExt, Marshal.SizeOf(typeof(RECT))) == 0
                        && (targetExt.Right - targetExt.Left) >= 320 && (targetExt.Bottom - targetExt.Top) >= 180
                        && Math.Abs(targetExt.Left - targetWinRect.Left) <= 24 && Math.Abs(targetExt.Top - targetWinRect.Top) <= 24)
                    {
                        insetLeft = targetExt.Left - targetWinRect.Left;
                        insetTop = targetExt.Top - targetWinRect.Top;
                        frameW = targetExt.Right - targetExt.Left;
                        frameH = targetExt.Bottom - targetExt.Top;
                    }
                    int newTargetLeft = overlayRect.Left - insetLeft;
                    int newTargetTop = overlayRect.Top - insetTop;
                    SetWindowPos(targetHwnd, IntPtr.Zero, newTargetLeft, newTargetTop, 0, 0,
                        SwpNoSize | SwpNoZOrder | SwpNoActivate);
                    if (frameW >= 320 && frameH >= 180
                        && ((overlayRect.Right - overlayRect.Left) != frameW || (overlayRect.Bottom - overlayRect.Top) != frameH))
                    {
                        SetWindowPos(overlayHwnd, HwndTopMost, overlayRect.Left, overlayRect.Top, frameW, frameH,
                            SwpNoActivate | SwpAsyncWindowPos);
                    }
                    return true;
                }
            }

            WindowBounds target;
            if (!TryGetWindowBounds(targetHwnd, out target)) return false;
            RECT cur;
            if (GetWindowRect(overlayHwnd, out cur)
                && cur.Left == target.Left && cur.Top == target.Top && cur.Right == target.Right && cur.Bottom == target.Bottom)
                return true;
            return SetWindowPos(overlayHwnd, HwndTopMost, target.Left, target.Top, target.Width, target.Height,
                SwpNoActivate | SwpAsyncWindowPos);
        }

        // ---------- DWM (transparent opening window) ----------
        [StructLayout(LayoutKind.Sequential)] public struct MARGINS { public int Left, Right, Top, Bottom; }
        [DllImport("dwmapi.dll")] public static extern int DwmSetWindowAttribute(IntPtr hwnd, int attribute, ref uint value, int size);
        [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr hwnd, int attribute, out RECT rect, int size);
        [DllImport("dwmapi.dll")] public static extern int DwmExtendFrameIntoClientArea(IntPtr hwnd, ref MARGINS margins);
    }
}
