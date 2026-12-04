import { requiredElement } from './required-element'

declare const __PLAYABLE_DEMO__: boolean

if (__PLAYABLE_DEMO__) {
  void import('./baseline')
} else {
  requiredElement('main').textContent = '林缘试玩含参考素材，仅供内部审稿。运行 pnpm dev 开始试玩，或使用 pnpm build:demo 生成静态试玩。'
}
