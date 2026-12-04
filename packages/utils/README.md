# @rpg/utils

在仓库根目录安装 pnpm 依赖，使用 Node 26 运行以下命令。游戏和编辑器直接加载已提交的素材。

| 根目录命令                                           | 输入和输出                                                                                                                                         |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm assets png-to-pix sprite.png sprite.pix`       | 将原生 PNG 的 RGBA 像素转成可编辑网格，支持透明调色板。输入目录时递归保留相对路径。已有 PIX 内容不同时，显式传入 `--force` 才覆盖                  |
| `pnpm assets traveller-pack`                         | 用定稿站姿和三张 PIX 分层生成四向背包图条                                                                                                          |
| `pnpm assets traveller-story`                        | 用官方 Pixel-DSL 的 JS 渲染器编译衣身、手臂分层，再按颈点合成人车分镜                                                                              |
| `pnpm assets roadside`                               | 从本机只读 DogJohn、Sparrow 和 npc_john 帧目录重建角色条和来源清单。默认使用 `.local-references/eastward/资源/anim/npc`，可传 `--reference <目录>` |
| `pnpm assets forest-audio`                           | 生成碎石脚步、车轮和同行配乐三份单声道 32 kHz WAV                                                                                                  |
| `pnpm assets camp-layout input.json --out /tmp/camp` | 在输入底图上生成营地延长段的地表覆盖、接触阴影和摆件。输出 ground.png、shade.png、props.json 和 props/                                             |

前四个生成角色或声音的命令默认更新各自的正式输出，核对时用 `--out /tmp/目录`。在工作区根目录运行 `pnpm test` 可连同游戏测试一起验证；仅运行工具回归用 `pnpm --filter @rpg/utils test`。路边角色重制对照需要本机参考库，其余回归可由干净检出运行。

## 营地布局输入

宿主已铺好底图并准备基础阴影时，可从 `@rpg/utils/camp-layout` 调用 `roadProps`、`groundCover` 和 `surfaceShadows`。命令行适配器的输入 JSON 使用以下字段。所有输入图片路径相对于该 JSON，输出目录相对于工作目录。

| 字段           | 含义                                                                                                          |
| -------------- | ------------------------------------------------------------------------------------------------------------- |
| left、top      | 房间左上角在原始拼图中的位置，单位为像素                                                                      |
| ground、shadow | 同尺寸地表底图和 RGBA 阴影 PNG，阴影强度在 alpha 通道                                                         |
| decks          | 原始 deck 名到原尺寸裁片 PNG 的映射                                                                           |
| paths          | 草纹、碎石短名到 deck 名的映射                                                                                |
| original       | 源房间摆件列表，保持原顺序。每项含 name、image、corner、root、radius。corner 和 root 都是原拼图的二维像素坐标 |

生成器从三类树的原始模板中按固定种子选取，沿既定路肩布置路标、护栏和石块。输出的是延长段摆件和叠加后的底图、遮罩。原房间底图烘焙与整场景调色由调用者负责。
