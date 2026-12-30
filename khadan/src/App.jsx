import { useState } from 'react'
import { supabase, login } from './login'
import './index.css'
import { Form, Empty, Master, useRows, rs } from './common'
import { Salary, DieselList, DieselForm, DriverTrips, Reports, Tracking } from './Extra'

function Slip() {
  const [parties] = useRows('parties')
  const [vehicles] = useRows('vehicles')
  const [materials] = useRows('materials')
  const [drivers] = useRows('profiles')
  const [last, setLast] = useState(null)
  if (!parties.length || !vehicles.length || !materials.length)
    return <Empty text="पहले मालिक माल, पार्टी और गाड़ी जोड़े।" />
  async function save(v) {
    if (Number(v.loaded_ton) <= Number(v.empty_ton)) return { message: 'भरा वज़न खाली से ज़्यादा होना चाहिए' }
    const rate = materials.find((m) => String(m.id) === v.material_id).rate_per_ton
    const { data, error } = await supabase.from('slips').insert({ ...v, rate }).select().single()
    if (!error) setLast({ ...data, vehicle: vehicles.find((x) => x.id === data.vehicle_id)?.number, party: parties.find((x) => x.id === data.party_id)?.name })
    return error
  }
  return (<>
    {last && (
      <div className="card print">
        <h2>गेट स्लिप #{last.id}</h2>
        <p>{new Date(last.created_at).toLocaleString('en-IN')}<br />गाड़ी: {last.vehicle}<br />पार्टी: {last.party}<br />वज़न: {last.net_ton} टन × {rs(last.rate)}<br /><b>रकम: {rs(last.amount)} ({last.pay_mode})</b></p>
        <button className="noprint" onClick={() => window.print()}>प्रिंट</button>
      </div>
    )}
    <Form button="स्लिप सेव करें" onSave={save} fields={[
    ['vehicle_id', 'गाड़ी', 'text', vehicles.map((x) => [x.id, x.number])],
    ['party_id', 'पार्टी', 'text', parties.map((x) => [x.id, x.name])],
    ['material_id', 'माल', 'text', materials.map((x) => [x.id, `${x.name} · ${rs(x.rate_per_ton)}/टन`])],
    ['empty_ton', 'खाली वज़न (टन)', 'number'],
    ['loaded_ton', 'भरा वज़न (टन)', 'number'],
    ['driver_id', 'ड्राइवर', 'text', drivers.filter((d) => d.role === 'driver').map((d) => [d.id, d.name])],
    ['pay_mode', 'भुगतान', 'text', [['cash', 'नकद'], ['upi', 'UPI'], ['udhaar', 'उधार']]],
  ]} />
  </>)
}

function Dashboard() {
  const [slips, load] = useRows('slips')
  const [vehicles] = useRows('vehicles')
  const today = new Date().toDateString()
  const list = slips.filter((s) => !s.cancelled && new Date(s.created_at).toDateString() === today)
  const sum = (a) => a.reduce((t, s) => t + Number(s.amount), 0)
  async function cancel(id) {
    if (!confirm('यह स्लिप रद्द करें?')) return
    const { error } = await supabase.from('slips').update({ cancelled: true }).eq('id', id)
    if (error) alert(error.message)
    else load()
  }
  return (
    <>
      <div className="card big">आज की बिक्री<strong>{rs(sum(list))}</strong>{list.length} ट्रिप · उधार {rs(sum(list.filter((s) => s.pay_mode === 'udhaar')))}</div>
      {list.length === 0 && <Empty text="आज कोई स्लिप नहीं बनी।" />}
      {list.map((s) => (
        <div className="card row" key={s.id}>
          <span>#{s.id} · {vehicles.find((v) => v.id === s.vehicle_id)?.number}<br />{s.net_ton} टन · {s.pay_mode}</span>
          <span><b>{rs(s.amount)}</b><button className="link" onClick={() => cancel(s.id)}>रद्द</button></span>
        </div>
      ))}
    </>
  )
}

