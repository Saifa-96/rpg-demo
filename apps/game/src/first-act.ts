import { requiredElement } from './required-element'
import Phaser from 'phaser'
import { addForestSound, playForestSound } from './forest-audio'
import { artUrl } from './art'
import { traveller, type Traveller, type Facing, type Pose } from '@rpg/characters/traveller'
import type { RoadDog } from '@rpg/characters/road-dog'
import { sparrow } from '@rpg/characters/sparrow'
import type { RoomCamera } from '@rpg/camera'
import { onParkingShoulder, type TravelBags, type Bag, type Item } from './travel-bags'

export function loadAct(scene: Phaser.Scene) {
  scene.load.image('cycle-right', artUrl('vehicles/bicycle/side-mount-right.png'))
  scene.load.image('cycle-left', artUrl('vehicles/bicycle/side-mount-left.png'))
}

export interface ActTravel {
  bags: TravelBags
  restored?: 'ride' | 'walk'
  bikeHere: boolean
  openingRoom: boolean
  encounterFinished: () => boolean
  inputLocked: () => boolean
}

type Phase = 'ready' | 'wake' | 'pocket' | 'pannier' | 'sigh' | 'mount' | 'mounting' | 'ride' | 'stopping' | 'parked'
type Sprite = Phaser.GameObjects.Sprite
type Player = Phaser.Types.Physics.Arcade.SpriteWithDynamicBody
type Cycle = Phaser.Types.Physics.Arcade.ImageWithStaticBody
const items: Record<Item, string> = { kerchief: '洗得发白的方巾', wrench: '一把沉甸甸的扳手' }
const bagNames = { pocket: '随身背包', pannier: '自行车左侧包' }

export class FirstAct {
  private phase: Phase = 'ready'
  private readonly bags: TravelBags
  private readonly pose: Sprite
  private readonly player: Player
  private readonly performance: ReturnType<Traveller['createPerformance']>
  private readonly bird?: ReturnType<typeof sparrow.spawn>
  private readonly label: Phaser.GameObjects.Text
  private readonly leaves?: Phaser.Sound.BaseSound
  private readonly chain?: Phaser.Sound.BaseSound
  private readonly ui = document.createElement('section')
  private readonly hint: HTMLElement
  private readonly panel: HTMLElement
  private readonly startButton: HTMLButtonElement
  private readonly keys = new WeakSet<KeyboardEvent>()
  private right = false
  private pedalled = false
  private readonly direction = new Phaser.Math.Vector2()
  private lastChain = 0

  constructor(private scene: Phaser.Scene, private actor: Traveller, private dog: RoadDog | undefined, private cycle: Cycle,
    private wheelShadow: Phaser.GameObjects.Ellipse, private footprint: Phaser.GameObjects.Image,
    private framing: RoomCamera, private shade: (sprite: Sprite | Cycle) => void, right: boolean,
    private facing: () => Facing, private travel: ActTravel) {
    this.right = right
    this.bags = travel.bags
    const player = actor.sprite
    this.player = player
    this.performance = actor.createPerformance()
    this.pose = this.performance.sprite
    if (travel.openingRoom && !travel.restored) {
      this.bird = sparrow.spawn(scene, player.x + 1, player.y - 72)
      this.bird.sprite.setDepth(player.y + 1)
    }
    this.label = scene.add.text(0,0,'', { fontFamily: 'sans-serif', fontSize: '12px', color: '#fff5d7', backgroundColor: '#243029', padding: { x: 5, y: 2 } })
      .setOrigin(.5,1).setDepth(10000).setVisible(false)
    this.leaves = addForestSound(scene, 'leaves', { loop: true, volume: .24 })
    this.chain = addForestSound(scene, 'chain', { volume: .35 })
    this.ui.id = 'act-ui'
    this.ui.innerHTML = '<button class="start-act" type="button">进入林缘</button><div class="bag-panel" role="dialog" aria-modal="true" hidden></div>'
    requiredElement('#field').append(this.ui)
    this.startButton = requiredElement<HTMLButtonElement>('button', this.ui)
    this.panel = requiredElement('.bag-panel', this.ui)
    this.hint = requiredElement('#camera-hint')
    this.startButton.addEventListener('click', () => this.begin())
    this.scene.input.keyboard?.on('keydown', this.key, this)
    this.cycle.body.enable = travel.bikeHere
    this.wheelShadow.setVisible(travel.bikeHere)
    if (travel.restored || !travel.openingRoom) {
      this.startButton.hidden = true
      this.framing.setFocus(player, player, true)
      this.leaves?.play()
      if (travel.restored === 'ride') {
        this.pedalled = true
        this.cycle.setPosition(player.x, player.y)
        this.cycle.body.enable = false
        this.setRidingBody()
        this.showPose('ride')
        this.pose.anims.stop()
        this.postUpdate()
      } else {
        this.phase = 'parked'
        this.stand()
      }
    } else {
      this.framing.setFocus({x:256,y:160}, player, true)
      this.showPose('nap')
    }
    this.refresh()
  }

