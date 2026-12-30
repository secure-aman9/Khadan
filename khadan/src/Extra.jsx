import { useEffect, useRef, useState } from 'react'
import { supabase } from './login'
import { Form, Empty, useRows, rs } from './common'

export function Salary() {
  const [staff, loadStaff] = useRows('staff')
  const [att, loadAtt] = useRows('attendance', 'day')
  const [adv, loadAdv] = useRows('advances')
  const month = new Date().toLocaleDateString('en-CA').slice(0, 7)

  async function add(table, values, reload) {
    const { error } = await supabase.from(table).insert(values)
    if (!error) reload()
    return error
  }
  const names = staff.map((s) => [s.id, s.name])
  return (
    <>
      {staff.length === 0 && <Empty text="Abhi koi staff nahi hai." />}
      {staff.map((s) => {
        const days = att.filter((a) => a.staff_id === s.id && a.day.startsWith(month)).length
        const advance = adv.filter((a) => a.staff_id === s.id && a.given_on.startsWith(month))
          .reduce((t, a) => t + Number(a.amount), 0)
        return (
          <div className="card row" key={s.id}>
            <span>{s.name}<br />{days} din × {rs(s.per_day)} · advance {rs(advance)}</span>
            <b>{rs(days * s.per_day - advance)}</b>
          </div>
        )
      })}
      <h2>हाज़िरी</h2>
      <Form button="हाज़िरी लगाएँ" onSave={(v) => add('attendance', v, loadAtt)}
        fields={[['staff_id', 'स्टाफ', 'text', names], ['day', 'तारीख', 'date']]} />
      <h2>एडवांस</h2>
      <Form button="एडवांस जोड़ें" onSave={(v) => add('advances', v, loadAdv)}
        fields={[['staff_id', 'स्टाफ', 'text', names], ['amount', 'रकम', 'number']]} />
      <h2>नया स्टाफ</h2>
      <Form button="स्टाफ जोड़ें" onSave={(v) => add('staff', v, loadStaff)}
        fields={[['name', 'नाम'], ['per_day', 'दिहाड़ी (₹)', 'number']]} />
    </>
  )
}

// Tanki hamesha full bharo, tabhi mileage sahi aata hai
export function DieselList() {
  const [entries] = useRows('diesel_entries')
  const [vehicles] = useRows('vehicles')
  if (!entries.length) return <Empty text="Abhi koi diesel entry nahi hai." />
  return entries.map((e, i) => {
    const vehicle = vehicles.find((v) => v.id === e.vehicle_id)
    const prev = entries.slice(i + 1).find((p) => p.vehicle_id === e.vehicle_id)
    const km = prev ? e.meter_km - prev.meter_km : 0
    const normal = Number(vehicle?.normal_mileage)
    const extra = km > 0 && normal ? e.litres - km / normal : 0
    return (
      <div className="card" key={e.id}>
        <b>{vehicle?.number}</b> · {e.litres} L · meter {e.meter_km}
        {km > 0 && <div>{km.toFixed(0)} km · {(km / e.litres).toFixed(1)} km/L</div>}
        {extra > e.litres * 0.1 && <div style={{ color: '#b42318' }}>जाँच करें: लगभग {extra.toFixed(1)} L ज़्यादा</div>}
        {e.photo_path && <button className="link" onClick={() => openPhoto(e.photo_path)}>फोटो देखें</button>}
      </div>
    )
  })
}

async function openPhoto(path) {
  const { data, error } = await supabase.storage.from('photos').createSignedUrl(path, 60)
  if (error) alert(error.message)
  else window.location.href = data.signedUrl
}

export function DieselForm() {
  const [vehicles] = useRows('vehicles')
  const [file, setFile] = useState(null)
  async function save(v) {
    let photo_path = null
    if (file) {
      photo_path = `diesel/${Date.now()}-${file.name}`
      const up = await supabase.storage.from('photos').upload(photo_path, file)
      if (up.error) return up.error
    }
    const { error } = await supabase.from('diesel_entries').insert({ ...v, photo_path })
    if (!error) alert('Diesel entry save ho gayi')
    return error
  }
  return (
    <>
      <label className="card">मीटर / पंप बिल की फोटो
        <input type="file" accept="image/*" capture="environment" onChange={(e) => setFile(e.target.files[0])} />
      </label>
      <Form button="डीज़ल सेव करें" onSave={save} fields={[
        ['vehicle_id', 'गाड़ी', 'text', vehicles.map((x) => [x.id, x.number])],
        ['meter_km', 'मीटर रीडिंग (km)', 'number'],
        ['litres', 'डीज़ल (लीटर)', 'number'],
      ]} />
    </>
  )
}

