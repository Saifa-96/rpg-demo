# 项目工具与工作方式

[剧情与分镜](./demo-outline.md)定义要做哪些镜头。这份文档定义怎样把镜头做成游戏：**由 Agent 出设计稿、编写美术源文件、校验并接入游戏；用户只审批画面与动作，不需要绘图或操作编辑器。**

## 基础试玩

在项目根目录用 pnpm 12.23.0 安装锁定依赖并启动开发服务。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

打开终端打印的本机地址后，按 Enter 进入第一幕。方向键或 WASD 控制走路和骑车，B 打开随身包，E 在车旁打开侧包，Esc 关闭，F 上下车。镜头以 512 × 320 取景，跟随主角从营地驶入下一间林地。骑近路中央的小狗，移动和包具操作即交给演出；进入新房后可继续骑行或返回。普通对白用 Enter 或空格继续，短喊自动消退。跨房流程与原作研究见[世界、房间和角色控制](./world-and-rooms.md)。单屏美术对照使用 `?view=forest`，2× 切焦试验使用 `?camera=study`。环境采用《风来之国》房间素材。主角加载 `art/actors/traveller/` 下 D「松发」的四向站立和步行图。角色脚下使用从原作 John 平地贴花采出的 1× 影形。松键后，角色朝刚才行走的方向站定。自行车默认显示左侧包，`?bike=right` 显示右侧车图。

- `src/main.ts` 在开发服务器中载入 `src/baseline.ts`。Phaser Loader 读取本机环境清单、地表和各层物件；Arcade Physics 处理脚部移动、场景占地和车轮碰撞。
- 当前试玩的房间、摆件、动作与声音均在 [art](../art/README.md)。修改主角分镜时，编辑 `art/actors/traveller/story/body-layers.pix` 和记录颈点、时长的 `poses.json`，再运行 `python3 tools/build_traveller_story.py`。
- 用 Finder 打开 `local-review/林缘实景/` 查看历史对照图。当前分组截图和录屏核验在 `local-review/第一幕/遇狗到换房/`。
- `pnpm build:demo` 构建内部可玩版至 `dist-demo/`，可由静态服务器直接托管。正式发布命令 `pnpm build` 单独生成 `dist/`，保留参考像素的发布边界。

- 林缘研究的审稿截图保存在本机 `local-review/林缘/`，包括 `林缘-1x.png`、`灰盒.png` 与 `可走范围.png`。[林缘审稿记录](../local-review/林缘/本机审稿.md) 与[旧路弯首屏](../local-review/旧稿/截图/road-bend.png)保留了当时使用的素材和镜头，供复查。

### 更新服务器试玩

将改动推送到 GitHub 的 `main` 后，运行 `ssh bot rpg-demo-deploy`。服务器在 `/srv/rpg-demo/repository` 快进拉取，按锁文件安装依赖并运行 `pnpm build:demo`。构建成功后才将站点 `current` 切换到该提交的静态目录。服务只读该目录，更新无须重启。服务器首次配置的 Node 版本是 26.13.1，pnpm 版本由 package.json 锁定。

当前内部站点在服务器的 `127.0.0.1:18765`。在本机运行 `ssh -N -L 15173:127.0.0.1:18765 bot` 后，浏览器打开 `http://127.0.0.1:15173/`。

## 从布局到游戏内演出

1. 新场景或布局变更先按[场景制作技能](../.agents/skills/pixel-scene-production/SKILL.md)拼一张玩家视口的 1× 原色全屏。内部试玩复用原作环境和定稿人车，整屏获批后再逐件替换。调研、审稿图和排练帧存于根目录 `local-review/`。
2. 制作者在 Phaser 中隐藏对白、静音，沿实际入口排练关键段落，按动作截帧。记录演员起止位置、谁先动、玩家何时失去和恢复控制。遇狗段依次看狗占道、骑手停踩减速、狗靠近、狗让路、后轮经过、狗追上。单看走位读不懂时先调路线、节奏或构图，再恢复短喊和声音复跑。
3. 受光变化按[光照技能](../.agents/skills/pixel-lighting-shadows/SKILL.md)选移灯或穿影对照。制作侧核对动态后，交同版分组图和一张最终全屏给[独立审图员](../.agents/skills/pixel-scene-review/SKILL.md)，依次审物件、摆放和阴影。

### 外部制作技能

下表链接到本机安装所用的版本。Phaser 接口以 `node_modules/phaser/skills/` 中随锁文件安装的版本为准。

