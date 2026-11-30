<p align="center"><img src="docs/icon-256.png" width="96" alt="瞳纹标识"></p>

<h1 align="center">伊涅芙 · Antigravity</h1>

<p align="center">给 Google Antigravity 桌面端换上伊涅芙的同人主题。<br>冷启动时一道光缝睁开成她的眼睛，工作台换成深蓝与冰蓝，思考、检索和出错都有她的表情回应。</p>

<p align="center">Windows 10 / 11 x64 · 不修改 Antigravity 安装文件 · 运行时不需要 Node.js 或 PowerShell</p>

English: [README.en.md](README.en.md)

![芳辰模式首页](docs/home-serene.png)

## 看看效果

![开幕动画](docs/opening.gif)

![歼灭模式转场](docs/overdrive.gif)

![芳辰模式转场](docs/serene.gif)

| 开幕：加载光线 | 开幕：睁眼与签名 |
| --- | --- |
| ![加载光线](docs/opening-boot.png) | ![睁眼](docs/opening-eyes.png) |

| 对话页（芳辰） | 歼灭模式 |
| --- | --- |
| ![对话](docs/chat-serene.png) | ![歼灭模式首页](docs/home-overdrive.png) |

| 歼灭转场：全息扫描 | 歼灭转场：名片定格 |
| --- | --- |
| ![全息扫描](docs/overdrive-scan.png) | ![名片定格](docs/overdrive-cut.png) |

| 芳辰转场：蝴蝶绽放 | 没有官方素材时的矢量瞳纹开幕 |
| --- | --- |
| ![芳辰转场](docs/serene-cut.png) | ![矢量瞳纹](docs/opening-iris.png) |

## 功能

- **开幕**：一点冰蓝光点在左侧亮起、呼吸，随后像加载进度一样向右拉成一道光缝，再上下张开成宽银幕，伊涅芙在里面睁开眼睛，下方逐笔写出连笔签名。Antigravity 准备好后，镜头推近并淡入工作台。按 Esc、双击或点「跳过」可以随时结束。
- **两种形态**：标题栏右侧可以切换「◈ 芳辰」和「⊗ 歼灭」。芳辰是生日贺图和冰蓝配色，歼灭模式用「机械梦」立绘和电紫配色。选择会被记住。
- **变身转场**：切到歼灭模式时，参照角色演示的节奏：浅蓝全息扫描、彩色撕裂、名片定格解码、黑场落下「歼灭模式」、「启动」蓄能，最后整幅画面像素碎裂，露出歼灭工作台。切回芳辰时，一只发光的蝴蝶飞来，从它停下的位置绽开贺图。
- **光学视界 HUD**：主面板四角是取景角标和刻度尺，首页左下实时显示形态、工作区和她正在做什么。立绘上叠着蓝图网格、扫描线和面部光学锁定环，薇尔琪塔外围有双层反向旋转的准星环。发送消息时，顶部遥测光线会扫过一次；思考或检索时，光线持续流动。
- **只在主面板里出现的她**：标题栏和侧栏保持纯净的深色，伊涅芙只出现在主内容面板里，面板左侧是从画面里提取的柔和底色和飘动的光点。到了对话页，她会退到右侧并调暗，长文和代码都保持清楚。
- **输入舱与气泡**：输入框外缘是冰蓝到香槟金的光谱描边，聚焦时两道光轨在顶部合拢，打字和发送都有光效回应。用户气泡带三色竖带和金色四芒星，到了歼灭模式会换成斜切角、霓虹描边和 ⊗ 角饰。
- **状态回应**：Antigravity 显示「思考中」时，标签旁会出现圈圈眼贴纸；检索时换成准星贴纸。请求失败时，输入框上方会出现一张提示条。输入框右上角的小徽章会同步显示「待命 / 演算中 / 检索中 / 已中断」，点一下她会说句话。
- **薇尔琪塔**：首页中央的小电视会跟着鼠标看，点它会换表情、说台词，也会跟着思考和检索状态变脸。
- **月光代码配色**：冰蓝函数、电紫关键字、暖金字符串，深色代码块带取景角标。
- **随时重播**：标题栏的 ↻ 可以在窗口里重播开幕。
- **主题设置**：标题栏的齿轮里可以开关开幕动画和形态切换动画，在「完整 / 简洁」两档 HUD 之间切换，开关景深视差，调整对话页立绘浓度。
- **薇尔琪塔**：闲着会左右张望，回答完成时开心地跳一下，太久没动静会打瞌睡。
- **安全退路**：主题没能挂上、找不到素材或 WebView2 时，Antigravity 依旧正常启动。`--plain` 可以直接打开原版。

## 安装

