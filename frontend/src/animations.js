// Decorative layers never own application data or intercept events.
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const mouse = matchMedia('(hover: hover) and (pointer: fine) and (not (any-pointer: coarse))')
const root = document.getElementById('root')
function layer(name, parent = document.body) {
  const node = document.createElement('span')
  node.className = 'motion-' + name
  node.setAttribute('aria-hidden', 'true')
  return parent.appendChild(node)
}

// 1. Duplicate only the icon geometry inside its existing viewBox.
function relay(svg) {
  if (svg.querySelector('[data-copy]')) return
  for (const path of [...svg.children]) {
    const copy = path.cloneNode(true)
    copy.dataset.copy = ''
    copy.setAttribute('aria-hidden', 'true')
    svg.append(copy)
  }
}

// 2. Place a temporary, hidden-from-AT copy over the original text node.
function roll(button) {
  if (reduced.matches) return
  if (button.hasAttribute('data-rolling')) {
    button.querySelector('.motion-layer')?.getAnimations({subtree:true}).forEach(a=>{if(a.playbackRate<0)a.reverse()})
    return
  }
  const text = [...button.childNodes].find(n => n.nodeType === 3 && n.data.trim())
  if (!text) return
  const range = document.createRange()
  range.selectNodeContents(text)
  const box = button.getBoundingClientRect(), label = range.getBoundingClientRect()
  const overlay = layer('layer', button)
  overlay.style.left = label.left - box.left - button.clientLeft + 'px'
  overlay.style.top = '50%'
  overlay.style.transform = 'translateY(-50%)'
  ;[...text.data].forEach((letter, i) => {
    const glyph = document.createElement('span')
    glyph.textContent = letter
    glyph.style.setProperty('--lag', Math.min(i * 7, 120) + 'ms')
    overlay.append(glyph)
  })
  button.dataset.rolling = ''
}
function endRoll(el) {
  const node=el.querySelector('.motion-layer')
  const animations=node?.getAnimations({subtree:true})||[]
  if(!reduced.matches && !el.disabled && animations.length && el.dataset.anim==='roll'){
    animations.forEach(a=>{if(a.playbackRate>0)a.reverse()})
    Promise.allSettled(animations.map(a=>a.finished)).then(()=>{
      if(animations.every(a=>a.playbackRate<0 && a.playState==='finished')) {
        node.remove()
        delete el.dataset.rolling
      }
    })
  } else {node?.remove();delete el.dataset.rolling}
}

// 4 and 10. SVG lines share normalized path lengths.
function line(shape) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('class','motion-line')
  svg.setAttribute('aria-hidden','true')
  svg.innerHTML = shape
  return svg
}
const traces = new Map()
function trace(el) {
  if (traces.has(el) || el.disabled) return
  const box = el.getBoundingClientRect()
  const svg = line('<rect pathLength="1" width="100%" height="100%"/>')
  svg.firstChild.setAttribute('rx',parseFloat(getComputedStyle(el).borderRadius) || 0)
  Object.assign(svg.style,{left:box.left+'px',top:box.top+'px',width:box.width+'px',height:box.height+'px'})
  traces.set(el,svg)
  document.body.append(svg)
  // The native focus outline stays visible after the decorative trace.
  setTimeout(() => { if (traces.get(el) === svg) clearTrace(el) }, 650)
}
function clearTrace(el) {
  traces.get(el)?.remove()
  traces.delete(el)
}
function clearLines() { traces.forEach((_,el) => clearTrace(el)) }
window.addEventListener('scroll',clearLines,true)
window.addEventListener('resize',clearLines)
function sectionLink(el) {
  const active = el.hash === location.hash
  el.dataset.anim = active ? 'pen' : 'roll'
  if (!active) {
    el.removeAttribute('aria-current')
    el.querySelector('.motion-line')?.remove()
  } else if (!el.querySelector('.motion-line')) {
    endRoll(el)
    el.setAttribute('aria-current','location')
    const svg = line('<path pathLength="1" d="M1 5 Q26 0 48 3 T99 2"/>')
    svg.setAttribute('viewBox','0 0 100 7')
    svg.setAttribute('preserveAspectRatio','none')
    el.append(svg)
  }
}
window.addEventListener('hashchange',()=>root.querySelectorAll('[data-section]').forEach(sectionLink))

