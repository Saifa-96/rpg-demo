# 日光以西 · RPG Demo

一款以叙事为主的横版像素公路游戏，使用 Phaser 4、TypeScript 和 Vite。当前可试玩第一幕：主角在树下醒来，翻找随身包和自行车侧包，骑到路肩停车，遇到小狗。**试玩到小狗抬头为止**；后续同行段落见[剧情分镜](docs/demo-outline.md)，尚未实现。

## 本地试玩

本次验证环境为 Node.js 26、pnpm 12.23.0。项目只用 pnpm 管理依赖。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

在桌面浏览器中打开终端打印的本地地址。请通过 Vite 访问，不要双击 `index.html`。

| 按键 | 操作 |
| --- | --- |
| ← / → | 步行或骑行；上车不会自动出发 |
| B | 查看随身背包 |
| E | 在自行车旁查看侧包 |
| F | 在车旁上车，骑行时下车 |
| Esc | 关闭背包 |

停车教程要求**在路肩范围内下车**，不是骑过标记就完成。停在别处可以重新上车，车仍留在实际停放的位置。

## 修改内容

| 想改什么 | 从哪里开始 |
| --- | --- |
| 路段布局、树的位置、停车范围 | [`src/content/routes/basin.ts`](src/content/routes/basin.ts) |
| 教程顺序、演出触发条件 | [`src/content/chapters/`](src/content/chapters/) |
| 玩家看到的文字、提示和对白 | [`src/content/text/zh-CN.json`](src/content/text/zh-CN.json) |
| 背包、骑行、交互或对话框的规则 | [`src/features/`](src/features/)；不要把这些规则写进某个分镜 |
| 树、垂枝、树荫、路面或路肩的外观 | 改 [`art/environment/act1/`](art/environment/act1/) 下对应的 `.pix`，运行 `pnpm art:act1` 重新导出。各块可独立替换。[查看装配预览](art/environment/act1/preview.png) |

游戏加载 `public/assets/` 中的资源。当前人物和车辆使用可替换的占位图，可用 `pnpm art:placeholders` 重新导出；`art/studies/` 中的参考抠图不作为发行素材。完整制作约定和审批流程见 [AGENTS.md](AGENTS.md)。

## 提交前验证

```sh
pnpm test       # 核对美术源稿与导出物，并运行玩法规则测试
pnpm typecheck  # TypeScript 类型检查
pnpm build      # 生成可部署的 dist/
```
