using System;
using System.IO;
using System.Reflection;
using System.Windows.Forms;
using System.Runtime.CompilerServices;
using System.Threading;
using System.Text;
using System.Linq;
using Microsoft.Web.WebView2.Core;
[assembly: AssemblyTitle("交大课程评价助手")]
[assembly: AssemblyProduct("课程评价助手 · 扬华学堂适配版（非官方）")]
[assembly: AssemblyDescription("西南交通大学课程评价助手，个人工具")]
[assembly: AssemblyVersion("1.0.0.0")]
internal static class Program {
    public static byte[] Resource(string name) {
        using (var s = Assembly.GetExecutingAssembly().GetManifestResourceStream(name))
        using (var copy = new MemoryStream()) { s.CopyTo(copy); return copy.ToArray(); }
    }
    public static string TextOf(string name) {return Encoding.UTF8.GetString(Resource(name)).TrimStart('\uFEFF');}
    private static Assembly Resolve(object sender, ResolveEventArgs arg) {
        var name=new AssemblyName(arg.Name).Name;
        if (name=="Microsoft.Web.WebView2.Core" || name=="Microsoft.Web.WebView2.WinForms")
            return Assembly.Load(Resource(name + ".dll"));
        return null;
    }
    [STAThread]
    static void Main() {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        AppDomain.CurrentDomain.AssemblyResolve += Resolve;
        bool first;
        using(var single=new Mutex(true,@"Local\CourseHelperSWJTU_41D23C07",out first)) {
            if(!first){MessageBox.Show("助手已在运行，请切换到原窗口。","交大课程评价助手");return;}
            string folder=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"SWJTUCourseHelper","WebView2-1.0.2535.41-x64");
            try{
                Directory.CreateDirectory(folder);
                var loader=Path.Combine(folder,"WebView2Loader.dll");
                var bytes=Resource("WebView2Loader.dll");
                if(!File.Exists(loader))using(var dst=new FileStream(loader,FileMode.CreateNew,FileAccess.Write,FileShare.None))dst.Write(bytes,0,bytes.Length);
                using(var handle=new FileStream(loader,FileMode.Open,FileAccess.Read,FileShare.Read)){
                    if(handle.Length!=bytes.Length||!File.ReadAllBytes(loader).SequenceEqual(bytes)){
                        MessageBox.Show("浏览器组件校验未通过。请关闭程序，检查本地 WebView2 组件。","组件异常");return;
                    }
                    Start(folder);
                }
            }catch(Exception ex) {Error(ex);}
        }
    }
    [MethodImpl(MethodImplOptions.NoInlining)]
    static void Start(string folder) {
        CoreWebView2Environment.SetLoaderDllFolderPath(folder);
        Application.Run(new MainWindow());
    }
    public static void Error(Exception ex) {
        var message="无法启动内置浏览器，请检查 Microsoft Edge WebView2 运行时是否已安装并更新。\n错误代码 0x"+ex.HResult.ToString("X")+"\n\n是否打开微软官方下载页？";
#if OFFLINE_TEST
        File.WriteAllText(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"test-error.txt"),ex.ToString());
#else
        if(MessageBox.Show(message,"交大课程评价助手",MessageBoxButtons.YesNo,MessageBoxIcon.Information)==DialogResult.Yes)
          System.Diagnostics.Process.Start("https://developer.microsoft.com/microsoft-edge/webview2/");
#endif
    }
}
