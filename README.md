# 西南交大课程评价助手

适用于西南交通大学[扬华学堂课程评价](https://yhxt.swjtu.edu.cn/study/teach/evaluation/stu-evaluation-course)的非官方 Windows 桌面工具。支持逐门核对和批量填写，无需浏览器扩展。

**[下载 Windows 版（x64）](https://github.com/Dreamstar-t/SWJTU-Course-Evaluation-Helper/releases/latest)**　·　[使用方法](#使用方法)　·　[常见问题](#常见问题)　·　[从源码编译](#从源码编译)

在发布页的 **Assets** 中下载 `.exe` 即可运行。也可下载带说明书的 `.zip`，解压后双击「西南交大课程评价助手.exe」。GitHub 自动提供的 Source code 压缩包用于编译。

> [!IMPORTANT]
> **批量模式会实际提交问卷，提交后可能无法修改。** 它为所有适配课程选择最高分并使用相同的两句评语。请按个人学习体验选择模式，如需区分课程，建议逐门核对后自行提交。

## 使用方法

1. 在 Windows 10 或 11 的 64 位电脑上运行助手。先核对两项评语，可在登录前修改。
2. 选好本次填写方式，勾选确认框，在学校网页自行登录。如未自动跳转，请点顶部的「课程列表」。
3. 保持窗口可见。程序会等网站依次开放题目。需要中断时点「暂停」，确认当前页面后再点「继续」。
4. 完成后回到学校课程列表核对提交结果，关闭助手结束本次会话。

| 填写方式 | 何时提交 |
| --- | --- |
| 逐门核对，手动提交 | 填好一门后等待。可以修改分数和评语，再使用网页上的「提交问卷」。 |
| 全部课程最高分并自动提交 | 每门填写完成后留出约 3 秒供暂停，随后提交。返回课程列表后继续处理下一门。 |

## 常见问题

**哪些课程适用？**  
当前只适配「本科课程学生学习体验调查」的 10 道五分单选题及 2 道文字题。助手按网站当前显示的学期处理已开放且可评价的课程。不同题型、已有不同答案或未识别的弹窗会触发暂停。

**为什么最小化后像是停住了？**  
v1.0.0 有最小化后换课停住的反馈，原因尚未确认。建议保持窗口可见、电脑唤醒。若显示「等待网站开放」，先等页面允许选择。若显示「等待超时」，先核对页面状态再点「继续」。提交结果不明确时，先查学校记录，避免重复提交。

**无法打开怎么办？**  
请检查是否已安装 [.NET Framework 4.8](https://dotnet.microsoft.com/zh-cn/download/dotnet-framework/net48) 与 [Microsoft Edge WebView2 Evergreen Runtime](https://developer.microsoft.com/microsoft-edge/webview2/)。程序未做商业代码签名，请核对来源及发布页上的 SHA-256，不要关闭安全防护。

## 登录与隐私

学校网页在独立的 WebView2 隐私会话内打开。助手不需要复制密码、Cookie 或令牌，不保存账号密码。关闭窗口后，本地会保留 WebView2 运行组件和浏览器配置。反馈问题时，请遮挡姓名、学号和完整问卷链接。

## 从源码编译

使用 Windows PowerShell、.NET Framework 4.8、Microsoft.Web.WebView2 SDK 1.0.2535.41。可从 [Microsoft 发布的 NuGet 包](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.2535.41) 取得 SDK。SDK 的 DLL 与运行时按 Microsoft 各自的许可证使用。源代码包不包含 SDK、运行时、任何真实用户或课程记录。机器上需安装 WebView2 Evergreen Runtime。

在源代码目录运行下面的命令。将路径换为解压的 SDK 根目录，其中包含 lib 和 runtimes。

~~~powershell
.\build.ps1 -Sdk 'D:\SDK\microsoft.web.webview2.1.0.2535.41' -Out "$PWD\CourseHelper.exe"
~~~

生成的 EXE 嵌入两个 Microsoft.Web.WebView2 托管程序集、x64 加载器、设置页和自动填写脚本。构建时会验证三个微软组件的签名。启动时检查本地加载器是否与内嵌版本逐字节一致。应用不要求管理员权限。

## 文件和验证

- Program.cs 负责单实例、组件加载和启动。
- MainWindow.cs 负责独立浏览器会话、学校地址检查、暂停和继续。正式版不会写运行日志。
- home.html 提供可修改的评语和本次提交方式，只有本地启动页能发起任务。
- page.js 每次只执行一步。仅在学校指定的两个 HTTPS 路径上操作，支持进度核对、网站禁用状态、去重和确认弹窗。遇到未知状态停止供人工处理。
- tests/fixture.html 是纯本地的模拟页面，含两个待评课程、一个未开放课程和一个已完成课程，评分选项正反交替排列。
- 如已安装 Node.js、Playwright 和 Edge，可在此目录执行 node tests/check.cjs。浏览器测试使用路由拦截返回模拟页面，所有其他请求被中止。
- 也可执行 .\build.ps1 -Sdk 'D:\SDK\microsoft.web.webview2.1.0.2535.41' -Out "$PWD\CourseSelfTest.exe" -OfflineTest。先关闭正式版，双击自检版。自检版只加载本地模拟问卷，会在同目录写入模拟日志并自动退出。不要用自检版替代正式版分发。
