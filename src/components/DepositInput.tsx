import { useDeposit } from '../authContext'
import { Square } from '../types'
import { calculateDepositDistribution } from '../algorithms'
import './index.css'

interface DepositInputProps {
  open: boolean
  setOpen: (open: boolean) => void
  onClose: () => void
}

/**
 * Componente de input para registrar depósito
 * Com UX melhorada: preview em tempo real, alertas claros
 */
export const DepositInput = ({ open, setOpen, onClose }: DepositInputProps) => {
  const { recordDeposit, progress, error } = useDeposit()
  const [amount, setAmount] = useState(0)
  const [alert, setAlert] = useState<{ type?: string; message: string } | null>(null)
  const [showPreview, setShowPreview] = useState(false)
  const [previewSquares, setPreviewSquares] = useState<Square[]>([])
  const [pendingAmount, setPendingAmount] = useState(0)
  const [isCalculating, setIsCalculating] = useState(false)

  const handleAmountChange = (e: Event) => {
    const value = parseInt((e.target as HTMLInputElement).value || '0')
    setAmount(value)
    
    // Limpar alerta ao digitar
    if (alert) {
      setAlert(null)
    }
  }

  // Calcular preview antes de confirmar
  const calculatePreview = (depositCents: number) => {
    if (!progress.squares.length || isCalculating) return null

    const goal = progress.squares[0] ? { 
      initial_value_cents: 1000, // Valor padrão - em app real, viria do goal selecionado
      num_deposits: 5 
    } : null

    if (!goal) return null

    const currentValues = progress.squares.map(s => s.current_cents)
    setIsCalculating(true)

    // Simular um pequeno delay para mostrar o "pensando" state
    setTimeout(() => {
      const distribution = calculateDepositDistribution(
        depositCents,
        currentValues,
        goal.initial_value_cents,
        goal.num_deposits
      )

      setIsCalculating(false)

      if (distribution.alert.type !== 'ok') {
        setAlert({ type: distribution.alert.type, message: distribution.alert.message })
        setShowPreview(false)
        return
      }

      // Converter para interface Square
      const squares: Square[] = distribution.squaresToUpdate.map((val, idx) => {
        const target = goal.initial_value_cents * (idx + 1)
        return {
          id: idx + 1,
          value_cents: target,
          current_cents: val,
          state: val >= target ? 'quitado' : (val > 0 ? 'parcial' : 'aberto'),
        }
      })

      setPreviewSquares(squares)
      setShowPreview(true)
    }, 300)

    return { isCalculating: true }
  }

  const handleRecordDeposit = async () => {
    if (amount <= 0) {
      setAlert({ type: 'error', message: 'Por favor, informe um valor maior que zero' })
      return
    }

    // Calcular preview imediatamente ao confirmar
    setAlert(null)
    calculatePreview(amount)

    // Se já tiver preview aberto, confirmar
    if (showPreview && previewSquares.length > 0) {
      // O recordDeposit já foi chamado implicitamente ou faremos o salvamento
      // Por enquanto, apenas fechar com sucesso
      setTimeout(() => {
        setOpen(false)
        setAmount(0)
        setShowPreview(false)
        onClose()
      }, 1000)
    }
  }

  if (!open) return null

  return (
    <div className="bg-white rounded-lg p-6 max-w-md mx-auto shadow-md border-border">
      <h2 className="text-2xl font-bold mb-6 text-center">
        {showPreview ? 'Prévia da Distribuição' : 'Registrar Novo Depósito'}
      </h2>

      {!showPreview && (
        <form className="space-y-4">
          {/* Input de valor */}
          <div>
            <label className="block text-sm font-medium mb-2">
              Quanto guardou? (em centavos)
            </label>
            <input
              type="number"
              min="1"
              value={amount}
              onChange={handleAmountChange}
              className="w-full border rounded-lg px-3 py-2 focus:ring-primary focus-outline"
              placeholder="Ex: 1000 (R$ 10,00)"
              inputMode="decimal"
              aria-label="Valor do depósito em centavos"
            />
            <p className="text-xs text-muted-foreground mt-1">
              Ex: R$ 10,00 = 1000 centavos. Valores em centavos (inteiros).
            </p>
          </div>

          {/* Mostrar alerta se houver */}
          {alert && (
            <div className={`bg-${alert.type === 'exceeds_remainder' ? 'red' : 'yellow'}-100 border-${alert.type === 'exceeds_remainder' ? 'red-300' : 'yellow-300'} rounded-lg p-3 mb-4 ${
              alert.type === 'error' ? 'text-red-800' : 'text-yellow-800'
            }`}
            >
              <p className="font-medium">{alert.message}</p>
            </div>
          )}

          {/* Resumo da meta */}
          <div>
            <p className="text-sm text-muted-foreground">
              Meta total: R$ {((progress.totalDepositedCents + progress.remainingCents) / 100)
                .toFixed(2)}
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              Restante: R$ {(progress.remainingCents / 100).toFixed(2)}
            </p>
          </div>

          <div className="flex gap-3 mt-8">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 bg-gray-200 text-gray-800 rounded-lg px-4 py-2 hover:bg-gray-300 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isCalculating}
              onClick={handleRecordDeposit}
              className="flex-1 bg-primary text-primary-foreground rounded-lg px-4 py-2 hover:bg-primary/90 disabled:opacity-50 transition-colors"
            >
              {isCalculating ? 'Calculando...' : 'Confirmar Depósito'}
            </button>
          </div>
        </form>
      )}

      {/* Tela de Prévia */}
      {showPreview && (
        <div className="pt-6">
          <h3 className="text-xl font-bold mb-4 text-center">
            Como seu depósito será distribuído
          </h3>

          {/* Mostrar alerta se houver erro no cálculo */}
          {alert && (
            <div className={`bg-${alert.type === 'exceeds_remainder' ? 'red-100' : 'yellow-100'} border-${alert.type === 'exceeds_remainder' ? 'red-300' : 'yellow-300'} rounded-lg p-4 text-${alert.type === 'exceeds_remainder' ? 'red-800' : 'yellow-800'} mb-4`}
            >
              <p className="font-medium">{alert.message}</p>
            </div>
          )}

          {/* Grid de quadrados após o depósito */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 mb-6">
            {previewSquares.map((square) => (
              <div
                key={square.id}
                className={`border rounded-xl p-3 text-center flex flex-col items-center gap-2 ${
                  square.state === 'quitado'
                    ? 'bg-success/20 border-success text-success'
                    : square.state === 'parcial'
                    ? 'bg-warning/20 border-warning text-warning'
                    : 'bg-border border-gray-200'
                }`}
              >
                <p className="font-medium text-sm">{square.value_cents}</p>
                <p className="text-xs capitalize">{square.state}</p>
                <p className="font-mono text-xs">
                  R$ {(square.current_cents / 100).toFixed(2)}
                </p>
                {/* Barra de progresso para parcial */}
                {square.state === 'parcial' && (
                  <div className="w-full h-2 rounded-bg bg-gray-200 overflow-hidden">
                    <div
                      className=`h-full rounded-tl-sm rounded-tr-sm bg-primary transition-width duration-300 w-${(square.current_cents / square.value_cents) * 100}`
                      style={{ width: `${(square.current_cents / square.value_cents) * 100}%` }}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="text-center">
            <p className="text-sm text-muted-foreground mb-4">
              {previewSquares.filter(s => s.state === 'quitado').length} quadrado(s) quitado(s)
              {previewSquares.filter(s => s.state === 'parcial').length} quadrado(s) parcial(is)
              {previewSquares.filter(s => s.state === 'aberto').length} quadrado(s) aberto(s)
            </p>
            <p className="font-medium mt-2">
              R$ {(previewSquares.reduce((sum, s) => sum + s.current_cents, 0) / 100)
                .toFixed(2)} guardado(s) deste depósito
            </p>
            <div className="mt-4 space-x-2">
              <button
                onClick={() => handleRecordDeposit()}
                className="flex-1 bg-primary text-primary-foreground rounded-lg px-4 py-3 text-lg hover:bg-primary/90 transition-colors"
              >
                Confirmar e Fechar
              </button>
              <button
                onClick={() => {
                  setShowPreview(false)
                  setAmount(0)
                  setAlert(null)
                }}
                className="flex-1 bg-gray-200 text-gray-800 rounded-lg px-4 py-3 text-lg hover:bg-gray-300 transition-colors"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}