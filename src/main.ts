declare const __LOCAL_BASELINE__: boolean

if (__LOCAL_BASELINE__) {
  void import('./baseline')
} else {
  document.querySelector('main')!.textContent = '林缘风格基准仅供本机审稿。请在项目目录运行 pnpm dev。'
}
