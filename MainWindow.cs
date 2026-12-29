using System;
using System.Drawing;
using System.IO;
using System.Windows.Forms;
using System.Web.Script.Serialization;
using System.Collections.Generic;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

internal sealed class MainWindow:Form {
    const string Origin="https://yhxt.swjtu.edu.cn";
    const string Route="/study/teach/evaluation/stu-evaluation-";
    const string ListUrl=Origin+Route+"course";
    const string PaperUrl=Origin+Route+"paper";
    readonly WebView2 web=new WebView2();
    readonly Timer timer=new Timer{Interval=750};
    readonly Label status=new Label(), address=new Label(), badge=new Label();
    readonly Button pause=new Button(), course=new Button();
    readonly Panel topbar=new Panel();
    readonly JavaScriptSerializer js=new JavaScriptSerializer();
    string engine=Program.TextOf("engine");
    Dictionary<string,object> state;
    bool started,active,busy,opening=true,arrived,leaving;
    int serial,attempts,redirects;
    DateTime navigated;
    class Settings {public bool auto{get;set;} public string[] comments{get;set;}}
    class Step {public Dictionary<string,object> state{get;set;} public string mode{get;set;} public string msg{get;set;}}
    CoreWebView2 Core {get{return web.CoreWebView2;}}
    static Color Ink=Color.FromArgb(17,56,74),Green=Color.FromArgb(8,116,95);
    static void Caption(Label l, Color color, float size, bool bold){
        l.ForeColor=color;l.Font=new Font("Microsoft YaHei UI",size,bold?FontStyle.Bold:FontStyle.Regular);
        l.TextAlign=ContentAlignment.MiddleLeft;l.AutoEllipsis=true;
    }
    static void ActionButton(Button b,string label,Color color) {
        b.FlatStyle=FlatStyle.Flat;b.FlatAppearance.BorderSize=0;b.BackColor=color;
        b.ForeColor=Color.White;b.Font=new Font("Microsoft YaHei UI",10,FontStyle.Bold);b.Text=label;
        b.Cursor=Cursors.Hand;
    }
    public MainWindow(){
#if OFFLINE_TEST
        Log("constructor");
#endif
        Text="交大课程评价助手  ·  扬华学堂适配版  1.0  |  非官方";
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor=Color.FromArgb(242,246,247);
        StartPosition=FormStartPosition.CenterScreen;
        AutoScaleMode=AutoScaleMode.Dpi;AutoScaleDimensions=new SizeF(96,96);
        MinimumSize=new Size(780,560);
        var area=Screen.FromPoint(Cursor.Position).WorkingArea;
        Size=new Size(Math.Min(1320,area.Width-20),Math.Min(850,area.Height-25));
        web.Dock=DockStyle.Fill;web.DefaultBackgroundColor=BackColor;Controls.Add(web);
        topbar.BackColor=Ink;topbar.Dock=DockStyle.Top;topbar.Height=76;Controls.Add(topbar);
        Caption(badge,Color.FromArgb(152,232,206),10,true);
        Caption(status,Color.White,11,true);Caption(address,Color.FromArgb(191,215,225),9,false);
        ActionButton(pause,"暂停",Green);ActionButton(course,"课程列表",Color.FromArgb(50,86,105));
        topbar.Controls.AddRange(new Control[]{badge,status,address,pause,course});
        topbar.Resize+=delegate{LayoutTop();};LayoutTop();
        pause.Visible=course.Visible=false;
        badge.Text="课程评价助手";status.Text="正在准备独立浏览窗口…";address.Text="本地启动页";
        pause.Click+=delegate{
            if(active)StopRun("已暂停。请检查页面，点击「继续」可接着处理。");
            else if(started){
                if(Has("submit")&&CurrentPath()==PaperUrl){status.Text="提交结果待确认，请先核对网站并返回课程列表。";return;}
                state["ready"]=0;state["last"]=DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
                if(!Has("submit"))state["pending"]=null;
                if(CurrentPath()==ListUrl&&!Has("submit")&&!Has("review"))state["job"]=null;
                ResumeRun();
            }
        };
        course.Click+=delegate{
            if(!started||Core==null||busy)return;
            if(CurrentPath()==PaperUrl) {
                StopRun("已暂停");
                if(MessageBox.Show("返回列表可能丢失未提交的答案。确定返回吗？","返回课程列表",MessageBoxButtons.YesNo,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2)!=DialogResult.Yes)return;
                if(!Has("submit")){state["job"]=null;state["review"]=false;state["pending"]=null;}
            }
            state["stamp"]="";state["last"]=0;redirects=0;
            Core.Navigate(ListUrl);ResumeRun();
        };
        timer.Tick+=async delegate {await TickPage();};
        Shown+=async delegate {
            try{await Init();}catch(Exception ex){Program.Error(ex);Close();}
        };
        FormClosing+=delegate {leaving=true;timer.Stop();serial++;};
        FormClosed+=delegate{timer.Dispose();web.Dispose();};
    }
    [System.Diagnostics.Conditional("OFFLINE_TEST")]
    public static void Log(string text) {
#if OFFLINE_TEST
        File.AppendAllText(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"trace.log"),DateTime.Now.ToString("T")+" "+text+Environment.NewLine);
#endif
    }
    void LayoutTop(){
        int w=topbar.ClientSize.Width,h=topbar.ClientSize.Height;
        if(h<30)return;
        int pad=h/4,button=h*4/3,brand=h*2;
        badge.SetBounds(pad,0,brand,h);
        int x=brand+pad/2,space=Math.Max(140,w-x-2*button-3*pad);
        status.SetBounds(x,h/8,space,h*2/5);address.SetBounds(x,h/2,space,h*3/8);
        course.SetBounds(w-2*button-pad*2,h/4,button,h/2);pause.SetBounds(w-button-pad,h/4,button,h/2);
    }
    bool Has(string key){return state!=null&&state.ContainsKey(key)&&object.Equals(state[key],true);}
    string CurrentPath() {
        Uri uri;if(Core==null||!Uri.TryCreate(Core.Source,UriKind.Absolute,out uri))return "";
        return uri.GetLeftPart(UriPartial.Path).TrimEnd('/');
    }
    void ResumeRun(){
        active=true;serial++;pause.Text="暂停";pause.BackColor=Green;pause.Enabled=true;
        status.Text="正在核对当前页面…";
    }
    void StopRun(string why) {
        serial++;active=false;pause.Text="继续";pause.BackColor=Color.FromArgb(161,96,32);Log(why);status.Text=why;
    }
    async System.Threading.Tasks.Task Init(){
        var data=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"SWJTUCourseHelper","PrivateBrowser");
        Log("create env");
