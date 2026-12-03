# 林缘 · 像素公路片试玩

一段用 Phaser 4.2.1、TypeScript 和 Vite 制作的浏览器像素公路片。玩家在林缘醒来，翻过随身包和自行车侧包，骑上土路，遇见一只挡路的小狗。当前试玩覆盖第 01–08 镜，从营地连续骑入下一间林地。[剧情与分镜](docs/demo-outline.md)

## 本地试玩

项目使用 pnpm 12.23.0，现有部署使用 Node.js 26。在仓库根目录运行：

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
| `pnpm check` | 检查 TypeScript 类型 |
| `pnpm test` | 运行试玩、镜头、背包和跨房间测试 |
| `pnpm build:demo` | 生成可静态托管的内部试玩，输出到 `dist-demo/` |
| `pnpm build` | 生成公开说明页，输出到 `dist/` |

内部试玩使用项目已有的人车素材，以及用于搭建风格基准的《风来之国》环境和角色参考素材。公开构建只包含说明页。[素材目录与来源](art/README.md)

## 项目目录

- `src/` 存放 Phaser 场景、角色控制、镜头、背包和演出逻辑。房间切换时的控制权和镜头交接见[世界与房间](docs/world-and-rooms.md)。
- `art/` 存放项目实际使用的素材、房间数据和可编辑母版。根目录的 `local-review/` 是本地调研与审稿区，`.local-references/` 是只读原始参考库，两者均由 Git 忽略。
- `docs/` 和 `.agents/skills/` 记录制作流程及场景审核方法。参与制作前可阅读[项目约定](AGENTS.md)、[制作工作流](docs/tools-and-workflow.md)和[Phaser 使用说明](docs/phaser-workflow.md)。
