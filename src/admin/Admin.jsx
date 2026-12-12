// The owner's back office at /admin. It only draws what the server hands over: the password is
// checked there on every call (api/admin.js), so nothing private ships in this file.
import { useCallback, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/fraunces/600.css'
import '@fontsource/instrument-sans/400.css'
import '@fontsource/instrument-sans/600.css'
import StampArt from '../album/StampArt'
import { SLOTS } from '../album/stamps'
import { DAYS } from '../lib/days'
import './admin.css'

const KEY = 'twelve-days-admin'
const SAY = {
  wrong_password: 'That password isn\'t right.',
  admin_off: 'The back office is switched off: ADMIN_PASSWORD (16 characters or more) isn\'t set on the server.',
  validation_failed: 'The server didn\'t accept that. Check what you typed.',
}
async function call(body, { query = '', method = 'POST' } = {}) {
  const pic = body instanceof Blob
  const r = await fetch('/api/admin' + query, { method, body: pic ? body : JSON.stringify(body),
    headers: { 'x-admin-key': localStorage.getItem(KEY) || '', 'content-type': pic ? 'image/jpeg' : 'application/json' } }).catch(() => null)
  const data = await r?.json().catch(() => null)
  if (r?.ok && data) return data
  const code = data?.error?.code
  throw Object.assign(new Error(SAY[code] || 'The server hit a snag. Try again in a moment.'), { code })
}
const when = (t) => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

// any picture, cropped to fill w x h, as a JPEG small enough to send
async function shrink(file, w, h) {
  const img = await createImageBitmap(file), k = Math.max(w / img.width, h / img.height)
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = c.getContext('2d')
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, h)
  x.drawImage(img, (w - img.width * k) / 2, (h - img.height * k) / 2, img.width * k, img.height * k)
  for (const q of [0.88, 0.75, 0.6]) {
    const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', q))
    if (b.size < 3.9e6) return b
  }
  throw new Error('That picture is too detailed to send. Try a simpler or smaller one.')
}

// one button that runs something, shows it's busy, and says if it went wrong
function Act({ run, children, sure, className = '', disabled }) {
  const [busy, setBusy] = useState(false)
  const go = async () => {
    if (sure && !confirm(sure)) return
    setBusy(true)
    try { await run() } catch (e) { alert(e.message) } finally { setBusy(false) }
  }
  return <button className={className} disabled={busy || disabled} onClick={go}>{busy ? 'One moment…' : children}</button>
}
function Picture({ kind, id, size, onDone }) {
  const [state, setState] = useState('')
  const pick = async (e) => {
    const f = e.target.files[0]
    e.target.value = ''
    if (!f) return
    setState('Sending…')
    try { await call(await shrink(f, ...size), { method: 'PUT', query: `?kind=${kind}&id=${id}` }); await onDone(); setState('') } catch (err) { setState(err.message) }
  }
  return <><label className="btn">{state === 'Sending…' ? state : 'Upload picture'}<input type="file" accept="image/*" onChange={pick} /></label>
    {state && state !== 'Sending…' && <span className="err" role="alert">{state}</span>}</>
}
// loads once, again on demand
function useLoad(body) {
  const [data, setData] = useState(null), [err, setErr] = useState(''), key = JSON.stringify(body)
  const load = useCallback(() => call(JSON.parse(key)).then((d) => { setData(d); setErr('') }, (e) => setErr(e.message)), [key])
  useEffect(() => { load() }, [load])
  return [data, load, err && <p className="err" role="alert">{err}</p>, setData]
}

