# 角色库

游戏用 Phaser Scene 的 `preload` 排入本房间所需的角色贴图，在 `create` 创建实例。包的子路径对应角色或同类变体。营地需要的角色由游戏在房间入口选择。编辑器也可以使用相同的工厂。

```ts
import Phaser from 'phaser'
import { roadDog } from '@rpg/characters/road-dog'

class Camp extends Phaser.Scene {
  preload() {
    roadDog.preload(this)
  }

  create() {
    const dog = roadDog.spawn(this, 780, 232)
    dog.play('stand')
    dog.play('walk')
  }
}
```

`spawn` 的坐标是世界中的脚点。每个实例有独立的 `state`；非法转移返回 `false` 并保留当前动画。`sprite` 提供 Phaser 的位置、翻面、深度与受光接口。可以用 `roadDog.states` 查看可摆放的姿态，或在创建时指定初态，例如 `roadDog.spawn(this, x, y, 'feed')`。

| 导入路径 | 导出 | 用途 |
| --- | --- | --- |
| `@rpg/characters/road-dog` | `roadDog` | 趴卧、站、走、跑、进食 |
| `@rpg/characters/strays` | `umberStray`、`slateStray` | 两种进食中的野狗，分别预载和实例化 |
| `@rpg/characters/sparrow` | `sparrow` | 栖息、飞行 |
| `@rpg/characters/traveller` | `traveller` | 四向行走与待机。需要背包、骑行或剧情姿势时，在预载时传入 `{ story: true }`，再由角色实例调用 `createPerformance()` |

固定角色的场景优先从子路径导入，方便构建器只打包所选模块。也可从包入口具名导入。预载会复用 Phaser 的纹理缓存，房间重建时重新创建演员实例。角色模块声明动作、帧时长、脚锚和可切换的状态。遇狗的触发距离、台词、谁先动、何时恢复控制由游戏分镜决定。

添加精灵 NPC 时，在本包用 `defineNpc` 声明画布、脚锚、每个状态的贴图和帧率，以及允许的转移，再导出工厂。

`@rpg/state-machine` 把角色的转移表编译成 XState v5 的机器定义。每个角色从自己的初态开始，用 `can(next)` 查询、`transition(next)` 执行。角色按键和动画完成事件由 Phaser 提供，逻辑测试可以直接在 Node 中运行。[XState 纯转移 API](https://stately.ai/docs/pure-transitions)
