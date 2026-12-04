# 试玩素材

Phaser 从这里加载当前版本。房间摆位、裁片、动作和音频按使用者归档。

| 目录 | 内容与来源 |
| --- | --- |
| `actors/traveller/` | 主角四向动作、随身包、分镜图条与可编辑 PIX。定稿 D「松发」与早期 V3 比例母版在 `design/`。脚影取自 John 的平地贴花。 |
| `vehicles/bicycle/` | 项目自行车左右侧图与共用 PIX 母版。 |
| `actors/roadside/` | 麻雀、小狗、野狗和路边人物，使用《风来之国》的原帧与适配图。动作取材记录见 clips-source.json。 |
| `scenes/forest/` | 营地、下一房西口及单屏对照。每房有地表、遮光图和 scene.json。三个房间共用 props 中的物件。地块与摆件取自 Forest_01、Forest_15 等原作素材，直路、走位和两端接续为本项目布置。 |
| `audio/forest/` | 项目音效与同行配乐。WAV 是音频母版和播放备选，M4A 是优先加载的 AAC 版。仓库根目录执行 `pnpm assets forest-audio` 可重制步爪、车轮碎石和同行配乐。修改 WAV 后，在 macOS 运行 `afconvert -f m4af -d aac@44100 -b 64000 原声.wav 同名.m4a` 同步试听版。 |
| `concepts/` | 项目设定图。 |

`pnpm dev` 运行试玩，`pnpm build:demo` 生成可独立运行的内部试玩目录 `dist-demo/`。正式发布使用 `pnpm build`。当前内部试玩含原作参考像素，后续按物件替换。审稿截图、对照拼图和原始参考库都不参与运行和打包。

第一幕用 `pnpm assets camp-light` 从房间摆位重建固定日光。光向在 `scenes/forest/camp/daylight.json`，无投影地表、取色后的完整物件和裁口坐标在同目录的 `source/`。输出的 `ground.png`、`shade.png`、`lit-objects` 图集供游戏与编辑器共用，`cast-actors` 图集按动作帧、朝向和脚点供游戏绘制移动影子。在编辑器移动固定物件并保存后，运行同一命令并刷新，即可更新地面和相邻物体上的投影。命令还会在 `local-review/第一幕白模/` 生成可旋转的离线 HTML 和 GLB。