// ---------- play: a private copy of the app, and buttons that direct it ----------
function Play({ catalog }) {
  const frame = useRef(), [picked, setPicked] = useState(['day-1']), [from, setFrom] = useState(''), [phone, setPhone] = useState(innerWidth < 700), [ready, setReady] = useState(false), [take, setTake] = useState(0)
  const stage = () => frame.current?.contentWindow?.__director
  useEffect(() => { const t = setInterval(() => setReady(!!stage()?.ready), 250); return () => clearInterval(t) }, [])
  const cue = (f) => () => { const d = stage(); if (d) { frame.current.scrollIntoView({ block: 'center', behavior: 'smooth' }); f(d) } }
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id].slice(-3)))
  const B = ({ f, children }) => <button disabled={!ready} onClick={cue(f)}>{children}</button>
  return (
    <div className="play">
      <div className={`stagebox ${phone ? 'phone' : ''}`}><iframe key={take} ref={frame} src="/?director" title="The app, for you to direct" /></div>
      <div className="cues">
        <p className="soft">Only you see this stage. Nothing here reaches visitors or the database.</p>
        <h3>Stamp reveal</h3>
        <p className="soft">Pick up to three stamps, then play.</p>
        <div className="picks">{catalog.stamps.map((s) => (
          <button key={s.id} className={picked.includes(s.id) ? 'on' : ''} aria-pressed={picked.includes(s.id)} title={s.name} aria-label={s.name} onClick={() => toggle(s.id)}><Stamp row={s} id={`p-${s.id}`} /></button>))}</div>
        <label>Gift tag (optional)<input value={from} maxLength={24} placeholder="Priya" onChange={(e) => setFrom(e.target.value)} /></label>
        <button className="main" disabled={!ready || !picked.length} onClick={cue((d) => d.unwrap(picked, from.trim() || null))}>▶ Play the reveal</button>
        <h3>Scenes</h3>
        <div className="row">
          <button onClick={() => { setReady(false); setTake((n) => n + 1) }}>Curtains (restart)</button>
          <B f={(d) => d.outside()}>Walk outside</B><B f={(d) => d.inside()}>Walk inside</B>
          <B f={(d) => d.desk(1)}>Pick up a card</B><B f={(d) => d.room()}>Put it down</B>
        </div>
        <h3>Look at</h3>
        <div className="row">{[['gallery', 'Gallery'], ['registry', 'Stamp board'], ['dispatch', 'Desk'], ['incoming', 'Mail']].map(([id, l]) => <B key={id} f={(d) => d.focus(id)}>{l}</B>)}<B f={(d) => d.focus(null)}>Step back</B></div>
        <h3>Little things</h3>
        <div className="row"><B f={(d) => d.ring()}>Ring the bell</B><B f={(d) => d.gulp()}>Post box gulp</B><B f={(d) => d.music()}>Music on/off</B></div>
        <label className="check"><input type="checkbox" checked={phone} onChange={(e) => setPhone(e.target.checked)} /> Phone-shaped stage</label>
      </div>
    </div>
  )
}

// a stamp as the app will draw it, with what's saved on the server laid over the built-in design
const slotOf = (row) => {
  const s = SLOTS.find((x) => x.id === row.id)
  return { ...s, name: row.name, short: s.short === s.name ? row.name : s.short, label: row.name === s.name ? s.label : null, face: row.art_path || s.face }
}
const Stamp = ({ row, id }) => <StampArt stamp={slotOf(row)} id={id} />

