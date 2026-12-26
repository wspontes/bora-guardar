import { useMeta } from '../authContext'
import { Goal } from '../types'
import { useDeposit } from '../authContext'
import CreateGoalForm from './CreateGoalForm'
import DepositInput from './DepositInput'
import './index.css'

interface GoalsListProps {
  open: boolean
  setOpen: (open: boolean) => void
}

export const GoalsList = ({ open, setOpen }: GoalsListProps) => {
  const { goals, loading, error, createGoal } = useMeta()
  const { squares, progress, recordDeposit, undoLastDeposit } = useDeposit()

  if (loading) {
    return (
      <div className="h-96 flex items-center justify-center">
        <span>Carregando metas...</span>
      </div>
    )
  }

  if (error) {
    return (
      <div className="bg-red-100 text-red-800 rounded-lg p-4 mb-6">
        <p>Erro: {error}</p>
      </div>
    )
  }

  // Calculate progress if we have a goal
  const goalProgress = goals.length > 0 ? progress : {
    totalDepositedCents: 0,
    remainingCents: 0,
    progressPercent: 0,
    weeklyGoalCents: 0,
    squares: [],
  }

  return (
    <div className="space-y-4">
      {/* Create New Goal Form */}
      <CreateGoalForm open={open} setOpen={setOpen} />

      {/* Goals List */}
      {goals.length === 0 ? (
        <div className="bg-white rounded-lg p-6 text-center shadow-sm">
          <p className="text-muted-foreground">
            Ainda não há metas. Crie acima para começar a guardar!
          </p>
        </div>
      ) : (
        <div>
          {goals.map((goal) => (
            <div
              key={goal.id}
              className="bg-white rounded-lg p-6 shadow-lg border-border transition-all duration-300 hover:shadow-2xl"
            >
              <div className="flex justify-between items-start mb-4">
                <h3 className="text-xl font-bold">
                  Meta {goal.num_deposits} quadrados
                </h3>
                <p className="text-sm text-muted-foreground">
                  V: R$ {(goal.initial_value_cents / 100).toFixed(2)}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {Array.from({ length: goal.num_deposits }, (_, i) => i).map(
                  (idx) => {
                    const squareValue = goal.initial_value_cents * (idx + 1)
                    const square = goalProgress.squares.find(
                      (s) => s.id === idx + 1
                    )

                    return (
                      <div
                        key={idx}
                        className={`border rounded-xl p-2 text-center flex flex-col items-center gap-2 ${
                          square?.state === 'quitado'
                            ? 'bg-success/20 border-success text-success hover:bg-success/30'
                            : square?.state === 'parcial'
                            ? 'bg-warning/20 border-warning text-warning hover:bg-warning/30'
                            : 'bg-border border-gray-200 hover:bg-gray-50'
                        }`}
                      >
                        <p className="font-medium text-sm">{squareValue}</p>
                        <p className="text-xs capitalize">{square?.state || 'aberto'}</p>
                        <p className="font-mono text-xs">
                          R$ {(square?.current_cents / 100).toFixed(2)}
                        </p>
                        {/* Indicador de progresso visual para parcial */}
                        {square?.state === 'parcial' && (
                          <div className="w-full h-2 rounded-bg bg-gray-200 overflow-hidden">
                            <div
                              className={`h-full rounded-tl-sm rounded-tr-sm bg-primary transition-width duration-500 w-${(square.current_cents / squareValue) * 100}`}
                              style={{ width: `${(square.current_cents / squareValue) * 100}%` }}
                            />
                          </div>
                        )}
                      </div>
                    )
                  }
                )}
              </div>

              <div className="mt-4 pt-4 border-t">
                <p className="font-medium text-sm">Total guardado:</p>
                <p className="font-bold text-primary">
                  R$ {(goalProgress.totalDepositedCents / 100).toFixed(2)}
                </p>
              </div>

              <div className="mt-3">
                <p className="text-sm text-muted-foreground">
                  Restante: R$ {(goalProgress.remainingCents / 100).toFixed(2)}
                </p>
                {goalProgress.weeklyGoalCents > 0 && (
                  <p className="text-xs text-primary mt-1">
                    · Guardar R$ {(goalProgress.weeklyGoalCents / 100).toFixed(2)}
                    {new Date(goal.final_date).toLocaleDateString('pt-BR')}/
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Deposit Form */}
      <DepositInput
        open={open}
        setOpen={setOpen}
        onClose={() => {/* recarregar estado */}}
      />
    </div>
  )
}