// 5. One delegated set of listeners for current and future cards and fields.
function enter(e) {
  const el = e.target.closest('[data-anim]')
  if (!el || el.disabled || el.contains(e.relatedTarget)) return
  if (el.dataset.anim === 'roll') roll(el)
  if (el.dataset.anim === 'trace') trace(el)
}
function leave(e) {
  const el = e.target.closest('[data-anim]')
  if (!el || el.contains(e.relatedTarget)) return
  if (el.hasAttribute('data-rolling')) endRoll(el)
  clearTrace(el)
  if (el.dataset.anim === 'tilt') {
    delete el.dataset.lift
    el.style.removeProperty('--rx')
    el.style.removeProperty('--ry')
  }
}
root.addEventListener('pointerover',enter)
root.addEventListener('pointerout',leave)
root.addEventListener('focusin',enter)
root.addEventListener('focusout',leave)
root.addEventListener('pointerdown',e => {
  if (e.target.matches('input,textarea,select')) trace(e.target)
})

// 7. The caller resolves the state in its existing try/catch.
// Successful dialogs unmount immediately, so keep confirmation outside React.
let notice
export function submission(source, hasToast=false) {
  const button = source.matches('form') ? source.querySelector('[type=submit]') : source
  if (!button) return () => {}
  notice?.remove()
  clearTimeout(button.motionReset)
  button.dataset.state = 'busy'
  button.setAttribute('aria-busy','true')
  return success => {
    button.removeAttribute('aria-busy')
    button.dataset.state = success ? 'done' : 'error'
    const msg = document.createElement('div')
    msg.className = 'motion-message'
    msg.setAttribute('role','status')
    msg.textContent = success ? '\u2713 Done' : 'Unable to complete action'
    notice?.remove()
    if(!hasToast || !success) notice = document.body.appendChild(msg)
    button.motionReset = setTimeout(() => {
      delete button.dataset.state
      msg.remove()
    },2000)
  }
}

// 8. Measure the old and new controls after React changes the selection.
const hooks = '[data-section],[data-anim=roll],[data-anim=hop],[data-anim=relay] svg,input,select,textarea'
function setup(el) {
  if (el.matches('input,select,textarea')) el.dataset.anim = 'trace'
  if (el.matches('svg')) relay(el)
  if (el.dataset.anim === 'hop') select(el)
  if (el.dataset.anim === 'roll' && !el.hasAttribute('aria-label')) el.setAttribute('aria-label',el.textContent.trim())
  if (el.hasAttribute('data-section')) sectionLink(el)
}
new MutationObserver(changes => {
  for (const change of changes) {
    const el = change.target
    if (change.type === 'attributes') {
      if (el.dataset.anim === 'hop') select(el)
      if (el.disabled && el.hasAttribute('data-rolling')) endRoll(el)
      continue
    }
    for (const node of change.addedNodes) {
      if (node.nodeType !== 1) continue
      if (node.matches(hooks)) setup(node)
      node.querySelectorAll(hooks).forEach(setup)
    }
  }
  traces.forEach((_,el) => { if (!el.isConnected) clearTrace(el) })
}).observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-current','aria-pressed','disabled']})
root.querySelectorAll(hooks).forEach(setup)

function move(e) {
  if (e.pointerType !== 'mouse' || e.target.closest('input,textarea,select,[contenteditable=true]')) return hideCursor()
  cursor ??= layer('cursor')
  cursor.style.transform='translate3d('+e.clientX+'px,'+e.clientY+'px,0)'
  cursor.toggleAttribute('data-over',!!e.target.closest('button:enabled,a,.kpi,[data-anim=tilt]'))
  const card = e.target.closest('[data-anim=tilt]')
  if (card) {
    const b = card.getBoundingClientRect()
    const degrees = n => Math.max(-5,Math.min(5,n*8))+'deg'
    card.dataset.lift = ''
    card.style.setProperty('--rx',degrees(.5-(e.clientY-b.top)/b.height))
    card.style.setProperty('--ry',degrees((e.clientX-b.left)/b.width-.5))
  }
}
function configure() {
  resetMotion()
  document.removeEventListener('pointermove',track)
  if (mouse.matches && !reduced.matches && !navigator.maxTouchPoints)
    document.addEventListener('pointermove',track,{passive:true})
  root.querySelectorAll('[data-rolling]').forEach(endRoll)
  root.querySelectorAll('[data-lift]').forEach(el => delete el.dataset.lift)
}
document.documentElement.addEventListener('pointerleave',resetMotion)
window.addEventListener('blur',resetMotion)
mouse.addEventListener('change',configure)
reduced.addEventListener('change',configure)