// ---------- create: stamps and day cards ----------
function StampForm({ row, reload }) {
  const guest = row.family === 'guest'
  const [f, setF] = useState({ name: row.name, artist: row.artist || '', note: row.note || '', day: row.day_n || '' })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  return (
    <div className="editor">
      <div className="big"><Stamp row={row} id={`e-${row.id}`} /></div>
      <div className="fields">
        <label>Name<input value={f.name} maxLength={40} onChange={set('name')} /></label>
        <label>Drawn by<input value={f.artist} maxLength={60} placeholder="Nobody credited" onChange={set('artist')} /></label>
        <label>Note in the stamp book<textarea value={f.note} maxLength={240} rows={3} placeholder="Using the built-in note" onChange={set('note')} /></label>
        {guest && <label>Give it to every visitor from<select value={f.day} onChange={set('day')}>
          <option value="">Not handed out yet</option>{DAYS.map((d) => <option key={d.n} value={d.n}>Day {d.n} · {d.date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</option>)}</select></label>}
        <div className="row">
          <Act className="main" run={async () => { await call({ do: 'stamp', id: row.id, name: f.name, artist: f.artist, note: f.note, ...(guest && { day: f.day ? +f.day : null }) }); await reload() }}>Save</Act>
          <Picture kind="stamp" id={row.id} size={[800, 1000]} onDone={reload} />
          {row.art_path && <Act sure="Go back to the built-in picture?" run={async () => { await call({ do: 'stamp', id: row.id, art: null }); await reload() }}>Remove picture</Act>}
        </div>
        <p className="soft">Pictures are cropped to a 4:5 upright. Changes reach visitors within a few minutes, the next time they open the site.</p>
      </div>
    </div>
  )
}
function Stamps({ catalog, reload }) {
  const [open, setOpen] = useState('guest-1'), row = catalog.stamps.find((s) => s.id === open)
  return (
    <>
      <p className="soft">To make a new stamp, pick one of the six guest spaces. Every other stamp can be renamed or redrawn.</p>
      <StampForm key={open} row={row} reload={reload} />
      {[['guest', 'Guest stamps'], ['day', 'Day stamps'], ['kind', 'Kind acts'], ['word', 'Secret words'], ['doodle', 'Doodles']].map(([fam, title]) => (
        <section key={fam}><h3>{title}</h3><div className="sheet">{catalog.stamps.filter((s) => s.family === fam).map((s) => (
          <button key={s.id} className={s.id === open ? 'on' : ''} aria-pressed={s.id === open} onClick={() => { setOpen(s.id); scrollTo({ top: 0, behavior: 'smooth' }) }}><Stamp row={s} id={`g-${s.id}`} /><span>{s.name}</span></button>))}</div></section>))}
    </>
  )
}
function Day({ row, reload }) {
  const [line, setLine] = useState(row.line), art = row.art_path || DAYS[row.n - 1].art
  return (
    <div className="day">
      {art ? <img src={art} alt={`Day ${row.n} art`} loading="lazy" /> : <div className="noart" style={{ background: row.tone }}>Day {row.n}<small>no picture yet</small></div>}
      <label>Day {row.n} · {DAYS[row.n - 1].date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}<input value={line} maxLength={60} onChange={(e) => setLine(e.target.value)} /></label>
      <div className="row">
        {line !== row.line && <Act className="main" run={async () => { await call({ do: 'day', n: row.n, line }); await reload() }}>Save</Act>}
        <Picture kind="day" id={row.n} size={[3200, 1800]} onDone={reload} />
        {/^http/.test(row.art_path) && <Act sure={`Take day ${row.n}'s picture down?`} run={async () => { await call({ do: 'day', n: row.n, art: null }); await reload() }}>Remove</Act>}
      </div>
    </div>
  )
}
const Days = ({ catalog, reload }) => (
  <><p className="soft">The picture on each day's postcard, cropped to 16:9. You can upload early: a day's picture stays hidden until that day starts.</p>
    <div className="days">{catalog.days.map((d) => <Day key={d.n + (d.art_path || '')} row={d} reload={reload} />)}</div></>)

function Secrets({ catalog }) {
  const [data, , err, setData] = useLoad({ do: 'secrets' })
  const words = catalog.stamps.filter((s) => s.family === 'word'), [stamp, setStamp] = useState(words[0].id), [phrase, setPhrase] = useState('')
  return (
    <>
      <p className="soft">Anyone who writes one of these on a card finds that stamp. Capitals and punctuation don't matter.</p>{err}
      <form className="row" onSubmit={(e) => e.preventDefault()}>
        <label>Stamp<select value={stamp} onChange={(e) => setStamp(e.target.value)}>{words.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <label>Word or phrase<input value={phrase} maxLength={60} onChange={(e) => setPhrase(e.target.value)} /></label>
        <Act className="main" disabled={phrase.trim().length < 3} run={async () => { setData(await call({ do: 'addSecret', stamp, phrase })); setPhrase('') }}>Add</Act>
      </form>
      {data && words.map((s) => { const mine = data.secrets.filter((x) => x.stamp_id === s.id); return (
        <div className="secret" key={s.id}><b>{s.name}</b>{mine.length ? mine.map((x) => (
          <span className="chip" key={x.id}>{x.phrase}<button aria-label={`Remove ${x.phrase}`} onClick={() => call({ do: 'dropSecret', id: x.id }).then(setData, (e) => alert(e.message))}>×</button></span>)) : <span className="soft">No words yet, so nobody can find it</span>}</div>) })}
    </>
  )
}

// ---------- cards: what people send ----------
function Cards({ catalog }) {
  const [status, setStatus] = useState('all'), [data, load, err] = useLoad({ do: 'cards', status })
  const name = (id) => catalog.stamps.find((s) => s.id === id)?.name || id
  const act = (b) => async () => { await call(b); await load() }
  return (
    <>
      <div className="row tabs2">{['all', 'held', 'live', 'removed', 'recalled'].map((s) => <button key={s} className={s === status ? 'on' : ''} aria-pressed={s === status} onClick={() => setStatus(s)}>{{ all: 'All', held: 'Waiting for you', live: 'Live', removed: 'Removed', recalled: 'Taken back' }[s]}</button>)}<Act run={load}>Refresh</Act></div>
      {err}{data && !data.cards.length && <p className="soft">No cards here.</p>}
      {data?.cards.map((c) => { const banned = c.profiles?.banned_at, reports = c.reports.filter((r) => !r.resolved_at); return (
        <article key={c.id} className={c.status}>
          <p className="meta"><b>{c.from_name}</b> to <b>{c.to_name || 'nobody named'}</b> · Day {c.day_n} · {when(c.posted_at)} · <span className="tag">{{ held: 'waiting for you', recalled: 'taken back' }[c.status] || c.status}</span></p>
          <p className="msg">{c.message}</p>
          <p className="soft">Stamps: {c.card_stamps.map((s) => name(s.stamp_id)).join(', ')}{c.moderation?.flagged?.length > 0 && ` · Flagged: ${c.moderation.flagged.join(', ')}`}</p>
          {reports.length > 0 && <p className="err">Reported: {reports.map((r) => r.reason + (r.note ? ` (${r.note})` : '')).join('; ')}</p>}
          <div className="row">
            {['held', 'removed'].includes(c.status) && <Act className="main" run={act({ do: 'card', id: c.id, status: 'live' })}>{c.status === 'held' ? 'Let it through' : 'Put it back'}</Act>}
            {['held', 'live'].includes(c.status) && <Act run={act({ do: 'card', id: c.id, status: 'removed' })}>Remove card</Act>}
            {banned ? <Act run={act({ do: 'ban', sender: c.sender_id, on: false })}>Unblock sender</Act>
              : <Act className="danger" sure={`Block ${c.from_name}? They can't post again and all their cards are removed. Unblocking later doesn't bring the cards back.`} run={act({ do: 'ban', sender: c.sender_id, on: true })}>Block sender</Act>}
          </div>
        </article>) })}
    </>
  )
}
function Overview() {
  const [d, load, err] = useLoad({ do: 'overview' })
  const rows = [['visitors', 'Visitors'], ['cards', 'Cards posted'], ['today', 'Cards, last 24 hours'], ['opens', 'Cards opened, last 24 hours'], ['stamps', 'Stamps collected'], ['held', 'Cards waiting for you'], ['reports', 'Open reports']]
  return <>{err}<dl className="stats">{rows.map(([k, l]) => <div key={k}><dt>{l}</dt><dd>{d ? d[k].toLocaleString() : '–'}</dd></div>)}</dl><Act run={load}>Refresh</Act></>
}

const TABS = { play: ['Play', Play], stamps: ['Stamps', Stamps], days: ['Day cards', Days], secrets: ['Secret words', Secrets], cards: ['Cards', Cards], overview: ['Numbers', Overview] }
function Office({ catalog, reload, out }) {
  const [tab, setTab] = useState(TABS[location.hash.slice(1)] ? location.hash.slice(1) : 'play'), Tab = TABS[tab][1]
  return (
    <>
      <header><h1>Back office</h1><nav>{Object.entries(TABS).map(([id, [l]]) => <button key={id} className={id === tab ? 'on' : ''} aria-current={id === tab ? 'page' : undefined} onClick={() => { history.replaceState(null, '', location.pathname + '#' + id); setTab(id) }}>{l}</button>)}</nav><button onClick={out}>Lock</button></header>
      <main><Tab catalog={catalog} reload={reload} /></main>
    </>
  )
}
function Admin() {
  const [catalog, setCatalog] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState(!!localStorage.getItem(KEY)), [word, setWord] = useState('')
  const reload = useCallback(() => call({ do: 'catalog' }).then(setCatalog), [])
  const enter = useCallback(() => {
    setBusy(true); setErr('')
    return reload().catch((e) => { if (e.code === 'wrong_password') localStorage.removeItem(KEY); setErr(e.message) }).finally(() => setBusy(false))
  }, [reload])
  useEffect(() => { if (localStorage.getItem(KEY)) enter() }, [enter])
  if (catalog) return <Office catalog={catalog} reload={reload} out={() => { localStorage.removeItem(KEY); location.reload() }} />
  return (
    <form className="door" onSubmit={(e) => { e.preventDefault(); localStorage.setItem(KEY, word); enter() }}>
      <h1>Back office</h1>
      <input type="text" name="username" autoComplete="username" defaultValue="twelve-days-admin" hidden />
      <label>Password<input type="password" autoComplete="current-password" value={word} onChange={(e) => setWord(e.target.value)} /></label>
      <button className="main" disabled={busy || !word}>{busy ? 'Checking…' : 'Come in'}</button>
      {err && <p className="err" role="alert">{err}</p>}
    </form>
  )
}
createRoot(document.getElementById('root')).render(<Admin />)
