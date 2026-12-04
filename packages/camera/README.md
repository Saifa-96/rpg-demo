# @rpg/camera

房间控制器只依赖二维坐标、矩形和相机接口 `CameraView`。Phaser 的主相机可以直接传入；其他渲染器可以实现同一接口。游戏和场景工作台都使用本包。

```ts
import { RoomCamera } from '@rpg/camera'

const framing = new RoomCamera(scene.cameras.main, bounds, player, areas, attractors)
const update = (_time: number, delta: number) => framing.update(false, delta)
scene.events.on('postupdate', update)
scene.events.once('shutdown', () => scene.events.off('postupdate', update))
```

用 `setFocus(speaker, player)` 使画面朝向发言者并继续按玩家位置选区，用 `setFocus(player)` 恢复跟随。首次入房或编辑器拖动滑块时用 `setFocus(target, target, true)` 立即对位。房间数据、对白、地图加载和何时交还控制由调用者管理。[镜头设定和验收](../../.agents/skills/pixel-room-camera/SKILL.md)