// Shared motion primitives. Always take a new starting point from the rendered frame.
const timing = getComputedStyle(document.documentElement)
const ms = name => parseFloat(timing.getPropertyValue('--motion-'+name))
const ease = timing.getPropertyValue('--motion-ease').trim()
const rect = el => el.getBoundingClientRect()
function play(el,frames,duration=ms('step')) {
  el.motion?.cancel()
  if (!reduced.matches) el.motion=el.animate(frames,{duration,easing:ease})
}
function flip(el,old) {
  if (!old || reduced.matches) return
  el.motion?.cancel()
  const b=rect(el)
  play(el,[{transform:`translate(${old.left-b.left}px,${old.top-b.top}px)`},{transform:'none'}])
}

// 2. One persistent marker per group, so CSS can retarget mid-flight.
const indicators=new ResizeObserver(entries=>entries.forEach(({target})=>place(target)))
function place(group) {
  const el=group.querySelector('[data-anim=hop]')
  if(!el || !el.offsetWidth) return
  let bar=group.querySelector('.motion-marker')
  const b=rect(el), a=rect(group), tab=group.role==='tablist'
  const x=b.left-a.left+group.scrollLeft-group.clientLeft
  const y=b.top-a.top+group.scrollTop-group.clientTop+(tab?b.height-3:0)
  if (!bar) {
    bar=layer('marker',group)
    indicators.observe(group)
  }
  bar.style.setProperty('--marker-height',b.height+'px')
  bar.style.transform=`translate(${x}px,${y}px) scaleX(${tab?b.width:1})`
}
const selected=new WeakMap()
function select(el) {
  const group=el.closest('[data-selection]')
  if (!group) return
  const prev=selected.get(group)
  selected.set(group,el)
  place(group)
  if (prev && prev!==el && el.role==='tab') {
    const panel=document.getElementById(el.getAttribute('aria-controls'))
    if(panel) slide(panel,prev.compareDocumentPosition(el)&4?1:-1)
  }
}
root.addEventListener('keydown',e=>{
  const tab=e.target.closest('[role=tab]')
  if (!tab) return
  const tabs=[...tab.parentElement.querySelectorAll('[role=tab]:enabled')]
  const i=tabs.indexOf(tab), n=tabs.length
  const j={ArrowRight:i+1,ArrowLeft:i-1,Home:0,End:n-1}[e.key]
  if(j==null) return
  e.preventDefault()
  const next=tabs[(j+n)%n]
  next.focus()
  next.click()
})

// 3. Keep React's exact final text accessible. Only the visual overlay counts.
const counts=new WeakMap()
const visible=new IntersectionObserver(entries=>{
  for(const {target,isIntersecting} of entries){
    if (!target.isConnected) {visible.unobserve(target);continue}
    if(isIntersecting) {visible.unobserve(target);count(target)}
  }
})
function count(el) {
  const text=el.textContent
  const match=text.match(/-?\d[\d,]*(?:\.\d+)?/)
  const prev=counts.get(el)
  if(prev?.text===text) return
  if(prev) cancelAnimationFrame(prev.id)
  delete el.dataset.frame
  if(!match) {counts.delete(el);return}
  const end=Number(match[0].replaceAll(',','')), start=prev?.value??0
  const state={text,value:start}
  counts.set(el,state)
  const places=match[0].split('.')[1]?.length||0
  const fmt=new Intl.NumberFormat('en-US',{minimumFractionDigits:places,maximumFractionDigits:places})
  const now=performance.now()
  function tick(t) {
    const k=Math.max(0,(t-now)/ms('count'))
    if(reduced.matches || !el.isConnected || k>=1 || end===start){
      state.value=end
      delete el.dataset.frame
      return
    }
    state.value=end+(start-end)*(1-k)**3
    el.dataset.frame=text.replace(match[0],fmt.format(state.value))
    state.id=requestAnimationFrame(tick)
  }
  tick(now)
}

// 4. Grid rows handle intrinsic content height and reverse from the current size.
root.addEventListener('click',e=>{
  const button=e.target.closest('[data-expand]')
  if(!button) return
  const open=button.getAttribute('aria-expanded')!=='true'
  button.setAttribute('aria-expanded',open)
  button.nextElementSibling.setAttribute('aria-hidden',!open)
})