  get travelMode(): ActTravel['restored'] {
    if (this.bags.opened) return undefined
    if (this.phase === 'ride') return 'ride'
    if (this.phase === 'parked') return 'walk'
    return undefined
  }

  get bikeRight() { return this.right }
  get dogActor() { return this.dog?.sprite }
  get riderActor() { return this.pose }

  private get canPark() {
    if (!this.travel.encounterFinished()) return false
    if (this.travel.openingRoom) return onParkingShoulder(this.player.x, this.player.y)
    return this.player.x >= 75 && this.player.x <= 420 && this.player.y >= 183 && this.player.y <= 203
  }

  private get nearBag() {
    const rearX = this.cycle.x + (this.right ? -13 : 13)
    return this.travel.bikeHere && Phaser.Math.Distance.Between(this.player.x, this.player.y, rearX, this.cycle.y) <= 32
  }

  private get nearSeat() {
    return this.travel.bikeHere && Phaser.Math.Distance.BetweenPoints(this.player, this.cycle) <= 32
  }

  private key(event: KeyboardEvent) {
    if (this.travel.inputLocked() || event.repeat || this.keys.has(event)) return
    this.keys.add(event)
    const key = event.code
    if (this.phase === 'ready' && key === 'Enter') this.begin()
    else if (this.bags.opened) {
      if (this.panel.hidden) return
      if (key === 'Escape' || (key === 'KeyB' && this.bags.opened === 'pocket') || (key === 'KeyE' && this.bags.opened === 'pannier')) this.closeBag()
    } else if (this.canWalk) {
      if (key === 'KeyB') this.openBag('pocket')
      if (key === 'KeyE' && this.phase !== 'pocket') this.openBag('pannier')
      if (key === 'KeyF' && this.nearSeat && (this.phase === 'mount' || this.phase === 'parked')) this.mount()
    } else if (this.phase === 'ride' && key === 'KeyF' && this.pedalled && this.canPark) {
      this.park()
    }
    this.refresh()
  }

  private begin() {
    const bird = this.bird
    if (!bird || this.phase !== 'ready' || this.travel.inputLocked()) return
    this.startButton.hidden = true
    this.phase = 'wake'
    this.leaves?.play()
    this.scene.time.delayedCall(800, () => {
      const drop = this.scene.add.ellipse(this.player.x + 4,bird.sprite.y + 5,2,3,0xdad8bc).setDepth(999)
      this.scene.tweens.add({ targets: drop, y:this.player.y-26, duration:220, ease:'Quad.easeIn', onComplete:()=>{
        drop.destroy()
        this.showPose('wake')
        this.scene.time.delayedCall(260, () => {
          bird.play('fly')
          playForestSound(this.scene, 'wings', { volume:.4 })
          this.scene.tweens.add({targets:bird.sprite, x:bird.sprite.x+110,y:bird.sprite.y-165,duration:1050,onComplete:()=>bird.sprite.setVisible(false)})
        })
        this.pose.once('animationcomplete', () => {
          this.showPose('wipe')
          this.pose.once('animationcomplete', () => {
            playForestSound(this.scene, 'stomach', {volume:.45})
            this.stand()
            this.phase = 'pocket'
            this.refresh()
          })
        })
      }})
    })
  }