function Udhaar() {
  const [rows, load] = useRows('party_balance')
  async function pay(v) {
    const { error } = await supabase.from('payments').insert(v)
    if (!error) load()
    return error
  }
  if (!rows.length) return <Empty text="अभी कोई पार्टी नहीं है।" />
  return (
    <>
      {rows.map((r) => <div className="card row" key={r.id}><span>{r.name}</span><b>{rs(r.balance)}</b></div>)}
      <h2>पैसे मिले</h2>
      <Form button="भुगतान दर्ज करें" onSave={pay} fields={[
        ['party_id', 'पार्टी', 'text', rows.map((r) => [r.id, r.name])],
        ['amount', 'रकम', 'number'],
        ['mode', 'तरीका', 'text', [['cash', 'नकद'], ['upi', 'UPI'], ['bank', 'बैंक']]],
      ]} />
    </>
  )
}

const TABS = {
  home: ['होम', () => <Dashboard />],
  slip: ['स्लिप', () => <Slip />],
  udhaar: ['उधार', () => <Udhaar />],
  materials: ['माल', () => <Master table="materials" emptyText="अभी कोई माल नहीं है।"
    fields={[['name', 'माल का नाम'], ['rate_per_ton', 'रेट (₹ प्रति टन)', 'number']]}
    show={(r) => `${r.name} · ${rs(r.rate_per_ton)}/टन`} />],
  parties: ['पार्टी', () => <Master table="parties" emptyText="अभी कोई पार्टी नहीं है।"
    fields={[['name', 'पार्टी का नाम'], ['phone', 'फ़ोन', 'tel']]}
    show={(r) => `${r.name} ${r.phone || ''}`} />],
  vehicles: ['गाड़ी', () => <Master table="vehicles" emptyText="अभी कोई गाड़ी नहीं है।"
    fields={[['number', 'गाड़ी नंबर'], ['normal_mileage', 'सामान्य माइलेज (km/L)', 'number']]} show={(r) => r.number} />],
  salary: ['सैलरी', () => <Salary />],
  diesel: ['डीज़ल', () => <DieselList />],
  tracking: ['लोकेशन', () => <Tracking />],
  reports: ['रिपोर्ट', () => <Reports />],
}

export default function App() {
  const [user, setUser] = useState(null)
  const [tab, setTab] = useState('slip')

  async function doLogin(v) {
    try {
      const p = await login(v.email, v.password)
      const { data } = await supabase.auth.getUser()
      setUser({ ...p, id: data.user.id })
      setTab(p.role === 'owner' ? 'home' : 'slip')
    } catch (e) { return e }
  }

  if (!user) return (
    <main><h1>खदान मैनेजर</h1>
      <Form button="लॉगिन" onSave={doLogin} fields={[['email', 'ईमेल', 'email'], ['password', 'पासवर्ड', 'password']]} />
    </main>
  )

  if (user.role === 'driver') return (
    <main>
      <h1>ड्राइवर</h1>
      <DriverTrips userId={user.id} />
      <h2>डीज़ल एंट्री</h2>
      <DieselForm />
      <button className="link" onClick={async () => { await supabase.auth.signOut(); setUser(null) }}>लॉगआउट</button>
    </main>
  )

  const keys = user.role === 'owner' ? Object.keys(TABS) : ['slip']
  return (
    <main>
      <div className="row"><h1>{TABS[tab][0]}</h1>
        <button className="link" onClick={async () => { await supabase.auth.signOut(); setUser(null) }}>लॉगआउट</button></div>
      <nav>{keys.map((k) => <button key={k} className={k === tab ? 'on' : ''} onClick={() => setTab(k)}>{TABS[k][0]}</button>)}</nav>
      <div key={tab}>{TABS[tab][1]()}</div>
    </main>
  )
}