// 5 + 6. Share a single pointer frame with tilt.
let lit, pointerFrame, lastPointer
function effects(e) {
  const spot=e.target.closest('[data-anim=spot]')
  if(lit!==spot) lit?.removeAttribute('data-lit')
  lit=spot
  if(spot) {
    const b=rect(spot)
    spot.dataset.lit=''
    spot.style.setProperty('--mx',e.clientX-b.left+'px')
    spot.style.setProperty('--my',e.clientY-b.top+'px')
  }
  const pulls=[...root.querySelectorAll('[data-anim=magnetic]:enabled')].map(el=>[el,rect(el)])
  for(const [el,b] of pulls){
    const dx=e.clientX-b.left-b.width/2, dy=e.clientY-b.top-b.height/2
    const gap=Math.hypot(Math.max(0,Math.abs(dx)-b.width/2),Math.max(0,Math.abs(dy)-b.height/2))
    const weight=8*Math.max(0,1-gap/80)/Math.max(50,Math.hypot(dx,dy))
    el.style.setProperty('--pull-x',dx*weight+'px')
    el.style.setProperty('--pull-y',dy*weight+'px')
  }
}
function track(e) {
  lastPointer=e
  if(!pointerFrame) pointerFrame=requestAnimationFrame(()=>{
    pointerFrame=0
    effects(lastPointer)
    move(lastPointer)
  })
}
let cursor
function hideCursor(){cursor?.remove();cursor=null}
function resetMotion(){
  hideCursor()
  cancelAnimationFrame(pointerFrame)
  pointerFrame=0
  lit?.removeAttribute('data-lit')
  root.querySelectorAll('[data-anim=magnetic]').forEach(el=>{
    el.style.removeProperty('--pull-x')
    el.style.removeProperty('--pull-y')
  })
}

// 8. Fixed overlay avoids resizing the row or being clipped by the table.
const tip=layer('tip')
function hideTip(){tip.removeAttribute('data-open')}
function showTip(e){
  const btn=e.target.closest('[data-anim=expand]:enabled')
  if(!btn || !mouse.matches || navigator.maxTouchPoints || btn.contains(e.relatedTarget)) return
  tip.textContent=btn.getAttribute('aria-label')
  const b=rect(btn)
  tip.style.left=Math.max(4,b.left-tip.offsetWidth-4)+'px'
  tip.style.top=b.top+(b.height-tip.offsetHeight)/2+'px'
  tip.dataset.open=''
}
for(const event of ['pointerover','focusin']) root.addEventListener(event,showTip)
for(const event of ['pointerout','focusout','click']) root.addEventListener(event,e=>{
  if(!e.target.closest('[data-anim=expand]')?.contains(e.relatedTarget)) hideTip()
})
window.addEventListener('scroll',hideTip,true)

// 9. Visual navigation only. React has already committed the new page.
let direction=1, transition
const trail=[]
root.addEventListener('click',e=>{
  const item=e.target.closest('nav button')
  const current=item?.closest('[data-selection]')?.querySelector('[aria-current]')
  if(current) direction=current.compareDocumentPosition(item)&4?1:-1
},true)
window.addEventListener('popstate',()=>{direction=trail.at(-2)===location.pathname?-1:1})
function slide(el,dir){
  if(reduced.matches) return
  const from=el.motion?.playState==='running'?getComputedStyle(el).transform:`translateX(${dir*22}px)`
  play(el,[{transform:from,opacity:el.motion?.playState==='running'?getComputedStyle(el).opacity:.55},{transform:'none',opacity:1}],ms('page'))
}
function navigate(el) {
  const dir=direction
  direction=1
  if(trail.at(-2)===location.pathname) trail.pop()
  else trail.push(location.pathname)
  hideTip()
  if(pending && !pending.grid.isConnected) commit()
  transition?.skipTransition()
  if(!document.startViewTransition || reduced.matches || el.motion?.playState==='running') return slide(el,dir)
  // Scope snapshots to the content so controls and navigation stay interactive.
  el.style.viewTransitionName='workspace'
  document.documentElement.style.setProperty('--travel',dir*22+'px')
  const t=transition=document.startViewTransition(()=>{})
  t.finished.finally(()=>{if(transition===t) el.style.viewTransitionName='' })
}

