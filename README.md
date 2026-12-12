# 星际射手 · Astro Shooter 3D

在冰月轨道站上迎战机械军团。单人 3D 第一人称射击游戏，同时支持桌面浏览器、触屏浏览器和安卓离线安装。游戏使用 TypeScript、Three.js、Web Audio 和本地存档，无需游戏服务器或账号。

[在线游玩](https://deepshawn.github.io/ShotStudents/) · [安卓测试版 1.1.0](https://deepshawn.github.io/ShotStudents/3d/astro.apk) · [旧版 2D 游戏](https://deepshawn.github.io/ShotStudents/classic/)

## 1.1.0 版大地图

星环前哨、日落熔港、极光枢纽的甲板边长从 40 米增加到 80 米，面积扩大到原来的 4 倍。中央广场保留开局遭遇战，外围新增北部船坞、东部货场、南部机坪和西部阵列。三张地图的建筑位置、货箱走廊和制高点各有不同。

| 星环前哨 | 日落熔港 | 极光枢纽 |
| --- | --- | --- |
| ![北部船坞](web/public/card-0.webp) | ![东部货场](web/public/card-1.webp) | ![西部阵列](web/public/card-2.webp) |

- **导航** 按 M 或点左上角雷达查看全图。打开全图时对局暂停。普通模式点图设置目的地，可点「清除标记」取消，抵达后自动清除。箭头给出直线方向和距离，沿通道绕开建筑。
- **移动** 沿青色环道找到 8 座双箭头弹射台。走上平台自动弹起，在空中控制方向和落点。跳上低货箱后可以继续向上跳，或利用弹射直接登上高处。
- **补给** 东西两侧有绿色装甲修复，南北两侧有金色火力超载。固定补给在拾取 30 秒后刷新。敌机掉落的临时补给持续 16 秒。
- **据点巡防** 在大厅点「开始战斗」上方的模式条选择。按北、东、南、西依次前进，每处在金色光圈内累计驻守 4 秒。离开会暂停进度，返回可继续。每守住一处得 250 分，并修复至多 25 点装甲。

已有的 3D 存档沿用原键名，保留装备、等级、星币、成就和四种原有模式的最高分。

## 游戏内容

| 模式 | 目标 |
| --- | --- |
| 经典生存 | 清除五波敌机，第五波迎战泰坦 |
| 限时突袭 | 在 90 秒内击破 25 架敌机 |
| 泰坦决战 | 直接挑战泰坦，躲避弹幕和援军 |
| 无尽狂潮 | 持续挑战，每五波遭遇泰坦 |
| 据点巡防 | 依次守住外围四座据点 |

点击大厅中「开始战斗」上方的模式条，可切换星环前哨、日落熔港、极光枢纽和三档难度。绿色补给修复装甲，金色补给短时强化输出。连续击破会提高得分倍率。结束对局后可获得经验与星币，达成新成就会额外获得星币。主动退出不结算。

装备库提供极昼脉冲、赤焰星芒、紫电裂隙和天狼光矛。前两件默认开放，其余可用星币解锁。补给站的永久强化包括装甲、输出和冷却，每项最多五级。

## 操作

| 动作 | 键鼠 | 触屏 |
| --- | --- | --- |
| 移动、跳跃 | WASD、空格 | 左摇杆、上箭头 |
| 旋转视角 | 鼠标或方向键 | 滑动右半屏 |
| 开火 | 左键或 F，按住连续开火 | 按住准星键并滑动，可同时瞄准 |
| 放大 | 右键按住 | — |
| 切换装备、充能 | 滚轮或数字 1 到 4、R | 点击右下角装备名称、环形箭头 |
| 冲刺、护盾、时缓 | Shift、Q、E | 底部三个技能键 |
| 打开或关闭战术地图 | M | 点击雷达或「返回战斗」 |
| 暂停或继续 | Esc 或 P | 右上角暂停键，安卓系统返回键 |

移动端默认启用自动开火。「均衡」画质根据持续帧率自动调节 3D 渲染分辨率。「流畅」与「精细」保持固定档位。设置中可分别调整辅助瞄准、自动开火、镜头震动、灵敏度、画质和声音。浏览器无法锁定鼠标时可拖动转向或使用方向键。

## 直接运行

已构建的入口为根目录的 `index.html`，由静态 HTTP 服务加载。浏览器需要 WebGL 2。直接双击文件可能被浏览器的模块安全规则拦截。

```sh
python3 -m http.server 3000
```

在浏览器中打开 `http://localhost:3000/`。根入口与 `/3d/` 共用同一套资源。`/classic/` 保留重构前的单页版本。3D 版只读写 `astro.3d.profile.1`，不会改动旧版存档。不同浏览器、域名和安卓应用之间不自动同步进度。

## 开发和测试

使用 Node.js 24 与 npm。开发服务器默认端口为 3000。

```sh
npm ci
npm run dev
```

```sh
npm test
npm run build
npm run test:browser
```

- `npm test` 运行独立模拟测试，覆盖地图连通性、跳跃与落地、附近增援、补给刷新、旧存档兼容、计时、技能、奖励和三张地图的五种模式。
- `npm run build` 类型检查后输出纯网页到 `dist/`。纯网页构建不显示 APK 下载按钮。
- `npm run test:browser` 在 `/ShotStudents/` 项目子路径测试桌面操作、保存、地图标记、巡防导航、多点触控和横竖屏。默认使用系统 Chromium 或 Playwright 的 Chromium，可通过 `CHROME_BIN` 指定。缺少浏览器时运行 `npx playwright install chromium`。
- `npm run format` 格式化模块源码与测试，生成文件无需手动修改。

## Android

安卓应用通过系统 WebView 加载打包进 APK 的资源，横屏全屏运行。最低 Android 8.0，目标 Android 15。设备需要较新的 Android System WebView、OpenGL ES 3.0 和可用的 WebGL 2。客户端无需联网权限。

Linux 下使用 JDK 21、Android SDK Platform 35、Build Tools 35.0.0 和 zip。设置 `ANDROID_HOME` 与 `JAVA_HOME` 后运行以下命令。

```sh
npm run android
```

产物位于 `build/android/astro.apk`，并同时复制到 `dist/astro.apk`。脚本会调用官方 aapt2、javac、D8、zipalign 和 apksigner，校验对齐与签名。运行 `npm run test:offline` 可提取签名包，逐项对比资源并用 Chromium 模拟本地资源拦截和系统返回键。默认在本机 `~/.android/astro-test.keystore` 生成测试密钥，仅适合测试分发。正式更新请提高 AndroidManifest.xml 中的版本号并保管固定签名密钥。自定义签名使用以下环境变量。

| 变量 | 含义 |
| --- | --- |
| ASTRO_KEYSTORE | 签名库的绝对路径 |
| ASTRO_KEY_ALIAS | 签名别名 |
| ASTRO_STORE_PASSWORD | 签名库口令 |
| ASTRO_KEY_PASSWORD | 密钥口令，默认使用签名库口令 |

不要提交签名库或密码。安卓要求覆盖安装使用相同签名。卸载应用会移除本地进度。

## GitHub Pages

仓库使用从分支根目录发布的 Pages 配置。重新生成可发布文件时执行以下两条命令。

```sh
npm run pages
npm run test:browser -- --pages
```

第一条会重新构建 APK 和网页，更新根入口及由脚本管理的 `3d/`，并在 `build/pages/` 中生成完整站点。第二条使用最终页面测试根入口、`3d/`、旧版和 APK 下载。构建脚本不自动推送或更改远程设置。只需发布网站时可以使用 `build/pages/` 中的全部文件，包括隐藏文件 `.nojekyll`。若要沿用原首页，新版也可独立部署在 `3d/` 目录。

## 代码索引

| 路径 | 职责 |
| --- | --- |
| web/src/main.ts | 对局生命周期、暂停和恢复 |
| web/src/match.ts、space.ts | 固定上限的模拟子步、敌机、命中和碰撞 |
| web/src/data.ts | 模式、数值、成就、强化与存档 |
| web/src/arena.ts、landmarks.ts、geometry.ts、models.ts、details.ts | 场景、程序化模型、表面和环境细节 |
| web/src/render.ts、hud.ts、navigation.ts | WebGL 视图、粒子、战斗界面和战术地图 |
| web/src/input.ts、audio.ts | 输入和实时合成音乐音效 |
| web/src/menu.ts、style.css、icons.ts | 大厅、配置和结算 |
| android/、scripts/ | 离线宿主、APK 与网页发布脚本 |

新版美术包含生成的主视觉和星环全景，战场与装备由代码建模。Three.js 与 Orbitron、Rajdhani 字体的许可随包附在 `THIRD_PARTY_NOTICES.txt`。旧版保留原仓库内容。
