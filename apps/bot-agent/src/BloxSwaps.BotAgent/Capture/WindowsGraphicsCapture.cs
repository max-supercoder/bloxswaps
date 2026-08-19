using System.Runtime.InteropServices;
using BloxSwaps.BotAgent.Core.Vision;
using Vortice.Direct3D;
using Vortice.Direct3D11;
using Vortice.DXGI;
using Windows.Graphics.Capture;
using Windows.Graphics.DirectX;
using Windows.Graphics.DirectX.Direct3D11;
using WinRT;

namespace BloxSwaps.BotAgent.Capture;

internal sealed class WindowsGraphicsCapture : IDisposable
{
    private WindowsGraphicsCapture(
        ID3D11Device device,
        ID3D11DeviceContext context,
        IDirect3DDevice winrtDevice,
        GraphicsCaptureItem item,
        Direct3D11CaptureFramePool pool,
        GraphicsCaptureSession session)
    {
        _device = device;
        _context = context;
        _winrtDevice = winrtDevice;
        _item = item;
        _pool = pool;
        _session = session;
    }

    private readonly ID3D11Device _device;
    private readonly ID3D11DeviceContext _context;
    private readonly IDirect3DDevice _winrtDevice;
    private readonly GraphicsCaptureItem _item;
    private readonly Direct3D11CaptureFramePool _pool;
    private readonly GraphicsCaptureSession _session;

    public static WindowsGraphicsCapture? TryCreate(IntPtr hwnd)
    {
        // #region agent log
        var probe = WgcHwndProbe.Describe(hwnd);
        DebugAgentLog.Write("B", "WindowsGraphicsCapture.TryCreate", "hwnd probe before WGC", probe);
        DebugAgentLog.Write(
            "C",
            "WindowsGraphicsCapture.TryCreate",
            "C# IGraphicsCaptureItemInterop method order (IUnknown + these two)",
            new Dictionary<string, object?>
            {
                ["slot0"] = "CreateForWindow",
                ["slot1"] = "CreateForMonitor",
                ["msdnWindowFirst"] = true,
            });
        DebugAgentLog.Write(
            "A",
            "WindowsGraphicsCapture.TryCreate",
            "PrintWindow is not on this path; WGC CreateForWindow is next",
            new Dictionary<string, object?> { ["printWindowFallback"] = false });
        // #endregion
        if (!GraphicsCaptureSession.IsSupported())
        {
            // #region agent log
            DebugAgentLog.Write("D", "WindowsGraphicsCapture.TryCreate", "IsSupported=false", new Dictionary<string, object?> { ["supported"] = false });
            // #endregion
            return null;
        }

        D3D11.D3D11CreateDevice(
            null,
            DriverType.Hardware,
            DeviceCreationFlags.BgraSupport,
            [FeatureLevel.Level_11_1, FeatureLevel.Level_11_0],
            out ID3D11Device? device).CheckError();
        if (device is null)
            return null;
        var context = device.ImmediateContext;
        var winrtDevice = CreateWinrtDevice(device);
        var item = CreateItemForWindow(hwnd);
        var pool = Direct3D11CaptureFramePool.CreateFreeThreaded(
            winrtDevice,
            DirectXPixelFormat.B8G8R8A8UIntNormalized,
            2,
            item.Size);
        var session = pool.CreateCaptureSession(item);
        session.IsCursorCaptureEnabled = false;
        session.StartCapture();
        return new WindowsGraphicsCapture(device, context, winrtDevice, item, pool, session);
    }

    public RgbImage? TryCapture()
    {
        using var frame = _pool.TryGetNextFrame();
        if (frame is null)
            return null;

        using var texture = TextureFromSurface(frame.Surface);
        var desc = texture.Description;
        var stagingDesc = desc;
        stagingDesc.Usage = ResourceUsage.Staging;
        stagingDesc.BindFlags = BindFlags.None;
        stagingDesc.CPUAccessFlags = CpuAccessFlags.Read;
        stagingDesc.MiscFlags = ResourceOptionFlags.None;
        using var staging = _device.CreateTexture2D(stagingDesc);
        _context.CopyResource(staging, texture);
        var mapped = _context.Map(staging, 0, MapMode.Read, Vortice.Direct3D11.MapFlags.None);
        try
        {
            var width = (int)desc.Width;
            var height = (int)desc.Height;
            var bgra = new byte[width * height * 4];
            var srcStride = mapped.RowPitch;
            unsafe
            {
                var src = (byte*)mapped.DataPointer;
                for (var y = 0; y < height; y++)
                    Marshal.Copy((nint)(src + y * srcStride), bgra, y * width * 4, width * 4);
            }

            LogSurfaceCopyOnce(width, height);
            return new RgbImage(width, height, bgra);
        }
        finally
        {
            _context.Unmap(staging, 0);
        }
    }

