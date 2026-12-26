import { useState } from 'react'
import { useMeta } from '../authContext'
import { calculateTotal } from '../algorithms'
import './index.css'

interface CreateGoalFormProps {
  open: boolean
  setOpen: (open: boolean) => void
}

export const CreateGoalForm = ({ open, setOpen }: CreateGoalFormProps) => {
  const { createGoal } = useMeta()
  const [initialValue, setInitialValue] = useState(1000) // V em centavos (R$ 10,00 padrão)
  const [numDeposits, setNumDeposits] = useState(5) // N padrão
  const [finalDate, setFinalDate] = useState<Date>(new Date(new Date().setFullYear(new Date().getFullYear() + 1)))
  const [totalPreview, setTotalPreview] = useState<string>('')

  // Calculate total when inputs change
  const calculateTotalHandler = () => {
    const total = calculateTotal(initialValue, numDeposits)
    setTotalPreview(`R$ ${(total / 100).toFixed(2)} (${total} centavos)`)
  }

  const handleSubmit = async (e: Event) => {
    e.preventDefault()
    if (!initialValue || !numDeposits) return

    try {
      await createGoal(initialValue, numDeposits, finalDate.toISOString().split('T')[0])
      setOpen(false)
      // Reset form
      setInitialValue(1000)
      setNumDeposits(5)
      setFinalDate(new Date(new Date().setFullYear(new Date().getFullYear() + 1)))
      setTotalPreview('')
    } catch (err) {
      console.error('Erro ao criar meta:', err)
    }
  }

  if (!open) return null

  return (
    <div className="bg-white rounded-lg p-6 max-w-md mx-auto shadow-md">
      <h2 className="text-2xl font-bold mb-6 text-center">Criar Nova Meta</h2>
      
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Valor inicial (V) */}
        <div>
          <label className="block text-sm font-medium mb-2">Valor inicial (V) em centavos</label>
          <input
            type="number"
            min="1"
            value={initialValue}
            onChange={(e) => setInitialValue(parseInt(e.target.value) || 1000)}
            className="w-full border rounded-lg px-3 py-2 focus:ring-primary focus-outline"
            placeholder="Ex: 1000 (R$ 10,00)"
          />
          <p className="text-xs text-muted-foreground mt-1">Quadrados serão: V, 2V, 3V, ... NV</p>
        </div>

        {/* Quantidade de depósitos (N) */}
        <div>
          <label className="block text-sm font-medium mb-2">Quantidade de depósitos (N)</label>
          <input
            type="number"
            min="1"
            value={numDeposits}
            onChange={(e) => setNumDeposits(parseInt(e.target.value) || 5)}
            className="w-full border rounded-lg px-3 py-2 focus:ring-primary focus-outline"
            placeholder="Ex: 5"
          />
          <p className="text-xs text-muted-foreground mt-1">Serão gerados N quadrados</p>
        </div>

        {/* Data final */}
        <div>
          <label className="block text-sm font-medium mb-2">Data final</label>
          <input
            type="date"
            value={finalDate.toISOString().split('T')[0]}
            onChange={(e) => setFinalDate(new Date(e.target.value))}
            className="w-full border rounded-lg px-3 py-2 focus:ring-primary focus-outline"
          />
          <p className="text-xs text-muted-foreground mt-1">Padrão: 31/12, editável</p>
        </div>

        {/* Preview do total */}
        <div>
          <label className="block text-sm font-medium mb-2">Total da meta</label>
          <p className="text-lg font-bold {
            totalPreview ? 'text-primary' : 'text-muted-foreground'
          }">
            {totalPreview || 'Calcule acima para ver o total'}
          </p>
          <p className="text-xs text-muted-foreground">
            Fórmula: V × N × (N+1) / 2
          </p>
        </div>

        <div className="flex gap-3 mt-6">
          <button
            type="cancel"
            onClick={() => setOpen(false)}
            className="flex-1 bg-secondary text-secondary-foreground rounded-lg px-4 py-2 hover:bg-secondary/90"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={!initialValue || !numDeposits}
            className="flex-1 bg-primary text-primary-foreground rounded-lg px-4 py-2 hover:bg-primary/90 disabled:opacity-50"
          >
            Criar Meta
          </button>
        </div>
      </form>
    </div>
  )
}