// Animate only live rows. Detached copies lose table sizing and scroll clipping.
const tables=new WeakMap()
function rows(body) {
  if(body.rows.length>50 || reduced.matches) {tables.delete(body);return}
  const items=[...body.rows].filter(r=>r.hasAttribute('data-row'))
  if(!items.length && /loading/i.test(body.textContent)) return
  const old=tables.get(body), next=new Map()
  for(const row of items){
    const box=rect(row)
    if(box.bottom<0 || box.top>innerHeight)continue
    const id=row.dataset.row
    const snap={top:row.offsetTop}
    next.set(id,snap)
    if(!old) continue
    const before=old.get(id)
    const delta=before?before.top-snap.top:6
    if(delta || !before) {
      const y=delta+(row.motion?.playState==='running'?new DOMMatrix(getComputedStyle(row).transform).m42:0)
      play(row,[{transform:'translateY('+y+'px)',opacity:before?1:0},{transform:'none',opacity:1}])
    }
  }
  tables.set(body,next)
}

// 11 + 13. Dashboard preferences only. No server or business actions.
let pending,drag
const cards=grid=>[...grid.children].filter(c=>c.matches('section,.kpi')).sort((a,b)=>a.style.order-b.style.order)
const keyFor=grid=>'capstone.widgets.'+grid.dataset.widgets
function button(label,text,fn) {
  const b=document.createElement('button')
  b.type='button'
  b.setAttribute('aria-label',label)
  b.textContent=text
  b.onclick=fn
  return b
}
function persist(grid) {
  try {
    const list=cards(grid)
    localStorage.setItem(keyFor(grid),JSON.stringify({
      order:list.map(c=>c.dataset.widget),
      hidden:list.filter(c=>c.hidden && c!==pending?.card).map(c=>c.dataset.widget)
    }))
    return true
  } catch {
    const error=layer('message')
    error.removeAttribute('aria-hidden')
    error.setAttribute('role','alert')
    error.textContent='Could not save dashboard preferences.'
    setTimeout(()=>error.remove(),3500)
    return false
  }
}
function arrange(grid,change) {
  const before=new Map(cards(grid).filter(c=>!c.hidden).map(c=>[c,rect(c)]))
  change()
  grid.querySelector('.widget-reset').hidden=!cards(grid).some(c=>c.hidden)
  for(const c of cards(grid)) if(!c.hidden && c!==drag?.card) flip(c,before.get(c))
}
function commit(undo=false) {
  if(!pending)return
  const {grid,card,toast,timer}=pending
  pending=null
  clearTimeout(timer)
  toast.remove()
  if(undo || !persist(grid)){
    arrange(grid,()=>{card.hidden=false})
    play(card,[{opacity:0,transform:'scale(.94)'},{opacity:1,transform:'none'}])
    card.querySelector('[data-grip]').focus({preventScroll:true})
  }
}
function dismiss(grid,card) {
  commit()
  const b=rect(card)
  if(!reduced.matches){
    const ghost=card.cloneNode(true)
    ghost.inert=true
    ghost.classList.add('motion-ghost')
    Object.assign(ghost.style,{top:b.top+'px',left:b.left+'px',width:b.width+'px',height:b.height+'px'})
    document.body.append(ghost)
    play(ghost,[{opacity:1,transform:'scaleY(1)'},{opacity:0,transform:'scaleY(0)'}])
    ghost.motion.finished.then(()=>ghost.remove(),()=>ghost.remove())
  }
  arrange(grid,()=>{card.hidden=true})
  const toast=document.createElement('div')
  toast.className='widget-undo'
  toast.setAttribute('role','status')
  toast.textContent='Card hidden'
  const undo=button('Undo','Undo',()=>commit(true))
  toast.append(undo)
  document.body.append(toast)
  undo.focus({preventScroll:true})
  pending={card,grid,toast,timer:setTimeout(()=>commit(),ms('undo')*1000)}
}
window.addEventListener('pagehide',()=>commit())
function widgets(grid) {
  if(grid.querySelector('.widget-reset') || !cards(grid).length)return
  let pref
  try {pref=JSON.parse(localStorage.getItem(keyFor(grid)))} catch { /* Private browsing */ }
  const reset=button('Show all cards','Show all cards',()=>{
    commit(true)
    arrange(grid,()=>cards(grid).forEach(c=>{c.hidden=false}))
    persist(grid)
  })
  reset.className='widget-reset'
  reset.hidden=true
  grid.append(reset)
  cards(grid).forEach((card,i)=>{
    const name=card.querySelector('p,span')?.textContent.trim()||String(i)
    card.dataset.widget=name
    const pos=pref?.order?.indexOf(name)??-1
    card.style.order=pos<0?i:pos
    card.hidden=!!pref?.hidden?.includes(name)
    if(card.hidden) reset.hidden=false
    const tools=document.createElement('div')
    tools.className='widget-tools'
    const grip=button('Move '+name+' with arrow keys','Move')
    grip.dataset.grip=''
    grip.title='Drag or use arrow keys'
    tools.append(grip,button('Hide '+name,'Hide',()=>dismiss(grid,card)))
    card.append(tools)
    grip.onkeydown=e=>{
      const step={ArrowUp:-1,ArrowLeft:-1,ArrowDown:1,ArrowRight:1}[e.key]
      if(!step)return
      e.preventDefault()
      const list=cards(grid).filter(c=>!c.hidden)
      const other=list[list.indexOf(card)+step]
      if(other){reorder(grid,card,other);persist(grid)}
    }
    grip.onpointerdown=e=>{
      if(drag || !e.isPrimary || e.button!==0)return
      grip.setPointerCapture(e.pointerId)
      const box=rect(card)
      const gap=layer('gap')
      const slots=cards(grid).filter(c=>!c.hidden).map(rect)
      drag={card,grid,box,gap,slots,x:e.clientX,y:e.clientY,id:e.pointerId}
      card.dataset.drag=''
      Object.assign(gap.style,{width:box.width+'px',height:box.height+'px',left:box.left+'px',top:box.top+'px'})
    }
    grip.onpointermove=e=>{
      if(drag?.card!==card || drag.id!==e.pointerId)return
      const {box,x,y,gap}=drag
      // Target the original slots, not a moving neighbor passing under the pointer.
      const index=drag.slots.findIndex(b=>e.clientX>=b.left && e.clientX<=b.right && e.clientY>=b.top && e.clientY<=b.bottom)
      const other=cards(grid).filter(c=>!c.hidden)[index]
      if(other && other!==card) reorder(grid,card,other)
      card.style.translate='none'
      const slot=rect(card)
      gap.style.left=slot.left+'px'
      gap.style.top=slot.top+'px'
      card.style.translate=`${box.left+e.clientX-x-slot.left}px ${box.top+e.clientY-y-slot.top}px`
    }
    grip.onlostpointercapture=()=>{
      if(drag?.card!==card)return
      const box=rect(card)
      drag.gap.remove()
      drag=null
      delete card.dataset.drag
      card.style.translate=''
      flip(card,box)
      persist(grid)
    }
  })
}
function reorder(grid,card,other){
  const list=cards(grid), index=list.indexOf(other)
  list.splice(list.indexOf(card),1)
  list.splice(index,0,card)
  arrange(grid,()=>list.forEach((c,i)=>{c.style.order=i}))
}