  private showPose(action: Pose) {
    if (!this.performance.play(action, this.right)) {
      throw new Error('Unexpected traveller transition: ' + this.actor.state + ' -> ' + action)
    }
    const coupled = traveller.usesBicycle(action)
    const foot = coupled ? this.cycle : this.player
    this.pose.setVisible(true).setPosition(foot.x,foot.y).setDepth(foot.y)
    this.shade(this.pose)
    this.cycle.setVisible(this.travel.bikeHere && !coupled)
    this.player.setVisible(false)
    this.footprint.setVisible(!coupled)
  }

  private stand() {
    this.pose.anims.stop()
    this.pose.setVisible(false)
    if (this.actor.state !== 'idle' && this.actor.state !== 'walk') this.actor.move('idle', this.facing())
    this.player.setVisible(true)
    this.cycle.setVisible(this.travel.bikeHere)
    this.shade(this.player)
    this.shade(this.cycle)
    this.footprint.setVisible(true)
  }

  private openBag(bag: Bag) {
    if (!this.bags.open(bag,this.nearBag)) return
    this.player.setVelocity(0)
    if (bag === 'pocket') {
      if (!this.performance.pack(this.facing(), () => this.renderBag())) this.bags.close()
    } else {
      this.showPose('pannier')
      this.renderBag()
    }
  }

  private renderBag() {
    const bag = this.bags.opened
    if (!bag) return
    this.panel.hidden = false
    this.panel.setAttribute('aria-label',bagNames[bag])
    this.panel.innerHTML = '<h2></h2><ul></ul><p></p><button type="button">合上包 <kbd>Esc</kbd></button>'
    requiredElement('h2', this.panel).textContent = bagNames[bag]
    const list = requiredElement('ul', this.panel)
    for (const item of this.bags.contents[bag]) {
      const row = document.createElement('li')
      row.textContent = items[item]
      if (this.nearBag && item === 'kerchief') {
        const transfer = document.createElement('button')
        transfer.textContent = bag === 'pocket' ? '放入侧包' : '收进随身包'
        transfer.onclick = () => {
          if (this.travel.inputLocked()) return
          this.bags.transfer(item, this.nearBag)
          this.renderBag()
        }
        row.append(transfer)
      }
      list.append(row)
    }
    requiredElement('p', this.panel).textContent = this.bags.contents[bag].length ? '翻到底了。没有吃的。' : '包里空空的。'
    const close = requiredElement<HTMLButtonElement>(':scope > button', this.panel)
    close.onclick = () => this.closeBag()
    close.focus({preventScroll:true})
  }

  private closeBag() {
    if (this.travel.inputLocked()) return
    const bag = this.bags.close()
    this.panel.hidden = true
    if (this.phase === 'pocket' && bag === 'pocket') {
      this.phase = 'pannier'
    }
    if (this.phase === 'pannier' && bag === 'pannier') {
      this.phase = 'sigh'
      this.scene.time.delayedCall(520, () => {
        playForestSound(this.scene, 'breath', {volume:.5})
        this.phase = 'mount'
        this.stand()
        this.refresh()
      })
    } else this.stand()
    this.refresh()
  }

  private mount() {
    this.phase = 'mounting'
    this.player.setVelocity(0)
    this.cycle.body.enable = false
    this.player.body.reset(this.cycle.x, this.cycle.y)
    this.showPose('mount')
    this.pose.once('animationcomplete', () => {
      this.pedalled = false
      this.setRidingBody()
      this.refresh()
    })
  }

  private setRidingBody() {
    this.phase = 'ride'
    this.player.setBodySize(42,6,false).setOffset(-5,51)
  }

