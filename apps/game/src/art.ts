// Phaser loads animation strips and room textures by name. Vite resolves the same
// names to bundled URLs when this demo is built for a static server.
const urls = import.meta.glob<string>([
  '@art/actors/traveller/player-shadow.png',
  '@art/actors/roadside/roadside-body.png',
  '@art/vehicles/bicycle/*.png',
  '@art/audio/forest/*.{m4a,wav}',
], { eager: true, query: '?url', import: 'default' })

export function artUrl(path: string) {
  const url = urls[import.meta.env.ART_GLOB_ROOT + path]
  if (!url) throw new Error('找不到项目素材 art/' + path)
  return url
}