#if OFFLINE_TEST
        data=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"TestProfile");
#endif
        var env=await CoreWebView2Environment.CreateAsync(null,data,null);
        Log("got env");var options=env.CreateCoreWebView2ControllerOptions();
        options.IsInPrivateModeEnabled=true;options.ProfileName="TemporarySession";
        await web.EnsureCoreWebView2Async(env,options);
        Log("got view");if(!Core.Profile.IsInPrivateModeEnabled)throw new InvalidOperationException("Private profile unavailable");
        
        Core.ProcessFailed+=delegate(object sender,CoreWebView2ProcessFailedEventArgs e){
           Log("webview "+e.ProcessFailedKind+" "+e.Reason+" "+e.ExitCode);
           if(e.ProcessFailedKind==CoreWebView2ProcessFailedKind.BrowserProcessExited||e.ProcessFailedKind==CoreWebView2ProcessFailedKind.RenderProcessExited){
                StopRun("内置浏览器意外退出。请关闭后重新打开助手，检查 WebView2 是否已更新。");
           }
        };
        Core.Profile.IsPasswordAutosaveEnabled=false; Core.Profile.IsGeneralAutofillEnabled=false;
        Core.Settings.AreHostObjectsAllowed=false;
        Core.Settings.IsStatusBarEnabled=true;
        Core.NewWindowRequested+=delegate(object sender,CoreWebView2NewWindowRequestedEventArgs e){
            e.Handled=true;Uri u;
            if(started&&Uri.TryCreate(e.Uri,UriKind.Absolute,out u)&&u.Scheme=="https"&&
                (u.Host.EndsWith(".swjtu.edu.cn",StringComparison.OrdinalIgnoreCase)||u.Host=="swjtu.edu.cn"||u.Host=="open.weixin.qq.com"))
                BeginInvoke((Action)(()=>Core.Navigate(u.AbsoluteUri)));
        };
        Core.SourceChanged+=delegate{
            navigated=DateTime.Now;
            Uri site;
            if(Uri.TryCreate(Core.Source,UriKind.Absolute,out site)&&site.Scheme=="https"){
                address.Text=site.GetLeftPart(UriPartial.Authority)+"    /    "+(Has("auto")?"最高分 · 自动提交":"最高分 · 手动提交");
                if(started&&arrived&&(site.GetLeftPart(UriPartial.Authority)!=Origin||site.AbsolutePath.IndexOf("login",StringComparison.OrdinalIgnoreCase)>=0)&&active)StopRun("登录状态有变化。重新登录后请确认账号，再点继续。");
            }else if(!started)address.Text="本地设置    /    登录时请核对上方域名";
        };
        Core.NavigationStarting+=delegate(object sender,CoreWebView2NavigationStartingEventArgs e) {
            Log("start navigation");if(e.Uri.StartsWith("http:",StringComparison.OrdinalIgnoreCase)){
                e.Cancel=true;StopRun("已阻止不安全的 HTTP 跳转，请检查学校登录地址。");
            }
        };
        Core.NavigationCompleted+=delegate(object sender,CoreWebView2NavigationCompletedEventArgs e){
            Log("navigated "+e.IsSuccess+" "+e.WebErrorStatus);navigated=DateTime.Now;
            if(!started&&!e.IsSuccess){status.Text="本地设置页未能加载，请更新 WebView2 后重新打开。";}
            if(started&&!e.IsSuccess&&e.WebErrorStatus!=CoreWebView2WebErrorStatus.OperationCanceled)
                StopRun("网页未加载成功，请检查校园网连接后点「课程列表」。");
        };
        Core.WebMessageReceived+=delegate(object sender,CoreWebView2WebMessageReceivedEventArgs e) {
            Log("home message "+e.Source);if(!opening||started||e.Source!="about:blank"||Core.Source!="about:blank")return;
            Settings cfg;
            try{cfg=js.Deserialize<Settings>(e.TryGetWebMessageAsString());}catch{return;}
            if(cfg==null||cfg.comments==null||cfg.comments.Length!=2||Array.Exists(cfg.comments,c=>string.IsNullOrWhiteSpace(c)||c.Length>100))return;
            opening=false;started=true;
            state=new Dictionary<string,object>{{"auto",cfg.auto},{"comments",cfg.comments}};
            Core.Settings.IsWebMessageEnabled=false;
            pause.Visible=course.Visible=true;
            ResumeRun();
            status.Text="请在学校网页登录，完成后自动读取课程。";
            badge.Text=cfg.auto?"批量最高分":"逐门核对";
#if OFFLINE_TEST
            engine=engine.Replace("location.origin!==root","location.origin!=='null'").Replace("location.pathname.replace","location.hash.slice(1).replace");
            Core.NavigateToString(Program.TextOf("fixture"));
#else
            Core.Navigate(ListUrl);
#endif
            timer.Start();
        };
        status.Text="设置本次评分和通用评语";
        Core.NavigateToString(Program.TextOf("home"));