// Observe only the changed subtrees. Count text updates never replace React nodes.
const enhancements='[data-count],[data-widgets],tbody,[data-screen]'
function enhance(el) {
  if(el.matches('[data-count]'))visible.observe(el)
  if(el.matches('[data-widgets]'))widgets(el)
  if(el.matches('tbody'))rows(el)
  if(el.matches('[data-screen]'))navigate(el)
}
new MutationObserver(changes=>{
  const dirty=new Set()
  for(const change of changes) {
    const el=change.target.nodeType===3?change.target.parentElement:change.target
    if(!el?.isConnected)continue
    if(change.type==='attributes'){
      if(change.attributeName==='data-screen')navigate(el)
      if(change.attributeName==='data-widgets' && el.hasAttribute('data-widgets'))widgets(el)
      if(el.getAttribute('aria-selected')==='true')select(el)
      if(el.dataset.anim==='hop' && change.attributeName==='aria-current')select(el)
      if(el.closest('tbody'))dirty.add(el.closest('tbody'))
      continue
    }
    if(el.hasAttribute('data-widgets'))widgets(el)
    const value=el.closest('[data-count]')
    if(value && counts.has(value))count(value)
    const body=el.closest('tbody')
    if(body)dirty.add(body)
    for(const node of change.addedNodes){
      if(node.nodeType!==1)continue
      if(node.matches(enhancements))enhance(node)
      node.querySelectorAll(enhancements).forEach(enhance)
    }
  }
  dirty.forEach(rows)
  if(pending && !pending.grid.isConnected)commit()
}).observe(root,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['aria-selected','data-row','data-screen','data-widgets']})
root.querySelectorAll(enhancements).forEach(enhance)

configure()
