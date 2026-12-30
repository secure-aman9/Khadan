import { useCallback, useEffect, useState } from 'react'
import { supabase } from './login'

export const rs = (n) => '₹' + Number(n || 0).toLocaleString('en-IN')

export function useRows(table, order = 'id') {
  const [rows, setRows] = useState([])
  const load = useCallback(async () => {
    const { data, error } = await supabase.from(table).select('*').order(order, { ascending: false })
    if (error) alert(error.message)
    else setRows(data)
  }, [table, order])
  useEffect(() => { load() }, [load])
  return [rows, load]
}

// Form bharo, save karo. fields: [naam, label, type, options]
export function Form({ fields, button, onSave }) {
  const [v, setV] = useState({})
  const [busy, setBusy] = useState(false)
  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    const clean = Object.fromEntries(Object.entries(v).filter(([, x]) => x !== ''))
    const error = await onSave(clean)
    setBusy(false)
    if (error) alert(error.message)
    else setV({})
  }
  return (
    <form className="card" onSubmit={submit}>
      {fields.map(([key, label, type = 'text', options]) => (
        <label key={key}>{label}
          {options ? (
            <select required={key !== 'driver_id'} value={v[key] || ''} onChange={(e) => setV({ ...v, [key]: e.target.value })}>
              <option value="">चुनें</option>
              {options.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          ) : (
            <input required={!['phone', 'normal_mileage'].includes(key)} type={type} step="any" min={type === 'number' ? 0 : undefined}
              value={v[key] || ''} onChange={(e) => setV({ ...v, [key]: e.target.value })} />
          )}
        </label>
      ))}
      <button disabled={busy}>{busy ? 'रुकिए…' : button}</button>
    </form>
  )
}

export const Empty = ({ text }) => <p className="empty">{text}</p>

export function Master({ table, fields, show, emptyText }) {
  const [rows, load] = useRows(table)
  async function save(v) {
    const { error } = await supabase.from(table).insert(v)
    if (!error) load()
    return error
  }
  return (
    <>
      <Form fields={fields} button="जोड़ें" onSave={save} />
      {rows.length === 0 && <Empty text={emptyText} />}
      {rows.map((r) => <div className="card" key={r.id}>{show(r)}</div>)}
    </>
  )
}