    public void Dispose()
    {
        _session.Dispose();
        _pool.Dispose();
        _context.Dispose();
        _device.Dispose();
        (_winrtDevice as IDisposable)?.Dispose();
    }

    private static int _surfaceCopyLogged;

    private static int _surfaceQiLogged;

    /// <summary>
    /// CsWinRT <c>IDirect3DSurface.As&lt;IDirect3DDxgiInterfaceAccess&gt;()</c> throws
    /// InvalidCastException because that COM interface is IUnknown, not a WinRT projection.
    /// QI the surface ABI (NativeObject / GetIUnknownForObject), then vtable-slot GetInterface.
    /// </summary>
    private static ID3D11Texture2D TextureFromSurface(IDirect3DSurface surface)
    {
        nint unknown = 0;
        nint access = 0;
        nint texPtr = 0;
        var qiHr = 0;
        var qiSource = "none";
        var releaseUnknown = false;
        try
        {
            var accessIid = IDirect3DDxgiInterfaceAccessIid;
            if (surface is IWinRTObject winrt)
            {
                var abi = winrt.NativeObject?.ThisPtr ?? 0;
                if (abi != 0)
                {
                    qiHr = Marshal.QueryInterface(abi, in accessIid, out access);
                    qiSource = "NativeObject.ThisPtr";
                }
            }

            if (qiHr != 0 || access == 0)
            {
                unknown = Marshal.GetIUnknownForObject(surface);
                releaseUnknown = unknown != 0;
                nint unkAccess = 0;
                var unkHr = unknown == 0 ? unchecked((int)0x80004003) : Marshal.QueryInterface(unknown, in accessIid, out unkAccess);
                if (Interlocked.Exchange(ref _surfaceQiLogged, 1) == 0)
                {
                    DebugAgentLog.Write(
                        "F",
                        "WindowsGraphicsCapture.TextureFromSurface",
                        "surface QI NativeObject vs GetIUnknownForObject",
                        new Dictionary<string, object?>
                        {
                            ["nativeHr"] = qiHr,
                            ["nativeHrHex"] = "0x" + qiHr.ToString("X8"),
                            ["getIUnknownHr"] = unkHr,
                            ["getIUnknownHrHex"] = "0x" + unkHr.ToString("X8"),
                        });
                }

                if (unkHr == 0)
                {
                    if (access != 0)
                        Marshal.Release(access);
                    access = unkAccess;
                    qiHr = unkHr;
                    qiSource = "GetIUnknownForObject";
                }
            }

            if (qiHr != 0)
            {
                DebugAgentLog.Write(
                    "F",
                    "WindowsGraphicsCapture.TextureFromSurface",
                    "surface QI for IDirect3DDxgiInterfaceAccess failed",
                    new Dictionary<string, object?>
                    {
                        ["hr"] = qiHr,
                        ["hrHex"] = "0x" + qiHr.ToString("X8"),
                        ["source"] = qiSource,
                        ["accessIid"] = accessIid.ToString(),
                    });
                Marshal.ThrowExceptionForHR(qiHr);
            }

            texPtr = VtblGetInterface(access, Id3d11Texture2DIid);
            var texture = new ID3D11Texture2D(texPtr);
            texPtr = 0;
            return texture;
        }
        catch (Exception ex)
        {
            DebugAgentLog.Write(
                "F",
                "WindowsGraphicsCapture.TextureFromSurface",
                "surface to ID3D11Texture2D failed",
                new Dictionary<string, object?>
                {
                    ["type"] = ex.GetType().FullName,
                    ["hresult"] = ex.HResult,
                    ["hresultHex"] = "0x" + ex.HResult.ToString("X8"),
                    ["message"] = ex.Message,
                    ["qiHr"] = qiHr,
                    ["qiSource"] = qiSource,
                });
            throw;
        }
        finally
        {
            if (texPtr != 0)
                Marshal.Release(texPtr);
            if (access != 0)
                Marshal.Release(access);
            if (releaseUnknown && unknown != 0)
                Marshal.Release(unknown);
        }
    }

