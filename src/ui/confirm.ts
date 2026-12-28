import {h} from './dom'

/** 賭場風格的確認視窗；同時只會有一個。Esc 等於取消。 */
export class Confirm {
  private title = h('h2', {id: 'ask-title'})
  private body = h('p', {id: 'ask-body'})
  private ok = h('button', {type: 'button', class: 'allin', onClick: () => this.finish(true)})
  private no = h('button', {type: 'button', class: 'primary', onClick: () => this.finish(false)})
  readonly root = h('dialog', {id: 'ask', class: 'card', 'aria-labelledby': 'ask-title', 'aria-describedby': 'ask-body'},
    this.title, this.body, h('div', {class: 'buttons'}, this.no, this.ok))
  private yes = () => {}

  constructor() {
    this.root.addEventListener('cancel', e => {
      e.preventDefault()
      this.finish(false)
    })
  }

  get isOpen() {
    return this.root.open
  }

  ask(q: {title: string; body: string; ok: string; no: string}, yes: () => void) {
    this.title.textContent = q.title
    this.body.textContent = q.body
    this.ok.textContent = q.ok
    this.no.textContent = q.no
    this.yes = yes
    if (!this.root.open) this.root.showModal()
    this.no.focus()
  }

  close() {
    if (this.root.open) this.root.close()
    this.yes = () => {}
  }

  private finish(sure: boolean) {
    const {yes} = this
    this.close()
    if (sure) yes()
  }
}
