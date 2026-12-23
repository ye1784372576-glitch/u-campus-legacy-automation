# set-default-audio.ps1 —— 切换 Windows 默认音频设备（播放/录音），基于 IPolicyConfig。
# 用法:
#   .\set-default-audio.ps1 -List
#   .\set-default-audio.ps1 -Name "CABLE Input" -Role Playback
#   .\set-default-audio.ps1 -Name "CABLE Output" -Role Record
param(
  [switch]$List,
  [string]$Name,
  [ValidateSet('Playback', 'Record')]
  [string]$Role = 'Playback'
)

$code = @'
using System;
using System.Runtime.InteropServices;

public static class AudioPolicy {
    [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
    private class MMDeviceEnumeratorComObject { }

    private enum EDataFlow { eRender = 0, eCapture = 1, eAll = 2 }
    private enum ERole { eConsole = 0, eMultimedia = 1, eCommunications = 2 }

    [ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IMMDeviceEnumerator {
        int GetDefaultAudioEndpoint(EDataFlow dataFlow, ERole role, out IMMDevice ppDevice);
        int EnumAudioEndpoints(EDataFlow dataFlow, int stateMask, out IMMDeviceCollection devices);
    }

    [ComImport, Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IMMDeviceCollection {
        int GetCount(out int count);
        int Item(int index, out IMMDevice device);
    }

    [ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IMMDevice {
        int Activate(ref Guid iid, int dwClsCtx, IntPtr pActivationParams, [MarshalAs(UnmanagedType.IUnknown)] out object ppInterface);
        int OpenPropertyStore(int stgmAccess, out IPropertyStore ppProperties);
        int GetId([MarshalAs(UnmanagedType.LPWStr)] out string ppstrId);
        int GetState(out int pdwState);
    }

    [ComImport, Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IPropertyStore {
        int GetCount(out int cProps);
        int GetAt(int iProp, out PROPERTYKEY pkey);
        int GetValue(ref PROPERTYKEY key, out PROPVARIANT pv);
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct PROPERTYKEY { public Guid fmtid; public int pid; }

    [StructLayout(LayoutKind.Explicit)]
    private struct PROPVARIANT {
        [FieldOffset(0)] public short vt;
        [FieldOffset(8)] public IntPtr pointerValue;
    }

    [ComImport, Guid("f8679f50-850a-41cf-b4ab-0d4023bf2d4d"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IPolicyConfig {
        int GetMixFormat(string pszDeviceName, IntPtr ppFormat);
        int GetDeviceFormat(string pszDeviceName, bool bDefault, IntPtr ppFormat);
        int ResetDeviceFormat(string pszDeviceName);
        int SetDeviceFormat(string pszDeviceName, IntPtr pEndpointFormat, IntPtr MixFormat);
        int GetProcessingPeriod(string pszDeviceName, bool bDefault, IntPtr pmftDefaultPeriod, IntPtr pmftMinimumPeriod);
        int SetProcessingPeriod(string pszDeviceName, IntPtr pmftPeriod);
        int GetShareMode(string pszDeviceName, IntPtr pMode);
        int SetShareMode(string pszDeviceName, IntPtr mode);
        int GetPropertyValue(string pszDeviceName, bool bFxStore, IntPtr key, IntPtr pv);
        int SetPropertyValue(string pszDeviceName, bool bFxStore, IntPtr key, IntPtr pv);
        int SetDefaultEndpoint(string pszDeviceName, ERole role);
        int SetEndpointVisibility(string pszDeviceName, bool bVisible);
    }

    public static string[] ListDevices(int dataFlow) {
        var result = new System.Collections.Generic.List<string>();
        var enumerator = (IMMDeviceEnumerator)(new MMDeviceEnumeratorComObject());
        IMMDeviceCollection coll;
        enumerator.EnumAudioEndpoints((EDataFlow)dataFlow, 1, out coll);
        int count; coll.GetCount(out count);
        for (int i = 0; i < count; i++) {
            IMMDevice dev; coll.Item(i, out dev);
            string id; dev.GetId(out id);
            IPropertyStore store; dev.OpenPropertyStore(0, out store);
            PROPERTYKEY key = new PROPERTYKEY();
            key.fmtid = new Guid("a45c254e-df1c-4efd-8020-67d146a850e0");
            key.pid = 14;
            PROPVARIANT pv; store.GetValue(ref key, out pv);
            string name = pv.vt == 31 ? Marshal.PtrToStringUni(pv.pointerValue) : "";
            result.Add(name + "|" + id);
        }
        return result.ToArray();
    }

    public static bool SetDefault(string deviceName, int role) {
        var enumerator = (IMMDeviceEnumerator)(new MMDeviceEnumeratorComObject());
        IMMDeviceCollection coll;
        enumerator.EnumAudioEndpoints((EDataFlow)(role == 0 ? 0 : 1), 1, out coll);
        int count; coll.GetCount(out count);
        string targetId = null;
        for (int i = 0; i < count; i++) {
            IMMDevice dev; coll.Item(i, out dev);
            string id; dev.GetId(out id);
            IPropertyStore store; dev.OpenPropertyStore(0, out store);
            PROPERTYKEY key = new PROPERTYKEY();
            key.fmtid = new Guid("a45c254e-df1c-4efd-8020-67d146a850e0");
            key.pid = 14;
            PROPVARIANT pv; store.GetValue(ref key, out pv);
            string name = pv.vt == 31 ? Marshal.PtrToStringUni(pv.pointerValue) : "";
            if (name != null && name.Equals(deviceName, StringComparison.OrdinalIgnoreCase)) { targetId = id; break; }
        }
        if (targetId == null) return false;
        var policy = (IPolicyConfig)(Activator.CreateInstance(Type.GetTypeFromCLSID(new Guid("870af99c-171d-4f9e-af0d-e63df40c2bc9"))));
        int hr = 0;
        for (int r = 0; r < 3; r++) hr = policy.SetDefaultEndpoint(targetId, (ERole)r);
        return hr == 0;
    }
}
'@

Add-Type -TypeDefinition $code -ErrorAction Stop

if ($List) {
  '--- 播放设备（Playback）:'
  [AudioPolicy]::ListDevices(0) | ForEach-Object { '  ' + ($_ -split '\|')[0] }
  '--- 录音设备（Record）:'
  [AudioPolicy]::ListDevices(1) | ForEach-Object { '  ' + ($_ -split '\|')[0] }
  return
}

if (-not $Name) { throw '要么 -List，要么给 -Name' }
$flow = if ($Role -eq 'Playback') { 0 } else { 1 }
$ok = [AudioPolicy]::SetDefault($Name, $flow)
if ($ok) { "✅ 默认$Role 已切换为：$Name" } else { "❌ 没找到或切换失败：$Name" }