| 制作环节 | 在本项目中的用法 |
| --- | --- |
| 灰盒与演出接管 | 从游戏里记录目标轮廓完整入镜、玩家交出控制、停踩、停稳四帧。用脚锚和可见轮缘量间距，记录游戏时间，在低帧率下复跑一遍。停车前各帧的行进方向应连续。 [level-design](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/tree/93d39af1870675611f2542b4aa417cd42b2314a0/skills/disciplines/level-design) |
| 场景与角色读图 | 原生尺寸下检查角色活动带的明暗对比，前景遮挡的起止点，以及车轮和道路两沿的关系。将获批单帧、画布和接地点带入派生帧。Layer 的生成与打包服务需要另行连接账号。 [layer-environments](https://github.com/layerai/skills/tree/663403c3cd6c629d89bc6becf46a731ecd3cf7b0/plugins/layer/skills/layer-environments) · [layer-pixel-art](https://github.com/layerai/skills/tree/663403c3cd6c629d89bc6becf46a731ecd3cf7b0/plugins/layer/skills/layer-pixel-art) |
| 像素质检 | 按[项目像素规格](pixel-grid.json)检验原生单帧和浏览器实际显示的整数倍画布。分开记录像素网格、透明度、人工读图结论。 [Pixelwright](https://github.com/arden-deq/pixelwright/tree/ff0bd54e4e9eebd0aecdc6f11bd3b50c1a2f62aa/pixelwright) |
| 新做独立道具 | 如获准以生图起稿，先定目标画布，再去底、缩至原生尺寸、检验透明边角，最后按项目流程转 PIX。已有定稿可以直接走 PNG 检验。 [generating-dot-assets](https://github.com/abagames/agentic-gamedev-skills/tree/212c4533c528dec29b65ace90fa27ed5d184f086/.agents/skills/generating-dot-assets) |
| 光照回归 | 采用固定机位、控制变量的办法，在 Phaser WebGL 实渲中核对接影。优化采样时逐帧对照同一脚点的遮罩 alpha 和实际材质色，另外记录采样次数。Unity URP 的性能数字只描述作者的测试环境。 [scenario-unity-2d](https://github.com/scenario-labs/skills/tree/90a863e445c8db41c580fd489842c4e905474efe/skills/game-engines/unity/scenario-unity-2d) |

在仓库根目录可用下面的命令复查自行车。将 `out` 指向新的输出目录。检验画面时用同一个 `pixel_game.py` 的 `screen` 子命令，输入浏览器直接截取的 2× 游戏画布 PNG。背包、页脚等网页元素单独检查。窗口小于原生尺寸时，试玩会缩小以显示完整画面。

```sh
skills_dir="${CODEX_HOME:-$HOME/.codex}/skills"
pixel_python="${CODEX_HOME:-$HOME/.codex}/skill-envs/pixelwright/bin/python"
out=$(mktemp -d)
"$pixel_python" "$skills_dir/pixelwright/scripts/pixel_game.py" asset \
  art/vehicles/bicycle/side-mount-left.png --category bicycle \
  --contract docs/pixel-grid.json --out-dir "$out/bicycle"
```

本机 Pixelwright 有独立的 Python 环境。其他机器可用 Python 3.12+ 创建虚拟环境并安装该技能的 `requirements.txt`。道具工具调用 ImageMagick 的 `identify` 与 `convert`，本机执行时把 `$CODEX_HOME/skill-envs/dot-assets/bin` 加到该命令的 `PATH`。

本机对 `generating-dot-assets` 的 PNG 检验脚本做了一处兼容修正。ImageMagick 7 的 `%[channels]` 可以返回含空格的 `srgba 4.0`。重新安装上游版本时，给 `identify -format` 的四个字段用 `%w|%h|%[channels]|%k`，并按 `|` 拆分。可用左侧自行车做回归：该图含透明色共 23 色，对它设置 23 色上限应通过，22 色应失败。

## 三个工具，各管一件事

| 工具 | 在项目里的职责 | 交付物 |
| --- | --- | --- |
| [Phaser](https://github.com/phaserjs/phaser) | Web 游戏框架。处理背包、骑行、停车等交互，按分镜播放精灵动画、镜头和声音。使用开源框架，不需要付费的 Phaser Editor。 | 可在浏览器运行的游戏；加载本地图片与动画资源。 |
| [Pixel-DSL](https://pixel-dsl.com/guide/getting-started.html) | 主体美术的**制作工具**。把批准的设计用调色板、像素网格或形状指令写成 `.pix` 源稿。项目原创及替换件以可修改的源稿为准。 | 保留 `.pix` 母版；编译为原尺寸透明 PNG。多帧动作在制作阶段整理成帧图，交给 Phaser。 |
| [PixelFX（Patch 的 pixelfx）](https://github.com/patch-gg/pixelfx) | **特效制作工具**。例如为分镜 04 编写后轮扬尘，而不是用它重新绘制骑手。特效单独制作，可以改掉浮尘而不用重出骑行帧。 | 原创特效源文件和透明 PNG 帧图。由 Phaser 叠在主体前后，Demo 不必在运行时加载 PixelFX。 |

**游戏读取导出的图片，不在线生成美术。** 阶段性的概念图用来决定造型，不是可以绕过规范直接入库的游戏资源。

### 将已有 PNG 转成可编辑的 PIX

在装有 Python 3 和 Pillow（`python3 -m pip install Pillow`）的环境中，从仓库根目录运行。前两行分别演示转换单张图片和按原目录结构批量转换。第三行用 Pixel-DSL CLI 将修改后的源稿编译回原尺寸 PNG。

```sh
python3 tools/png_to_pix.py sprite.png sprite.pix
python3 tools/png_to_pix.py frames/ editable-frames/
pixel-dsl build sprite.pix -o edited.png --scale 1
```

生成的网格每格对应一个像素，保留画布、调色板取样和透明度。脚锚、方向、帧序和时长来自对应的动作清单，需要与图片一起保存。重复转换会保留相同输出，遇到内容不同的已有 PIX 会停下，显式传入 `--force` 可以覆盖。16 位通道和多帧 APNG 会报错。

在 Finder 中打开 `local-review/角色研究/John参考/`，用 `动作导览.html` 查原作动作，用 `四向原帧.pix` 查看对好脚点的站姿和步行。项目角色在 `art/actors/traveller/` 中，`traveller.pix` 是可编辑图集，`traveller.json` 记录动作和帧时长。`local-review/角色研究/主角动作/John与主角-动作对照.gif` 是早期步态对照；树下与骑车分镜的现行可编辑图层位于 `art/actors/traveller/story/`。

## 美术制作与审批

以下步骤适用于新设计或获准替换的原创单件。调整场景时沿用获批母版。

1. **选方向。** 需要重新设计主角时，Agent 先出三款主角设计，保持相同朝向、姿势、显示尺寸与光线，让用户比较轮廓、服装和随身包。此时只选设计方向，不制作整套动作。
2. **定母版。** 将选中的设计用 Pixel-DSL 重画一次，同时确定基础分辨率、项目调色板、角色比例、画布尺寸和定位点。提交**游戏原尺寸预览 + 整数倍放大图**：原尺寸看是否认得出，放大图看像素细节。用户批准的是这份可复现的像素母版，而不只是概念图。
3. **派生动作。** 从同一母版制作关键姿势，不为每一帧重新生成角色。比如分镜 04 的骑行以同一辆车为基准，保留车架、轮轴、左侧软包和右侧太阳能装置的关系，只改腿、踏板等运动部分。先提交一段原尺寸循环动图，动作通过后再扩展到其他分镜。
4. **校验、导出、进游戏。** 程序核对规格，通过后才导出正式资源；Phaser 使用这些图片。用户在实际镜头中审批表演、节奏和辨识度。后续修改回到相应源稿，再次校验并导出，不在成品 PNG 上单独打补丁。

## 哪些规则必须由程序限制

具体数值在母版审批时确定；下面是导出流程的要求，**不代表校验程序已经实现**。

| 范围 | 需要锁定和检查的内容 |
| --- | --- |
| 全项目 | 原生显示分辨率、允许使用的颜色与透明度。导出时核对实际像素颜色，不能只看源稿有没有声明调色板。 |
| 单类资源 | 分别规定主角、自行车、小狗、物品图标的画布尺寸与定位方式，不强制所有精灵使用同一大小。正式 PNG 按原尺寸导出，放大图仅供审批。 |
| 同组动作 | 核对每帧画布、帧数、帧时长及定位数据。例如骑行要检查轮轴相对车架的位置，避免播放时整车跳动。 |

尺寸不符、出现未批准颜色或定位数据不一致时，**报告资源名、帧号和原因，不交付该资源**。优先改源稿；确实要换尺寸或调色板，先由用户批准规则变更。程序负责一致性，“狗是否惹人怜爱”“蹬踏有没有重量感”留给画面审批。

发布时保留随包分发的第三方代码或素材要求的许可声明，参见 [Phaser 许可](https://github.com/phaserjs/phaser/blob/master/LICENSE.md)、[Pixel-DSL 仓库与许可](https://github.com/msyavuz/pixel-dsl)及 [PixelFX 许可说明](https://pixelfx.io/licenses/)。

<a id="scene-lighting"></a>

## 场景分块与像素受光 SOP：树下路肩样板

新做或修改场景时先按[项目场景制作技能](../.agents/skills/pixel-scene-production/SKILL.md)选择步骤；本节记录树下路肩的前期研究，保留林缘与旧路弯样板的规格、操作和验证依据。

目标：人在树后会被挡住、在树前能被看见；草台不靠灯也能读出高度。**先审无灯的路，再决定哪几个面值得随灯变化**，不为每块草地配法线。

本节目录：[房间证据](#room-evidence) → [地尺与灰盒](#road-blockout) → [交付图层](#surface-maps) → [本地制图](#lighter-steps) → [入场与审批](#lighting-gates)。

<a id="room-evidence"></a>

### 1．从本篇房间读出什么

本地从 `.local-references/eastward/章节场景/CH2/Green/` 下列两个 `房间.html` 进入，点击「场景引用、地块、坐标、置信来源」，即对应 `资源/scene/design/env/Green/<房间路径>.scene/房间美术.json`。这是**提取的结构与引用**，不是完整的原作渲染；小地图轮廓也不是画面。

| 房间 | 可以核对的原作数据 | 转成我们的画法，不照搬素材 |
| --- | --- | --- |
| `Dungeon/Forest_01` | `chapter.confidence=direct`。`default.scene_group` 的 `EWTileMap` 有 `Ground / code / Wall / LowWall`，其一 `tileSize=[34,24]`；`EWDeckCanvas` 另放 `DirtBlock.B`、`TreeLeaves.B` 等。`FX.scene_group.refs` 单列 `texture/shadow/ShadowTreeA.png`。 | 路面先铺连续大色块，路沿用一条有厚度的侧面转折；草簇只在转折、缺口重复变体。树影跨过路沿仍是一片地上投影，不沿每片叶重画一遍。34×24 不是我们的强制网格。 |
| `Town/RoomHut` | CH2 是按同目录小地图场景推断（`inferred`，不是 `direct`）。`default` 里有地面 tile 层，也有 `SideWall_01/02`、`Bed` 的 deck 和各自的放置变换；另有 `texture/decal-light/Env/Green/HutWindow.png` 引用。 | 室内同理：先让墙脚与床脚落在同一地面，再用局部窗光引导视线；不把整屋画成一张写死灯光的背景。 |

这些字段支持分层和复用的观察，不能据此断言原作光向、碰撞算法、每块都有法线，或某张纹理在最终帧的混合方式。原始参考库和审稿图留在本机；内部试玩使用归入 `art/` 的选定素材，公开发行时替换为可分发素材。

<a id="road-blockout"></a>

### 2．Agent 做 1× 灰盒，用户先审地面关系

1. 在现有 **512×320 原生像素**上以 1 px 为格，不在放大图描线。林缘旧稿把行人 V3（33×59，脚锚 `(16,54)`）和侧置车（50×37，接地锚 `(25,35)`）原尺寸摆进去，拿鞋底和轮胎量路宽，不拿头顶量碰撞。这两张母版位于 `art/actors/traveller/design/` 和 `art/vehicles/bicycle/`，本轮直接使用对应的 PNG。
2. 用三块灰画**树下路肩**：可走路面、草台顶面、朝镜头的路沿立面。标屏幕右为 +x、下为 +y；沿路朝远处走是地面位移，不是跳高。先让顶面有纵深、路沿有连续下缘、树干立在根脚上；关掉纹理和投影仍应一眼看出哪块是面、哪条是坎。
3. 旧路弯样板的素材在 `local-review/旧稿/road-bend/`。该版由四段 `road-0…3` 按 128 px 接续；路肩叠草簇和 `chalk-bank`，`oak-shadow` 落在地上，`wind-oak` 锚在树根。树、人、车以**接地点 y** 排前后，y 大的后画；树冠若须始终压前景才另切一层。人物绕树、车时只测脚与树根/车轮占地，树冠的透明轮廓和地上阴影都不挡路。该版草台是景片，不因画出立面就自动变成碰撞墙。
4. 用户只审一处：人在树前、树后和车旁的 1× 对比。若鞋像悬空、草台像地毯或树冠把整条路都挡成禁区，退回改锚、灰面或占地；不靠调灯补救。

<a id="surface-maps"></a>

### 3．拆哪些图，为什么拆

下表是**新做样板**的命名约定，不要求改名现有资源。以 `wind-oak` 为例，能用原色交代的就到此为止。

| 交付 | 负责什么 | 不负责什么 |
| --- | --- | --- |
| `wind-oak.png`（原色 / Albedo） | 颜色、材质、轮廓和 alpha；保留足以在无灯时读形的色阶。 | 不把强定向高光或树投到路上的阴影再烘一份。 |
| `wind-oak-normal.png`（可选） | 记录**表面朝向**：粗树干分左、正、右几面；草台区分顶面与立面。移灯时同一面成组变亮或变暗。 | 不是深度、高度、凹凸描边或遮挡图；平路、衣服印花、静态小草无需逐像素起伏。 |
| `oak-shadow.png`（已有投影） | 独立铺在受影地面；鞋底/轮胎的接触影也可用扁椭圆。 | 不参加主体的脚点排序和碰撞，不会因树干有 normal 而自动出现。 |
| `wind-oak-light-mask.png`（可选受光遮罩） | 同表面灰度；压暗树杈深处的**直射光**，白多收光、黑少收光。 | 不是 alpha、跨物体投影或几何遮挡；没有消费遮罩的渲染步骤就先不交。 |
| `lamp-emissive.png`（可选自发光） | 仅窗芯、灯芯等自己亮的部位，独立在主体上合成。 | 不等于照亮邻居的光源。谁挡住谁仍由分块与深度决定，不需 normal。 |

原色与逐像素配图共用画布、透明轮廓、帧序、裁切矩形、脚锚和翻面；投影另定**落地锚**。Normal 的 RGB 是方向数据：按 `RGB / 255 × 2 − 1` 解码并归一化，近似 `(128,128,255)` 是朝观察者的平面。不要套原色调色板、色彩分级、柔化或有损压缩。水平镜像既要镜像像素和锚，又要使法线 x 分量反向（离线镜像图即 `R′=255−R`）；若渲染器已变换方向就不要再反一次。左右不对称的车包、装置按真实朝向出帧，不能靠翻面改设计。

<a id="lighter-steps"></a>

### 4．用本地 Pixel Art Lighter v3.6.1 制图与检视

Agent 在本机浏览器打开 `.local-references/Pixel-Art-Lighter-v3.6.1.html`，入口 **About Pixel Art Lighter → How to use**。这是能生成、手修、预览并独立导出贴图的离线工具，不是 Phaser 插件，不需安装或上传。只操作原创工作副本。

1. **装图。** 在 `Albedo` 用 `Browse` 或拖入一张原尺寸 PNG；可在 `Normal`、`Light Mask` 载入同尺寸配图。每个槽位对应一张 PNG：已排好的 sheet 可作为**整张图**，没看到 atlas JSON、切帧或逐帧导出入口；要做动画，由项目保持两张 sheet 的帧布局一致。生成上限是每图 4,194,304 像素。支持透明 PNG，生成的 Normal 和 Light Mask 复制 Albedo 的 alpha；`Detect BG / Hide BG` 依颜色识别背景，不替代正确的透明母版。
2. **生成初稿。** `Normal → Create`，草台可从 `Preset: Terrain`、树干从 `Object` 起步。它依相连色簇、亮度和轮廓估形，不认识树皮或衣纹。先调 `Shape Strength`，用 `Edge Width / Facet Splitting` 保住大面，按需 `Merge Outlines`，以 `Normal Strength` 收敛强度，再 `Apply`。需要遮光才走 `Light Mask → Create`，用 `Shading Strength / Darkest Value / Lightest Value / Cavity Darkening` 限制直射光，再 `Apply`。
3. **手修（不是直接涂 RGB）。** 有已载入或生成的图后点该槽的 `Modify`。`Wand (W)` 选相连色簇，`Pencil (B)` 画的是**选区**，`Marquee (M)` 框选。树皮纹理与外轮廓并入所属面，在 `Apply Direction` 指方向，或点 `Face Angle` 球面，以 `Angle Strength` 调倾角；遮罩则用 `Relative` 或 `Fixed` 调选区亮度。用 `Show Texture` 对照效果后 `Apply`。若同一色簇跨了顶面/立面，直接分选区指定两面，比增强全图划算。需要文本母版时也可用 Pixel-DSL 的独立向量色板写 normal PNG，再载入 `Normal` 检视。
4. **检视并导出。** `View` 切 `Albedo / Normal / Light Mask / Final`；在 `Final` 拖光或开 `Follow Mouse`，固定 `Height / Falloff / Brightness / Ambient`。屏幕像素向下为 +y，但此工具向上倾的面写 **+Y（G>128）**、向下为 −Y；右倾为 +X（R>128），光向量用 `(lightX−x, y−lightY, height)`。各槽的 `Export` 原尺寸原通道保存 `*-Normal.png` 或 `*-Light Mask.png`，**不会翻行或反转绿通道**；按项目命名另存。画布下载按钮始终出 `*-Final.png`（已打光合成图），只拿来比较，不当配图或再受光的原色。

<a id="lighting-gates"></a>

### 5．入场路线与审批门槛

基础试玩用 `Phaser.AUTO` 选择渲染器，本机基准沿用房间美术的色块与原生部件。测试动态光时先确认实际运行于 WebGL，并在相同镜头下保存无灯对照。

**试验单个受光表面。** Agent 先只试一个树干或一段路沿：在 WebGL 场景预载 `this.load.image(key, [albedoURL, normalURL])`；创建时 `this.lights.enable()`、`this.lights.setAmbientColor(...)`，只对试样 `image.setLighting(true)`，用 `this.lights.addLight(x, y, radius, color, intensity)` 移一盏灯。未配 normal 的受光物使用平法线；Light Mask、自发光与跨物体投影**不是**这个加载对的额外自动槽。见 [Phaser 4 官方随包指南：Cone Lights 的 Requirements](https://github.com/phaserjs/phaser/blob/v4.2.1/docs/Phaser%204%20Cone%20Lights/Phaser%204%20Cone%20Lights.md#requirements) 及 [4.2.1 ImageFile 加载说明](https://github.com/phaserjs/phaser/blob/v4.2.1/src/loader/filetypes/ImageFile.js)；不搬用 v3 的 Light2D pipeline。预算不足先减灯/减受光对象，再回无灯原色+单份地影；不为动光牺牲像素边界或步行可读性。

**已校准的起点。** 本地 Chromium 无服务色条对照中，4.2.1 WebGL 上灯照 +Y / −Y 面的输出红通道分别为 117 / 9，右灯照 +X / −X 面为 113 / 9，左灯、下灯也亮在对应面。与本版 Lighter 的高绿朝上相符：这条单图、未镜像路径**不预翻 G**。数据取自单独的 WebGL 色条试样。换导出器、使用 `flipX` 或改用图集时仍要复测。

| 关口 | Agent 怎么验 | 通过才交用户看什么 |
| --- | --- | --- |
| 四向光 | 固定中性灯色、高度、距离、环境亮度，以树干左右面和路沿上下倾面为标记，依次从左、右、上、下照；每对相反面应交换明暗。Lighter 和目标 WebGL 分别验原向、镜像。只在目标上下响应相反时查 G 约定，在导入或采样**一处**反 G 后复测四向，不凭紫色外观猜。 | 一组同位置四光位对比：树干有体积、草台顶和路沿不同面、V3 脸和车轮不被纹理高光抢掉。用目标 WebGL 渲染器实测。 |
| 接缝与遮挡 | 路块拼接处在四种光位下均不出亮线、黑边或跨帧跳锚；以原尺寸、整数倍检查。让人从树后走到树前、绕过车，两侧脚点前后交换正确、只在占地处受阻。关灯检查树下没有“原色一片黑 + 另叠树影”的双影。 | 同地点有灯/无灯、树前/树后对照。若两种灯下读成两条路或去灯就看不出路沿，先修分块与原色。 |
| 扩展或停止 | 用户批准**这一处样板**后，Agent 才把同名、同帧、同锚和四向检验用于下一块/下一帧。普通平地保留无 normal；若动光没有改善读形，就保留原色与固定投影。 | 用户批辨识度和光感，不操作 Lighter、不批算法参数。试玩的入口与资源目录见[基础试玩](#基础试玩)。 |
