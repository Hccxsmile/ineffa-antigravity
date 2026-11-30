# 素材

主题用到的素材都在这个文件夹里。仓库和发布包附带下表的全部文件，与作者本机使用的完全一致。删掉哪一项，主题就跳过哪一项，其余功能照常工作。

| 文件名 | 用在哪里 | 缺少时 |
| --- | --- | --- |
| `ineffa-signature.apng` / `ineffa-signature.png` | 开幕里逐笔写出的签名（原创，随仓库提供） | 换成系统手写字体 |
| `ineffa-daily.jpg` | 「芳辰」模式的首页与对话背景（2026 官方生日贺图，2500×2500） | 只保留深色底与光晕 |
| `ineffa-splash.png` | 「歼灭」模式的背景与变身过场（官方立绘「机械梦」，2048×1024 透明 PNG） | 过场改用薇尔琪塔，背景只留网点 |
| `ineffa-awakening.mp4` | 开幕里的睁眼特写（官方 PV《机芯之礼》31.74–33.99 秒，静音） | 换成矢量瞳纹睁眼动画 |
| `ineffa-icon.png` | 输入框上方的状态徽章头像（官方头像，256×256） | 换成瞳纹图标 |
| `ineffa-thinking.png` | 「思考中」和「请求失败」时的圈圈眼贴纸（派蒙的画作第 43 弹） | 不显示贴纸 |
| `ineffa-search.png` | 「检索中」时的准星贴纸（派蒙的画作第 43 弹） | 不显示贴纸 |

## 重新获取（可选）

如果你删掉了官方素材又想找回，可以运行项目根目录的 `fetch-assets.ps1`（源码里在 `tools\` 下），它会从米哈游官方 CDN 下载立绘、头像和两张贴纸，并逐一核对 SHA-256：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\fetch-assets.ps1
```

另外两项需要手动准备：

- **生日贺图**：来自《原神》官网 2026 年伊涅芙生日贺图新闻。保存为 `ineffa-daily.jpg`。
- **睁眼片段**：从官方 PV《机芯之礼》截取 31.74 秒到 33.99 秒，去掉音轨。装有 FFmpeg 时可以这样做：

  ```powershell
  ffmpeg -ss 31.74 -to 33.99 -i 机芯之礼.mp4 -an -c:v libx264 -crf 18 -pix_fmt yuv420p -movflags +faststart ineffa-awakening.mp4
  ```

  片段底部有台词字幕，开幕会自动裁掉画面下方 16%。

## 版权

伊涅芙、薇尔琪塔及相关美术 © COGNOSPHERE / HoYoverse。这些文件随本项目附带，仅用于非商业的同人展示；如权利方有异议，请联系维护者，会立即移除。
