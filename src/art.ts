// Phaser loads animation strips and room textures by name. Vite resolves the same
// names to bundled URLs when this demo is built for a static server.
const urls = import.meta.glob<string>([
  '/art/actors/traveller/{traveller.png,traveller.json,player-shadow.png,pocket/pack.png}',
  '/art/actors/traveller/story/*.png',
  '/art/actors/roadside/*.png',
  '/art/vehicles/bicycle/*.png',
  '/art/audio/forest/*.{m4a,wav}',
  '/art/scenes/forest/*/{scene.json,ground.png,shade.png}',
  '/art/scenes/forest/props/*.png',
], { eager: true, query: '?url', import: 'default' })

export function artUrl(path: string) {
  const url = urls['/art/' + path]
  if (!url) throw new Error('找不到项目素材 art/' + path)
  return url
}