#if OFFLINE_TEST
        Text="离线流程自检 · 仅模拟数据 · 完成后自动退出";timer.Interval=240;
        await System.Threading.Tasks.Task.Delay(2500);
        Log(await Core.ExecuteScriptAsync("document.title"));await Core.ExecuteScriptAsync("document.getElementById('allow').click(); document.getElementById('go').click()");
#endif
    }
    async System.Threading.Tasks.Task TickPage(){
        if(leaving||!active||busy||Core==null)return;
        busy=true;int run=serial;
        try {
            string route=CurrentPath();
#if OFFLINE_TEST
            route=ListUrl;
#endif
            if(route!=ListUrl&&route!=PaperUrl) {
                if(route==Origin||route==Origin+"/study"||route==Origin+"/study/teach"||route==Origin+"/study/teach/evaluation/stu-evaluation-list"||route==Origin+"/study/home"||route==Origin+"/study/index"||route==Origin+"/study/teach/index"||route==Origin+"/study/portal"){
                    if((DateTime.Now-navigated).TotalSeconds>3&&redirects<2&&!arrived){redirects++;navigated=DateTime.Now;Core.Navigate(ListUrl);}
                }
                status.Text="请在学校网页登录。登录后若未自动跳转，请点「课程列表」。";return;
            }
            string raw=await Core.ExecuteScriptAsync(engine+"("+js.Serialize(state)+")");
            if(leaving)return;
            if(raw==null||raw=="null"){Log("result null");if(++attempts>10)StopRun("网页未能正常读取，请核对当前页面。");return;}
            Step reply=js.Deserialize<Step>(raw);
            if(reply==null||reply.state==null)return;
            state=reply.state;attempts=0;
            if(state.ContainsKey("term"))arrived=true;
            if(run!=serial||!active)return;
            status.Text=reply.msg;
            if(state.ContainsKey("count"))badge.Text=(Has("auto")?"批量":"核对")+"  ·  已处理 "+state["count"];
#if OFFLINE_TEST
            File.AppendAllText(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"test.log"),reply.mode+" "+reply.msg+Environment.NewLine);
            if(reply.mode=="finish"||reply.mode=="pause"){Log("result "+reply.mode);Close();return;}
#endif
            switch(reply.mode) {
                case "pause": StopRun(reply.msg);break;
                case "finish": StopRun(reply.msg);badge.Text="本次已结束";pause.Text="重新检查";break;
                case "back": Core.Navigate(ListUrl);break;
            }
        } catch(Exception ex) {Log(ex.ToString());
            if(!leaving&&++attempts>4)StopRun("页面没有正常响应，请检查网页或重新打开课程列表。");
        } finally {busy=false;}
    }
}
