# 林缘 · 像素公路片试玩

一段用 Phaser 4.2.1、TypeScript 和 Vite 制作的浏览器像素公路片。玩家在林缘醒来，翻过随身包和自行车侧包，骑上土路，遇见一只挡路的小狗。当前试玩覆盖第 01–08 镜，从营地连续骑入下一间林地。[剧情与分镜](docs/demo-outline.md)

## 本地试玩

项目使用 pnpm 12.23.0 原生 workspace，现有部署使用 Node.js 26。在仓库根目录运行：

```sh
pnpm install --frozen-lockfile
pnpm dev
```

在浏览器打开终端打印的地址（通常是 `http://127.0.0.1:5173/`）。按 **Enter** 或点击「进入林缘」开始。

1. 主角起身后，按 **B** 查看随身包，按 **Esc** 合上。
2. 用 **WASD** 或**方向键**走到自行车后轮旁，按 **E** 查看侧包，再按 **Esc** 合上。
3. 在车旁按 **F** 上车，向右骑行。路中央的小狗进入视野后，演出接管，此时可以松开按键。「走开！」会自动消退。骑入下一间林地后恢复操作。

## 检查与构建

| 命令 | 用途 |
| --- | --- |
| `pnpm dev:editor` | 启动可保存房间数据的本地场景工作台，默认端口 5174 |
| `pnpm build:editor` | 单独构建场景工作台至 `apps/editor/dist/` |
| `pnpm lint` | 用 Biome 检查源码和配置 |
| `pnpm check` | 运行 Biome lint 及根项目、各工作区的 TypeScript 类型检查 |
| `pnpm test` | 运行试玩、镜头、跨房间及离线素材回归测试 |
| `pnpm build:demo` | 生成可静态托管的内部试玩，输出到 `dist-demo/` |
| `pnpm build:desktop` | 生成离线试玩，双击 `dist-desktop/index.html` 即可开始 |
| `pnpm build` | 生成公开说明页，输出到 `dist/` |

内部试玩使用项目已有的人车素材，以及用于搭建风格基准的《风来之国》环境和角色参考素材。公开构建只包含说明页。[素材目录与来源](art/README.md)

桌面试玩把游戏代码、房间数据、图片和声音打进同一个 HTML。可以把这个文件单独复制到其他目录或电脑，用 Chrome 打开。日常开发仍使用 `pnpm dev` 热更新。后续接入 Electron 时，主进程可通过 `BrowserWindow.loadFile()` 打开同一份产物。

## 用工作台调整场景

1. 运行 `pnpm dev:editor` 打开工作台。选择房间后会展示全景，滚轮在鼠标位置缩放，右键拖动平移。「全景」可随时回到整张地图。
2. 在「摆件」层点选树、草或其他独立物件，拖动可修改它的世界坐标。重叠物件可以从底栏列表选取，也能直接输入 X、Y 精确定位脚点。「碰撞框」层可以查看和移动阻挡区。当前房间分别记录摆件和碰撞框，移动带碰撞的物件时也要调整对应的框。地面和烘焙阴影保存在 PNG 中。
3. 点击「保存到游戏」写回 `art/scenes/forest/<房间>/scene.json`。游戏与工作台读取同一份文件。刷新本地试玩即可查看，已生成的网页或桌面包需要重新构建。林缘营地是剧情起点，西侧入口是骑出营地后的房间，林间空地可在试玩地址后加 `?view=forest` 查看。
4. 「导出 JSON」可单独保存一份完整草稿。静态工作台通过导出交付修改，将下载的文件替换到对应房间的 `scene.json` 后即可使用。

## 项目目录

- `apps/editor/` 是独立的场景工作台，负责房间浏览、编辑和本地保存。
- [角色库](packages/characters/README.md)提供主角、小狗、野狗和麻雀的按需预载、实例创建与动作控制。
- [`packages/utils/`](packages/utils/README.md) 是 Node/TypeScript 离线素材工具，根目录运行 `pnpm assets --help`。
- [`packages/camera/`](packages/camera/README.md) 为游戏和编辑器提供房间跟随、限位、切焦与分区构图。
- `packages/state-machine/` 使用 XState v5 执行角色状态转移。同类角色共用一份定义，各实例持有自己的状态快照。
- `packages/scene/` 提供游戏与编辑器共用的房间类型、素材加载和摆件绘制。两个应用均通过 `workspace:*` 引用它。
- `apps/game/` 存放 Phaser 场景、角色控制、镜头、背包和演出逻辑。房间切换时的控制权和镜头交接见[世界与房间](docs/world-and-rooms.md)。
- `art/` 存放项目实际使用的素材、房间数据和可编辑母版。根目录的 `local-review/` 是本地调研与审稿区，`.local-references/` 是只读原始参考库，两者均由 Git 忽略。
- 游戏、编辑器和共享包用 `@art/` 导入素材。例如 `import rest from '@art/actors/roadside/dog-rest.png?url'`。别名统一在根目录的 `tsconfig.json` 定义。
- `docs/` 和 `.agents/skills/` 记录制作流程及场景审核方法。参与制作前可阅读[项目约定](AGENTS.md)、[制作工作流](docs/tools-and-workflow.md)和[Phaser 使用说明](docs/phaser-workflow.md)。
