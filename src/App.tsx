import { useEffect, useState, type FormEvent } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { supa } from './supabaseClient'
import { remaining } from './algorithms'

type Goal = { id: string; initial_value_cents: number; num_deposits: number; final_date: string }
type Deposit = { id: string; goal_id: string; amount_cents: number }

const money = (c: number) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const toCents = (s: string) => Math.round(Number(s.replace(/\./g, '').replace(',', '.')) * 100) || 0

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  useEffect(() => {
    if (!supa) return
    const { data } = supa.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  if (!supa) return <main><p>Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY.</p></main>
  const db = supa
  return (
    <main>
      <h1>Bora Guardar</h1>
      {session ? <Goals db={db} /> : (
        <button onClick={() => db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin } })}>
          Continuar com Google
        </button>
      )}
    </main>
  )
}

function Goals({ db }: { db: SupabaseClient }) {
  const [goals, setGoals] = useState<Goal[]>([])
  const [deposits, setDeposits] = useState<Deposit[]>([])
  const [selected, setSelected] = useState('')
  const [error, setError] = useState('')
  const [value, setValue] = useState('1,00')
  const [n, setN] = useState(141)
  const [date, setDate] = useState(() => {
    const now = new Date()
    const year = now.getMonth() === 11 && now.getDate() > 20 ? now.getFullYear() + 1 : now.getFullYear()
    return `${year}-12-31`
  })
  const [amount, setAmount] = useState('')

  const load = async () => {
    const g = await db.from('goals').select('*').order('created_at', { ascending: false })
    const d = await db.from('deposits').select('*').order('created_at')
    setError(g.error?.message ?? d.error?.message ?? '')
    setGoals(g.data ?? [])
    setDeposits(d.data ?? [])
  }
  useEffect(() => { load() }, [])

  const run = async (query: PromiseLike<{ error: { message: string } | null }>) => {
    const { error } = await query
    if (error) return setError(error.message)
    await load()
  }

  const createGoal = async (e: FormEvent) => {
    e.preventDefault()
    const v = toCents(value)
    if (v <= 0 || n < 1 || n > 365) return setError('Informe um valor válido e de 1 a 365 depósitos.')
    await run(db.from('goals').insert({
      initial_value_cents: v, num_deposits: n, final_date: date, total_cents: (v * n * (n + 1)) / 2,
    }))
  }

  const goal = goals.find(g => g.id === selected) ?? goals[0]
  const history = deposits.filter(d => d.goal_id === goal?.id)
  const v = goal?.initial_value_cents ?? 0
  const count = goal?.num_deposits ?? 0
  const total = (v * count * (count + 1)) / 2
  const saved = history.reduce((s, d) => s + d.amount_cents, 0)
  const amounts = history.map(d => d.amount_cents)
  const rem = remaining(v, count, amounts)
  const typed = toCents(amount)
  const valid = typed > 0 && typed <= total - saved
  const after = valid ? remaining(v, count, [...amounts, typed]) : rem
  const changes = after.flatMap((r, i) => r === rem[i] ? [] :
    [r === 0 ? `quita o ${money(v * (i + 1))}` : `${money(v * (i + 1))} fica faltando ${money(r)}`])
  const weeks = goal ? Math.max(1, Math.ceil((Date.parse(goal.final_date + 'T23:59:59') - Date.now()) / 6048e5)) : 1

  const deposit = async (e: FormEvent) => {
    e.preventDefault()
    if (!valid) return
    await run(db.from('deposits').insert({ goal_id: goal.id, amount_cents: typed }))
    setAmount('')
  }

  return (
    <>
      {error && <p className="error">{error}</p>}
      <details open={!goals.length}>
        <summary>Nova meta</summary>
        <form onSubmit={createGoal}>
          <label>Valor inicial (R$)<input inputMode="decimal" value={value} onChange={e => setValue(e.target.value)} /></label>
          <label>Quantidade de depósitos<input type="number" value={n} onChange={e => setN(Number(e.target.value))} /></label>
          <label>Data final<input type="date" required value={date} onChange={e => setDate(e.target.value)} /></label>
          <p>Total: {money((toCents(value) * n * (n + 1)) / 2)}</p>
          <button>Criar meta</button>
        </form>
      </details>

      {goal && (
        <>
          {goals.length > 1 && (
            <select value={goal.id} onChange={e => setSelected(e.target.value)}>
              {goals.map(g => <option key={g.id} value={g.id}>{g.num_deposits} depósitos de {money(g.initial_value_cents)} em {money(g.initial_value_cents)}</option>)}
            </select>
          )}
          <p><b>{money(saved)}</b> de {money(total)}</p>
          <progress value={saved} max={total} />
          <p>Faltam {money(total - saved)} e {rem.filter(r => r > 0).length} quadrados. Guarde {money(Math.ceil((total - saved) / weeks))} por semana.</p>

          <form onSubmit={deposit}>
            <label>Quanto guardou? (R$)<input inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} /></label>
            {valid && <p>Prévia: {changes.join(', ')}</p>}
            {typed > total - saved && <p className="error">Passa do que falta para a meta.</p>}
            <button disabled={!valid}>Confirmar depósito</button>
          </form>

          <div className="grid">
            {rem.map((r, i) => (
              <div key={i} className={r === 0 ? 'done' : r < v * (i + 1) ? 'partial' : ''}>
                {money(v * (i + 1))}
                {r > 0 && r < v * (i + 1) && <small>falta {money(r)}</small>}
              </div>
            ))}
          </div>

          {history.length > 0 && (
            <>
              <p>Último depósito: {money(history[history.length - 1].amount_cents)}</p>
              <button onClick={() => run(db.from('deposits').delete().eq('id', history[history.length - 1].id))}>Desfazer último</button>
            </>
          )}
        </>
      )}
      <button onClick={() => db.auth.signOut()}>Sair</button>
    </>
  )
}