    private static unsafe nint VtblGetInterface(nint access, Guid iid)
    {
        // IDirect3DDxgiInterfaceAccess: IUnknown + GetInterface(REFIID, void**).
        var vtbl = *(nint**)access;
        var getInterface = (delegate* unmanaged[Stdcall]<nint, Guid*, nint*, int>)vtbl[3];
        nint ppv = 0;
        var hr = getInterface(access, &iid, &ppv);
        if (hr != 0)
        {
            DebugAgentLog.Write(
                "F",
                "WindowsGraphicsCapture.VtblGetInterface",
                "GetInterface(ID3D11Texture2D) failed",
                new Dictionary<string, object?>
                {
                    ["hr"] = hr,
                    ["hrHex"] = "0x" + hr.ToString("X8"),
                    ["iid"] = iid.ToString(),
                });
            Marshal.ThrowExceptionForHR(hr);
        }

        if (ppv == 0)
            throw new InvalidOperationException("IDirect3DDxgiInterfaceAccess.GetInterface returned null.");

        return ppv;
    }

    private static void LogSurfaceCopyOnce(int width, int height)
    {
        if (Interlocked.Exchange(ref _surfaceCopyLogged, 1) != 0)
            return;
        DebugAgentLog.Write(
            "F",
            "WindowsGraphicsCapture.TryCapture",
            "copied BGRA frame from ID3D11Texture2D staging",
            new Dictionary<string, object?> { ["width"] = width, ["height"] = height });
    }

    private static GraphicsCaptureItem CreateItemForWindow(IntPtr hwnd)
    {
        var factory = ActivationFactory.Get("Windows.Graphics.Capture.GraphicsCaptureItem");
        var interop = factory.AsInterface<IGraphicsCaptureItemInterop>();
        var guid = GraphicsCaptureItemGuid;
        try
        {
            var ptr = interop.CreateForWindow(hwnd, ref guid);
            // #region agent log
            DebugAgentLog.Write(
                "C",
                "WindowsGraphicsCapture.CreateItemForWindow",
                "CreateForWindow returned",
                new Dictionary<string, object?> { ["hwnd"] = hwnd.ToInt64(), ["ptr"] = ptr.ToInt64() });
            // #endregion
            return MarshalInspectable<GraphicsCaptureItem>.FromAbi(ptr);
        }
        catch (Exception ex)
        {
            // #region agent log
            DebugAgentLog.Write(
                "C",
                "WindowsGraphicsCapture.CreateItemForWindow",
                "CreateForWindow threw",
                new Dictionary<string, object?>
                {
                    ["hwnd"] = hwnd.ToInt64(),
                    ["type"] = ex.GetType().FullName,
                    ["hresult"] = ex.HResult,
                    ["hresultHex"] = "0x" + ex.HResult.ToString("X8"),
                    ["message"] = ex.Message,
                    ["comSlotCalled"] = "C#_CreateForWindow_is_interface_slot_0_MSDN_order",
                });
            DebugAgentLog.Write(
                "E",
                "WindowsGraphicsCapture.CreateItemForWindow",
                "exstyle/cloak already in probe; this catch is the COM result",
                new Dictionary<string, object?> { ["hresultHex"] = "0x" + ex.HResult.ToString("X8") });
            // #endregion
            throw;
        }
    }

    private static IDirect3DDevice CreateWinrtDevice(ID3D11Device device)
    {
        using var dxgi = device.QueryInterface<IDXGIDevice>();
        var hr = CreateDirect3D11DeviceFromDXGIDevice(dxgi.NativePointer, out var ptr);
        if (hr != 0)
            Marshal.ThrowExceptionForHR((int)hr);
        return MarshalInspectable<IDirect3DDevice>.FromAbi(ptr);
    }

    private static readonly Guid GraphicsCaptureItemGuid = new("79C3F95B-31F7-4EC2-A464-632EF5D30760");

    private static readonly Guid Id3d11Texture2DIid = new("6f15aaf2-d208-4e89-9ab4-489535d34f9c");

    private static readonly Guid IDirect3DDxgiInterfaceAccessIid = new("A9B3D012-3DF2-4EE3-B8D1-8695F457D3C1");

    [ComImport]
    [Guid("3628E81B-3CAC-4C60-B7F4-23CE0E0C3356")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IGraphicsCaptureItemInterop
    {
        nint CreateForWindow(nint windowHandle, ref Guid iid);

        nint CreateForMonitor(nint monitorHandle, ref Guid iid);
    }

    [ComImport]
    [Guid("A9B3D012-3DF2-4EE3-B8D1-8695F457D3C1")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IDirect3DDxgiInterfaceAccess
    {
        nint GetInterface(ref Guid iid);
    }

    [DllImport(
        "d3d11.dll",
        EntryPoint = "CreateDirect3D11DeviceFromDXGIDevice",
        SetLastError = true,
        CharSet = CharSet.Unicode,
        ExactSpelling = true,
        CallingConvention = CallingConvention.StdCall)]
    private static extern uint CreateDirect3D11DeviceFromDXGIDevice(nint dxgiDevice, out nint graphicsDevice);
}
