import Phaser from 'phaser';
import { basin } from './content/routes/basin.ts';
import { treeChapter } from './content/chapters/tree.ts';
import text from './content/text/zh-CN.json' with { type: 'json' };
import { Session } from './game/session.ts';
import { WorldScene, view } from './game/WorldScene.ts';
import { UIScene } from './game/UIScene.ts';
import './style.css';

document.title = document.getElementById('title')!.textContent = text.labels.title;
document.getElementById('reel')!.textContent = text.labels.reel;
document.getElementById('hint')!.textContent = text.labels.loading;
const parent = document.getElementById('world')!;
parent.setAttribute('aria-label', text.labels.world);
parent.setAttribute('role', 'region');
parent.tabIndex = -1;
new Phaser.Game({
  type: Phaser.CANVAS, parent, ...view, pixelArt: true, roundPixels: true,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  backgroundColor: '#83b9bc', scene: [new WorldScene(new Session(basin, treeChapter, text)), new UIScene()],
});