1. 安装 [Antigravity](https://antigravity.google/)，保持默认安装位置（`%LOCALAPPDATA%\Programs\antigravity`）。
2. 从 Releases 下载 `IneffaAntigravity-x.y.z.zip`，解压到任意位置，比如 `D:\Apps\IneffaAntigravity`。
3. 发布包已经附带作者本机使用的全部素材（`assets\`），解压后的内容与作者正在用的完全一致，不需要额外下载。素材清单见 [assets/README.md](assets/README.md)。
4. 先完全退出 Antigravity（包括托盘），然后双击 `IneffaAntigravity.exe`。

想要固定的入口，可以选择其中一种方式：

```powershell
.\IneffaAntigravity.exe --install     # 新建「伊涅芙 · Antigravity」桌面和开始菜单快捷方式
.\IneffaAntigravity.exe --take-over   # 让现有的 Antigravity 桌面/任务栏图标改走主题（会先备份）
.\IneffaAntigravity.exe --restore     # 还原快捷方式
```

快捷方式带着 Antigravity 的 AppUserModelID，所以固定到任务栏后，运行中的窗口会和图标合并在一起。

## 使用说明

| 场景 | 行为 |
| --- | --- |
| Antigravity 没在运行 | 播放开幕，同时启动带主题的 Antigravity |
| 带主题的 Antigravity 已在运行 | 直接切回已打开的窗口 |
| 原版 Antigravity 正在运行 | 询问是否重启并换上主题；选「否」就只切回窗口 |
| Antigravity 自动更新后重启 | 启动器会接管更新后的重启，换回主题版 |
| 不想看开幕 | 标题栏齿轮 → 关闭「开幕动画」，下次启动生效 |

系统开启「减少动画」时，开幕和过场会直接显示静态画面。

## 自定义

主题全部由 `web\` 下的普通文件组成，启动时从磁盘读取，不需要重新编译。注入哪些文件、按什么顺序，由 `web\manifest.json` 决定：

- `web\theme.css`：工作台配色和样式。主题运行时修改并保存，几秒内就会应用到打开的窗口。
- `web\scene.css` / `web\scene.js`：开幕。
- `web\overdrive.css` / `web\overdrive.js`：歼灭模式转场。
- `web\serene.css` / `web\serene.js`：芳辰转场。
- `web\runtime.js`：首页、徽章、贴纸、标题栏控件等页面逻辑。

调色可以从 `theme.css` 开头的 `--ia-*` 变量入手。

## 从源码构建

只需要 Windows 自带的 .NET Framework 4.8：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\build.ps1            # 生成 dist\IneffaAntigravity.exe
powershell -NoProfile -ExecutionPolicy Bypass -File .\build.ps1 -Package   # 另外打包 dist\IneffaAntigravity-x.y.z.zip
powershell -NoProfile -ExecutionPolicy Bypass -File .\tests\smoke.ps1      # 隐藏窗口跑一遍完整启动
```

首次构建会从 NuGet 下载固定版本的 WebView2 SDK，并核对 SHA-256。`dist\IneffaAntigravity.exe` 会自动找到上一级目录的 `web\` 和 `assets\`，所以可以直接在仓库里运行。

`tools\make-icon.mjs` 用来重新生成图标，需要 Node.js 和 `playwright-core`，日常构建用不到。

## 工作原理

```
IneffaAntigravity.exe
 ├─ 开幕窗口：透明无边框 WebView2，加载 web/opening.html，盖在 Antigravity 窗口将要出现的位置
 ├─ 启动 Antigravity.exe --remote-debugging-address=127.0.0.1 --remote-debugging-port=0
 ├─ 读取 DevToolsActivePort，并用系统 TCP 表确认这个回环端口确实由刚启动的进程监听
 ├─ 通过 DevTools 协议向工作台页面注入 web/ 下的样式与脚本（新开的窗口、刷新后的页面会自动补上）
 └─ 输入框挂上主题后通知开幕收尾；Antigravity 退出后，启动器随之退出
```

主题只改变页面的样式和少量装饰元素，不读取、不上传你的对话内容，也不改动 `resources\app.asar` 或任何安装文件。日志在 `%LOCALAPPDATA%\IneffaAntigravity\logs`，只记录启动事件。

**关于调试端口**：主题运行期间，Antigravity 会在 `127.0.0.1` 的一个随机端口上开放 DevTools 调试接口。外部网页无法访问它，但本机上以你的身份运行的其他程序理论上可以连接。如果你在意这一点，请用 `--plain` 打开原版。

## 常见问题

**Antigravity 更新后主题失效了？** 先完全退出再从主题入口打开。如果新版改动了界面结构，主题可能需要跟着更新，欢迎提 Issue。

**开幕窗口出现在了别的位置？** 开幕会读取 Antigravity 上次保存的窗口位置。多显示器且缩放比例不同时，位置可能有偏差，不影响使用。

**可以只要配色、不要开幕吗？** 可以，在标题栏齿轮里关掉「开幕动画」，HUD 也可以调成「简洁」。

## 声明

这是非官方的同人作品，与 Google、Antigravity 团队及 HoYoverse 均无关联。伊涅芙、薇尔琪塔及相关美术版权归 COGNOSPHERE / HoYoverse 所有。为了让大家拿到和作者本机完全一致的效果，仓库与发布包附带了主题用到的官方美术素材，仅用于非商业的同人展示；如权利方有异议，请联系维护者，会立即移除。详见 [NOTICE.md](NOTICE.md)。

代码以 [MIT 许可证](LICENSE) 发布。