  private park() {
    this.phase = 'stopping'
    this.player.setVelocity(0)
    this.showPose('stop')
    this.pose.once('animationcomplete', () => {
      this.cycle.setTexture(this.right ? 'cycle-right' : 'cycle-left').setDisplayOrigin(25,35)
      this.cycle.setOffset(0, 0).refreshBody().setBodySize(42,6,false).setOffset(4,32)
      this.cycle.body.enable = true
      this.player.setBodySize(12,6,false).setOffset(10,51)
      this.player.body.reset(this.cycle.x,this.cycle.y + 13)
      this.phase = 'parked'
      this.stand()
      this.refresh()
    })
  }

  private get canWalk() {
    return ['pocket','pannier','mount','parked'].includes(this.phase) && !this.bags.opened
  }

  /** Returns true when the story has consumed locomotion for this frame. */
  control(dx: number, dy: number, time: number) {
    if (this.travel.inputLocked()) return true
    if (this.phase === 'ride') {
      this.driveForScene(dx, dy, time)
      return true
    }
    if (!this.canWalk) { this.player.setVelocity(0); return true }
    if (dx || dy) this.stand()
    return false
  }

  /** A unit vector pedals at full speed. Shorter vectors let a cutscene brake. */
  driveForScene(dx: number, dy: number, time: number) {
    if (this.phase !== 'ride') return
    if (!dx && !dy) {
      this.player.setVelocity(0)
      this.pose.anims.stop()
      return
    }
    if (!this.pedalled) this.framing.setFocus(this.player)
    this.pedalled = true
    if (dx) this.right = dx > 0
    this.direction.set(dx, dy).limit(1).scale(142)
    this.player.setVelocity(this.direction.x, this.direction.y)
    this.performance.play('ride', this.right)
    if (time - this.lastChain > 410) {
      this.chain?.play()
      this.lastChain = time
    }
  }

  postUpdate() {
    if (this.phase === 'ride') {
      this.cycle.setPosition(this.player.x,this.player.y).setDepth(this.player.y)
      this.wheelShadow.setPosition(this.player.x,this.player.y)
      this.pose.setPosition(this.player.x,this.player.y).setDepth(this.player.y)
      this.shade(this.pose)
    }
    this.refresh()
  }

  private refresh() {
    let hint = ''
    let label = ''
    if (this.travel.inputLocked()) {
      if (this.hint.textContent) this.hint.textContent = ''
      this.label.setVisible(false)
      return
    }
    if (this.bags.opened) hint = this.panel.hidden ? '' : 'Esc 合上包'
    else switch (this.phase) {
      case 'ready': hint = 'Enter 开始'; break
      case 'pocket': hint = 'B 打开随身背包'; break
      case 'pannier':
        hint = this.nearBag ? 'B 随身包 · E 自行车侧包' : '走到自行车后轮的侧包旁'
        if (this.nearBag) label = 'E 查看侧包'
        break
      case 'mount':
        hint = this.nearSeat ? 'F 上车 · B 随身包 · E 侧包' : '走到车座旁上车'
        if (this.nearSeat) label = 'F 上车'
        break
      case 'ride':
        if (!this.pedalled) hint = '按方向键踩下第一脚'
        else if (this.canPark) hint = 'F 停车下车'
        else hint = this.travel.openingRoom ? '沿土路向右骑行' : '沿道路骑行'
        break
      case 'parked': hint = this.nearSeat ? 'F 再上车 · B 随身包 · E 侧包' : 'B 随身包'; break
    }
    if (hint !== this.hint.textContent) this.hint.textContent = hint
    this.label.setVisible(!!label)
    if (label !== this.label.text) this.label.setText(label)
    if (label) this.label.setPosition(this.cycle.x + (this.phase === 'pannier' ? (this.right ? -13 : 13) : 0),this.cycle.y-36)
  }

  destroy() {
    this.scene.input?.keyboard?.off('keydown',this.key,this)
    this.leaves?.destroy()
    this.chain?.destroy()
    this.ui.remove()
    this.hint.textContent = ''
  }
}