// GPS tab tak chalta hai jab tak app khula hai. Band screen ke liye Android plugin chahiye.
export function DriverTrips({ userId }) {
  const [slips] = useRows('slips')
  const [vehicles] = useRows('vehicles')
  const [active, setActive] = useState(null)
  const watch = useRef(null)
  const last = useRef(0)

  function stop() {
    if (watch.current !== null) navigator.geolocation.clearWatch(watch.current)
    watch.current = null
    setActive(null)
  }
  useEffect(() => stop, [])

  function start(id) {
    stop()
    last.current = 0
    setActive(id)
    watch.current = navigator.geolocation.watchPosition(async ({ coords }) => {
      if (Date.now() - last.current < 60000) return
      last.current = Date.now()
      const { error } = await supabase.from('trip_locations')
        .insert({ slip_id: id, lat: coords.latitude, lng: coords.longitude })
      if (error) last.current = 0
    }, (e) => { alert(e.message); stop() }, { enableHighAccuracy: true })
  }

  const today = new Date().toDateString()
  const mine = slips.filter((s) => s.driver_id === userId && !s.cancelled && new Date(s.created_at).toDateString() === today)
  if (!mine.length) return <Empty text="आज कोई ट्रिप नहीं है।" />
  return mine.map((s) => (
    <div className="card row" key={s.id}>
      <span>#{s.id} · {vehicles.find((v) => v.id === s.vehicle_id)?.number}<br />{s.net_ton} टन</span>
      {active === s.id ? <button onClick={stop}>पहुँच गया</button> : <button onClick={() => start(s.id)}>ट्रिप शुरू</button>}
    </div>
  ))
}

export function Reports() {
  const [slips] = useRows('slips')
  const [materials] = useRows('materials')
  const ok = slips.filter((s) => !s.cancelled)
  const sum = (a) => a.reduce((t, s) => t + Number(s.amount), 0)
  const days = [...Array(7)].map((_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - (6 - i))
    return { label: d.toLocaleDateString('en-IN', { weekday: 'short' }), total: sum(ok.filter((s) => new Date(s.created_at).toDateString() === d.toDateString())) }
  })
  const max = Math.max(1, ...days.map((d) => d.total))
  const colors = ['#2563eb', '#f5a623', '#7c3aed', '#0f6b45', '#b42318']
  const all = sum(ok) || 1
  let at = 0
  const parts = materials.map((m, i) => {
    const share = sum(ok.filter((s) => s.material_id === m.id)) / all * 100
    const color = colors[i % colors.length]
    const stop = `${color} ${at}% ${at + share}%`
    at += share
    return { name: m.name, share, color, stop }
  })

  function download() {
    const rows = [['slip', 'date', 'ton', 'rate', 'amount', 'mode'],
      ...ok.map((s) => [s.id, new Date(s.created_at).toLocaleDateString('en-IN'), s.net_ton, s.rate, s.amount, s.pay_mode])]
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv' }))
    a.download = 'report.csv'
    a.click()
  }

  if (!ok.length) return <Empty text="रिपोर्ट के लिए पहले स्लिप बनाओ।" />
  return (
    <>
      <div className="card">पिछले 7 दिन
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 160, marginTop: 12 }}>
          {days.map((d, i) => (
            <div key={i} style={{ flex: 1, textAlign: 'center', fontSize: 12 }} title={rs(d.total)}>
              <div style={{ height: d.total / max * 130, background: '#2563eb', borderRadius: 4 }} />{d.label}
            </div>
          ))}
        </div>
      </div>
      <div className="card">माल के हिसाब से
        <div style={{ width: 160, height: 160, borderRadius: '50%', margin: '12px auto', background: `conic-gradient(${parts.map((p) => p.stop).join(',')})` }} />
        {parts.map((p) => <div key={p.name}><span style={{ color: p.color }}>■</span> {p.name}: {p.share.toFixed(0)}%</div>)}
      </div>
      <button onClick={download}>Excel (CSV) डाउनलोड</button>
    </>
  )
}

export function Tracking() {
  const [points] = useRows('trip_locations')
  const latest = [...new Map([...points].reverse().map((p) => [p.slip_id, p])).values()].reverse()
  if (!latest.length) return <Empty text="अभी कोई लोकेशन नहीं आई।" />
  return latest.map((p) => (
    <div className="card row" key={p.slip_id}>
      <span>स्लिप #{p.slip_id}<br />{new Date(p.recorded_at).toLocaleString('en-IN')}</span>
      <a href={`https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lng}#map=16/${p.lat}/${p.lng}`} target="_blank" rel="noreferrer">मैप पर देखें</a>
    </div>
  ))
}
