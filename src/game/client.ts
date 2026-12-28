import type {GameId} from '../config/games'
import type {ItemId} from '../config/items'
import {Casino, gameTime, type Mode, type Shared} from '../core/casino'
import {RULES} from '../games/registry'
import type {RosterEntry} from '../net/protocol'
import {Session, type CloseReason, type SessionState} from '../net/session'
import type {Connect, RoomConfig} from '../net/transport'
import {startTicker} from './ticker'

/** 加入者送給房主的請求 */
type Ask =
  | {t: 'a'; g: GameId; a: object}
  | {t: 'sit'; g: GameId | null}
  | {t: 'ready'}
  | {t: 'pause'}
  | {t: 'buy'; id: ItemId; pay: 'tickets' | 'chips'}
  | {t: 'use'; id: ItemId}
  | {t: 'start'; mode: Mode}

export interface ClientEvents {
  onState(state: SessionState, reason?: CloseReason): void
  onRoster(players: RosterEntry[]): void
  onShared(s: Shared): void
  onError(text: string): void
  onMove(slot: number, x: number, y: number): void
  onEmote(slot: number, index: number): void
  onStranger(): void
}

/** 把連線與莊家接起來；房主自己的動作也走同一條路。 */
export class Client {
  readonly session: Session
  readonly casino: Casino | null
  shared: Shared | null = null
  readonly tables = new Map<GameId, unknown>()
  /** 房主時鐘減去自己的時鐘 */
  private offset: number | null = null
  private stopTicker = () => {}

  constructor(isHost: boolean, config: RoomConfig, name: string, cid: string, connect: Connect, private events: ClientEvents) {
    this.casino = isHost ? new Casino({games: RULES}) : null
    this.session = new Session(isHost, config, cid, connect, {
      onState: (s, r) => {
        if (s === 'closed') this.stopTicker()
        events.onState(s, r)
      },
      onRoster: players => {
        if (this.casino) {
          for (const p of this.casino.s.players) if (p.on && !players.some(r => r.slot === p.slot)) this.casino.leave(p.slot)
          this.flush()
        }
        events.onRoster(players)
      },
      onSeated: (slot, peer, id) => {
        this.casino!.join(slot, this.session.roster.find(r => r.slot === slot)?.name ?? '', id)
        this.sendAll(peer)
        this.flush()
      },
      admits: id => this.casino!.admits(id),
      onStranger: () => events.onStranger(),
      onMessage: (m, peer) => this.message(m, peer)
    }, name)
    if (this.casino) {
      this.casino.join(0, this.session.roster[0].name, cid)
      this.stopTicker = startTicker(100, () => {
        this.casino!.tick()
        this.flush()
      })
    }
  }

  get slot() {
    return this.session.slot
  }
  /** 現在的遊戲時間：以房主時鐘為準，扣掉暫停 */
  get now() {
    const wall = Date.now() + (this.offset ?? 0)
    return this.shared ? gameTime(this.shared, wall) : wall
  }

  act(g: GameId, a: object) {
    this.ask({t: 'a', g, a})
  }
  sit(g: GameId | null) {
    this.ask({t: 'sit', g})
  }
  ready() {
    this.ask({t: 'ready'})
  }
  pause() {
    this.ask({t: 'pause'})
  }
  buy(id: ItemId, pay: 'tickets' | 'chips') {
    this.ask({t: 'buy', id, pay})
  }
  use(id: ItemId) {
    this.ask({t: 'use', id})
  }
  start(mode: Mode) {
    this.ask({t: 'start', mode})
  }
  move(x: number, y: number) {
    this.session.send({t: 'p', x: Math.round(x), y: Math.round(y)})
  }
  emote(i: number) {
    this.session.send({t: 'e', i})
  }

  private ask(m: Ask) {
    if (!this.casino) return this.session.sendToHost(m)
    const error = this.handle(0, m)
    if (error) this.events.onError(error)
    this.flush()
  }

  /** 房主端：處理某位玩家的請求。 */
  private handle(slot: number, m: {t: string; [k: string]: any}): string | null {
    const c = this.casino!
    switch (m.t) {
      case 'a':
        return c.act(slot, m.g, m.a)
      case 'sit':
        c.sit(slot, m.g)
        return null
      case 'ready':
        return c.toggleReady(slot)
      case 'pause':
        return slot === 0 ? c.pause() : '只有房主能暫停'
      case 'buy':
        return c.buy(slot, m.id, m.pay)
      case 'use':
        return c.use(slot, m.id)
      case 'start':
        return slot === 0 ? c.start(m.mode) : '只有房主能開始'
    }
    return null
  }

  private message(m: {t: string; [k: string]: any}, peer: string) {
    const slot = this.session.slotOf(peer)
    if (slot === undefined) return
    if (m.t === 'p') return this.events.onMove(slot, Number(m.x) || 0, Number(m.y) || 0)
    if (m.t === 'e') return this.events.onEmote(slot, Number(m.i) || 0)
    if (this.casino) {
      const error = this.handle(slot, m)
      if (error) this.session.send({t: 'err', m: error}, peer)
      return this.flush()
    }
    if (peer !== this.session.hostPeer) return
    if (typeof m.now === 'number') {
      // 取看過最大的差值，等於延遲最短的那一次，最接近真正的時差
      const d = m.now - Date.now()
      this.offset = this.offset === null ? d : Math.max(d, this.offset)
    }
    if (m.t === 's') this.setShared(m.s)
    else if (m.t === 'g') this.tables.set(m.g, m.v)
    else if (m.t === 'err') this.events.onError(String(m.m))
  }

  private setShared(s: Shared) {
    this.shared = s
    this.events.onShared(s)
  }

  private flush() {
    const c = this.casino!
    const {shared, games} = c.take()
    // 校時用真正的時鐘，不能用會停住的遊戲時間
    const now = Date.now()
    for (const g of games) {
      // 複製一份，畫面拿到的才不會被莊家後續改動
      const v = structuredClone(c.view(g))
      this.tables.set(g, v)
      this.session.send({t: 'g', g, v, now})
    }
    if (!shared) return
    const s = structuredClone(c.s)
    this.session.send({t: 's', s, now})
    this.setShared(s)
  }

  /** 有人入座時補傳全部狀態。 */
  private sendAll(peer: string) {
    const c = this.casino!
    this.session.send({t: 's', s: c.s, now: Date.now()}, peer)
    for (const g of c.games) this.session.send({t: 'g', g, v: c.view(g), now: Date.now()}, peer)
  }

  leave() {
    this.stopTicker()
    this.session.leave()
  }
}
