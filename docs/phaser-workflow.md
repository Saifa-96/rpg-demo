# 本项目的 Phaser 开发方式

截至 2026-12-02，本项目的 `package.json`、锁文件和本机安装包均为开源 **Phaser 4.2.1**。直接使用随包提供的 Agent Skills 和类型定义即可。官方所说的“专为 AI 开发的引擎”指 **Phaser AE**，它有独立的引擎、API 和项目格式。为当前项目生成或审查代码，应指定 **Phaser 4.2.1 + TypeScript + Vite**。[两个引擎的官方说明](https://phaser.io/news/2026/07/no-you-didn-t-miss-a-3d-update)

## AI 能用哪些官方工具

| 入口 | 操作对象与适用场景 |
| --- | --- |
| Phaser 4 官方 Agent Skills | 本机依赖里有 28 个主题，按任务直接读 `apps/game/node_modules/phaser/skills/<主题>/SKILL.md`。建场景读 `game-setup-and-config` 和 `scenes`，配图读 `loading-assets`，试光读 `game-object-components` 的 Lighting 一节，碰到旧教程读 `v3-to-v4-migration`。本地可离线使用，与锁定版本一同更新。项目里的两项像素美术技能补充镜头、制图与验收约定。[引擎仓库的 AI Skills 说明](https://github.com/phaserjs/phaser#ai-agent-skills) |
| Phaser Editor v5 的 MCP | 客户端通过 Node 连接正在运行的桌面 Editor。可操作场景、Prefab、Asset Pack、动画和 tilemap。入口是 Editor 的 **AI → MCP Server Configuration**，以对话框给出的本机脚本路径配置 MCP 客户端。采用 Editor 可视化场景文件时适用。当前 TypeScript 手写场景可继续用引擎 Skills。[Editor MCP 文档与工具清单](https://docs.phaser.io/phaser-editor/ai/mcp-server) |
| Phaser Game Agent 的 MCP 与引导 skill | 官方仓库提供 `@phaserjs/game-agent` 客户端配置工具及 `phaser-game-agent` 引导 skill，支持 Codex。它连接需要账号认证的远程服务 `https://mcp.phaser.io/agent/mcp`，用于设计和生成 Phaser AE 游戏。它管理的项目与本地 Phaser 4 场景独立。[官方仓库](https://github.com/phaserjs/phaser-game-agent) |
| Phaser AE CLI | `@phaser-ae/cli` 提供账号登录、AE 游戏目录、构建及工具命令。`setup` 会将 AE 专用 skill 写入它发现的编码助手目录。仅在决定采用 AE 时才涉及这一步。[CLI 指南](https://phaser.io/cli/guide) |
| 官方网页工具 | Examples Browser 可运行示例，Texture Atlas Creator 可制作图集，Tilemap Editor 可导出 Tiled JSON。选用示例时核对它的引擎大版本，涉及项目素材时可继续走本地 Loader。[官方工具目录](https://phaser.io/tools/) |

## 当前工程怎么做

1. **初始化。** 现有项目用 `pnpm dev` 通过 Vite 启动。需要独立新项目时，官方脚手架为 `pnpm create @phaserjs/game@latest`，可选 Vite 和 TypeScript。创建一个 `Phaser.Game`，配置渲染器、画布大小、缩放和 Scene。像素小样可用 `pixelArt: true`，按原生像素与整数倍复核。路肩试玩用 `Phaser.AUTO` 选择渲染器，在一个 Scene 内启用 Arcade Physics。开发入口与内部静态试玩（`pnpm build:demo`）从 `art/` 加载场景。正式发布构建保留参考像素的隔离边界。[安装与官方模板](https://docs.phaser.io/phaser/getting-started/installation)
2. **场景与资源。** 在 `Scene.preload()` 用 Loader 排队加载实际要用的资源，在 `create()` 里按 key 创建物件、配置碰撞并绑定按键，在 `update()` 里把输入方向归一化后设置物理体速度，由 Arcade Physics 推进一步。多个实例可共用同一纹理。加载失败时先查 `loaderror` 的 key 和浏览器 Network，再查实际纹理尺寸、frame 是否正确。Vite 管理的素材可将导入所得的 URL 传给 Loader。[官方场景技能](https://github.com/phaserjs/phaser/tree/v4.2.1/skills/scenes) · [官方加载技能](https://github.com/phaserjs/phaser/tree/v4.2.1/skills/loading-assets)
3. **确认实际渲染路径。** `pnpm check` 验证类型，`pnpm test` 验证项目行为，`pnpm build` 验证打包；画面须在浏览器里复核。运行时看 `Phaser.VERSION` 和 `game.renderer.type`。内审时切到对应试样，检查控制台及固定镜头下的有灯、无灯结果。版本敏感的问题，以 `apps/game/node_modules/phaser/types/phaser.d.ts`、`apps/game/node_modules/phaser/src/` 里的对应实现和同版实渲为准。[官方渲染指南](https://phaser.io/tutorials/phaser-4-rendering-concepts)

## 用官方 API 做第一版鼠标灯

下面的片段用于 WebGL Scene。两个 URL 指向已对齐的原色与法线，光照参数仅为示例。相机有滚动或缩放时，先将指针转成该相机的世界坐标。[官方 4.x 光照教程](https://phaser.io/news/2026/05/phaser-4-dynamic-lighting)

```ts
// preload()
this.load.image('gate', [gateColorUrl, gateNormalUrl])

// create()
this.lights.enable().setAmbientColor(0x454552)
this.add.image(160, 100, 'gate').setLighting(true)
const light = this.lights.addLight(160, 140, 180, 0xffffff, 1, 32)
this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
  pointer.updateWorldPoint(this.cameras.main)
  light.x = pointer.worldX
  light.y = pointer.worldY
})
```

- **立面随光变亮。** 用 `Phaser.WEBGL`、`lights.enable()`、`setLighting(true)` 与 `addLight(x, y, radius, rgb, intensity, z)`。第六个参数是灯高，物件法线决定各面朝向。原色与法线要作为同一 key 的配对纹理加载。单独加载两个 key 不会自动配对。法线 RGB 是方向数据，给原色调色时应保留法线通道。Phaser 3 教程常见的 `setPipeline('Light2D')` 在 4.x 已由 Lighting 组件接替。[渲染迁移说明](https://phaser.io/tutorials/phaser-4-rendering-concepts)
- **物件自身细节的阴影。** `setSelfShadow(true)` 可在已启用光照的物件上试验凹凸细节。对象滤镜里的 Shadow 则提供轮廓偏移阴影，用于造型。两者都没有描述“哪根横梁遮挡了落在另一棵草上的光”这一关系。[Lighting 组件文档](https://www.phaser.io/oss/docs/api-documentation/namespace/gameobjects-components-lighting)
- **门影横跨草和地面。** 在 4.2.1 的 LightsManager 和 Lighting 组件中未找到可直接登记投影体与接影物的自动场景投影接口。固定门影可先用场景中摆放的影形，按需要用 4.x Mask 或 Blend 滤镜限定接收范围。需要随灯移动再明确遮挡几何和接收面，先验证一个真实的跨物体需求，再决定是否扩展渲染。此前村口的 ShaderQuad 属于研究原作高度与贴花的局部实验。常规法线光照优先沿用上面的引擎能力。[官方滤镜与 Shader 扩展说明](https://phaser.io/tutorials/phaser-4-rendering-concepts) · [项目村口核验](../.agents/skills/pixel-lighting-shadows/references/village-lighting.md)

本机以 Chrome WebGL（SwiftShader）验证了 4.2.1 的原生光照路径。固定原色、法线、灯高和取样点，仅将灯的 x 从 12 移到 52，同一像素由 RGB `(20,20,20)` 变为 `(163,163,163)`。该实验验证单物件的法线响应，跨物件门影另行验收。

## 角色移动状态与逐帧动画

- **玩法状态由项目决定。** Phaser 4.2.1 的 `GameObject.state` 可以保存字符串或数字，`setState(value)` 只负责赋值。该版本的公开 API 中未找到可以注册角色转移条件和进入、退出动作的通用 FSM，`Phaser.GameObjects.Components.State` 也不是该版本的接口。项目的 `@rpg/state-machine` 使用 XState v5 的纯转移 API 执行角色转移表，`@rpg/characters` 根据状态和朝向播放动画。Scene 传入玩家意图或演出指令。[项目角色库](../packages/characters/README.md) [4.2.1 GameObject 源码](https://github.com/phaserjs/phaser/blob/v4.2.1/src/gameobjects/GameObject.js#L327-L347)
- **Phaser 负责播放。** 可移动且需逐帧换图的角色用 `this.physics.add.sprite(...)`。`this.anims` 是整个 Game 共用的 AnimationManager，可注册有序帧、帧率和重复次数。`sprite.anims` 是该角色的 AnimationState，负责推进当前帧、循环与发送动画事件。按住方向键时使用 `sprite.play(walkKey, true)` 可让相同动作继续播放；松键时清零速度并切换到当前朝向的待机动画或站姿帧。动作定义若由 Scene 注册，重入时先检查动画 key 是否存在。[4.2.1 官方动画技能](https://github.com/phaserjs/phaser/blob/v4.2.1/skills/animations/SKILL.md) · [AnimationState 文档](https://docs.phaser.io/api-documentation/class/animations-animationstate)
- **用脚点验帧。** 所有动作对齐同一角色的鞋底锚，脚部碰撞体、深度排序和影子取样都跟随该点。图集帧带独立 pivot 时，AnimationState 会在换帧时应用它。在实际场景中依次长按、转向、松键，检查步态跨过多帧，停住保留朝向，脚点和碰撞体在换帧时保持对齐。[4.2.1 换帧实现](https://github.com/phaserjs/phaser/blob/v4.2.1/src/animations/AnimationState.js#L1578-L1608)
- **复用原动作节奏。** 4.2.1 的 `Animation.getFirstTick` 与 `getNextTick` 在按动画自身帧率播放时，取当前帧的 `duration` 作为停留毫秒数，零值则采用 `msPerFrame`。导入原动作的逐帧时长时可直接传入毫秒值。这个细节与随包动画技能中“叠加到基础帧时长”的描述有出入，此处以锁定版本的实现为准。[首帧计时](https://github.com/phaserjs/phaser/blob/v4.2.1/src/animations/Animation.js#L355-L367) · [后续帧计时](https://github.com/phaserjs/phaser/blob/v4.2.1/src/animations/Animation.js#L512-L520)
