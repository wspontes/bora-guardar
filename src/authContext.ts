import { createContext, useContext, useState, useEffect, type ReactNode } from 'react'
import { supa } from './supabaseClient'
import { Goal, Deposit, Square, GoalProgress, SquareState } from './types'

// Types
type AuthContextValue = {
  user: { id: string; email: string } | null
  loading: boolean
  loginWithGoogle: () => Promise<void>
  logout: () => Promise<void>
}

type MetaContextValue = {
  goals: Goal[]
  loading: boolean
  error: string | null
  createGoal: (initialValue: number, numDeposits: number, finalDate: string) => Promise<void>
  deleteGoal: (goalId: string) => Promise<void>
}

type DepositContextValue = {
  squares: Square[]
  progress: GoalProgress
  loading: boolean
  error: string | null
  recordDeposit: (amountCents: number) => Promise<{ success: boolean; alert?: { type: string; message: string }; squares?: Square[] }>
  undoLastDeposit: () => Promise<{ success: boolean; previousSquares: Square[] }>
}

// Create contexts
const AuthContext = createContext<AuthContextValue | undefined>(undefined)
const MetaContext = createContext<MetaContextValue | undefined>(undefined)
const DepositContext = createContext<DepositContextValue | undefined>(undefined)

// Custom hooks
export const useAuth = (): AuthContextValue => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

export const useMeta = (): MetaContextValue => {
  const context = useContext(MetaContext)
  if (!context) {
    throw new Error('useMeta must be used within a MetaProvider')
  }
  return context
}

export const useDeposit = (): DepositContextValue => {
  const context = useContext(DepositContext)
  if (!context) {
    throw new Error('useDeposit must be used within a DepositProvider')
  }
  return context
}

// Auth Provider
export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<{ id: string; email: string } | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Get initial session
    supa.auth.getSession().then(({ data: { session } }) => {
      if (session?.user?.id) {
        setUser({ id: session.user.id, email: session.user.email || '' })
      }
      setLoading(false)
    })

    // Listen for auth changes
    const { data: { subscription } } = supa.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN') {
        setUser({ id: session?.user?.id || '', email: session?.user?.email || '' })
        setLoading(false)
      } else if (event === 'SIGNED_OUT') {
        setUser(null)
        setLoading(false)
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  const loginWithGoogle = async () => {
    try {
      const { error } = await supa.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
        },
      })
      if (error) throw error
    } catch (err) {
      console.error('Erro no login Google:', err)
    }
  }

  const logout = async () => {
    try {
      const { error } = await supa.auth.signOut()
      if (error) throw error
      setUser(null)
    } catch (err) {
      console.error('Erro ao fazer logout:', err)
    }
  }

  return (
    <AuthContext value={{ user, loading, loginWithGoogle, logout }}>
      {children}
    </AuthContext>
  )
}

// Meta Provider - manages goals state
export const MetaProvider = ({ children }: { children: ReactNode }) => {
  const [goals, setGoals] = useState<Goal[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const user = useAuth().user

  useEffect(() => {
    fetchGoals()
  }, [user])

  const fetchGoals = async () => {
    if (!user) {
      setGoals([])
      setLoading(false)
      return
    }

    try {
      setLoading(true)
      const { data, error } = await supa
        .from('goals')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })

      if (error) throw error
      setGoals(data || [])
      setError(null)
    } catch (err: any) {
      setError(err.message || 'Erro ao carregar metas')
      setGoals([])
    } finally {
      setLoading(false)
    }
  }

  const createGoal = async (initialValue: number, numDeposits: number, finalDate: string) => {
    if (!user) throw new Error('Usuário não autenticado')

    const totalCents = calculateTotal(initialValue, numDeposits)

    try {
      const { error } = await supa
        .from('goals')
        .insert({
          user_id: user.id,
          initial_value_cents: initialValue,
          num_deposits: numDeposits,
          final_date: finalDate,
          total_cents: totalCents,
        })

      if (error) throw error

      // Refresh goals list
      await fetchGoals()
    } catch (err: any) {
      console.error('Erro ao criar meta:', err)
      throw err
    }
  }

  const deleteGoal = async (goalId: string) => {
    if (!user) throw new Error('Usuário não autenticado')

    try {
      const { error } = await supa
        .from('goals')
        .delete()
        .eq('id', goalId)
        .eq('user_id', user.id)

      if (error) throw error
      await fetchGoals()
    } catch (err: any) {
      console.error('Erro ao excluir meta:', err)
      throw err
    }
  }

  const updateGoal = async (goalId: string, updates: Partial<Goal>) => {
    if (!user) throw new Error('Usuário não autenticado')

    try {
      const { error } = await supa
        .from('goals')
        .update(updates)
        .eq('id', goalId)
        .eq('user_id', user.id)

      if (error) throw error
      await fetchGoals()
    } catch (err: any) {
      console.error('Erro ao atualizar meta:', err)
      throw err
    }
  }

  return (
    <MetaContext.Value value={{ goals, loading, error, createGoal, deleteGoal, updateGoal }}>
      {children}
    </MetaContext.Value>
  )
}

// Deposit Provider - manages squares and deposits state
export const DepositProvider = ({ goals }: { goals: Goal[] }) => {
  const user = useAuth().user
  const [squares, setSquares] = useState<Square[]>([])
  const [progress, setProgress] = useState<GoalProgress>({
    totalDepositedCents: 0,
    remainingCents: 0,
    progressPercent: 0,
    weeklyGoalCents: 0,
    squares: [],
  })
  const [depositHistory, setDepositHistory] = useState<Deposit[]>([])
  const [error, setError] = useState<string | null>(null)

  // Calculate initial squares state
  useEffect(() => {
    if (goals.length > 0 && user) {
      const goal = goals[0] // Simplified: using first goal
      const calculatedSquares = recalculateSquaresFromDeposits(
        [],
        goal.initial_value_cents,
        goal.num_deposits
      )
      setSquares(calculatedSquares)

      const weeklyGoal = calculateWeeklyGoal(
        goal.final_date,
        goal.initial_value_cents,
        goal.num_deposits
      )

      setProgress({
        totalDepositedCents: 0,
        remainingCents: goal.total_cents,
        progressPercent: 0,
        weeklyGoalCents: weeklyGoal,
        squares: calculatedSquares,
      })
    }
  }, [goals, user])

  // Record a deposit
  const recordDeposit = async (amountCents: number) => {
    if (!user) {
      return { success: false, alert: { type: 'error', message: 'Usuário não autenticado' } }
    }

    if (amountCents <= 0) {
      return { success: false, alert: { type: 'error', message: 'Valor deve ser maior que zero' } }
    }

    // Get the first goal (for simplicity, could be improved with goal selection)
    const goal = goals[0]
    if (!goal) {
      return { success: false, alert: { type: 'error', message: 'Nenhuma meta encontrada' } }
    }

    // Calculate distribution using algorithm
    const currentSquareValues = squares.map(s => s.current_cents)
    const distribution = calculateDepositDistribution(
      amountCents,
      currentSquareValues,
      goal.initial_value_cents,
      goal.num_deposits
    )

    // Check if deposit exceeds remainder
    if (distribution.alert.type === 'exceeds_remainder') {
      return { success: false, alert: distribution.alert }
    }

    // Apply the distribution to squares
    const newSquares = distribution.squaresToUpdate.map((val, idx) => {
      const target = goal.initial_value_cents * (idx + 1)
      return {
        id: idx + 1,
        value_cents: target,
        current_cents: val,
        state: val >= target ? 'quitado' : (val > 0 ? 'parcial' : 'aberto'),
      }
    })

    // Save deposit to database
    try {
      const { error: dbError } = await supa
        .from('deposits')
        .insert({
          user_id: user.id,
          goal_id: goal.id,
          amount_cents: amountCents,
        })

      if (dbError) throw dbError

      // Update state
      setSquares(newSquares)

      // Add to history
      const depositRecord: Deposit = {
        id: Math.random().toString(36).substr(2, 9),
        user_id: user.id,
        goal_id: goal.id,
        amount_cents: amountCents,
        created_at: new Date().toISOString(),
      }
      setDepositHistory(prev => [...prev, depositRecord])

      return {
        success: true,
        alert: distribution.alert,
        squares: newSquares,
      }
    } catch (err: any) {
      console.error('Erro ao registrar depósito:', err)
      return { success: false, alert: { type: 'error', message: err.message } }
    }
  }

  // Undo last deposit
  const undoLastDeposit = async () => {
    if (!user) {
      return { success: false, previousSquares: squares }
    }

    // Get the last deposit from history
    const lastDeposit = depositHistory[depositHistory.length - 1]
    if (!lastDeposit) {
      return { success: false, previousSquares: squares }
    }

    try {
      // Remove from database
      const { error: dbError } = await supa
        .from('deposits')
        .delete()
        .eq('id', lastDeposit.id)
        .eq('goal_id', goal?.id)

      if (dbError) throw dbError

      // Recalculate squares based on remaining deposits
      const remainingDeposits = depositHistory.filter(d => d.id !== lastDeposit.id)
      const goal = goals[0]
      const recalculatedSquares = recalculateSquaresFromDeposits(
        remainingDeposits.map(d => ({ amount_cents: d.amount_cents })),
        goal?.initial_value_cents ?? 0,
        goal?.num_deposits ?? 0
      )

      setSquares(recalculatedSquares)

      // Recalculate progress
      const totalDeposited = remainingDeposits.reduce((sum, d) => sum + d.amount_cents, 0)
      const remainingCents = (goal?.total_cents ?? 0) - totalDeposited
      const progressPercent = goal?.total_cents 
        ? Math.round((totalDeposited / goal.total_cents) * 100) 
        : 0

      setProgress({
        totalDepositedCents: totalDeposited,
        remainingCents,
        progressPercent,
        weeklyGoalCents: progress.weeklyGoalCents,
        squares: recalculatedSquares,
      })

      return { success: true, previousSquares: recalculatedSquares }
    } catch (err: any) {
      console.error('Erro ao desfazer depósito:', err)
      return { success: false, previousSquares: squares }
    }
  }

  // Initial calculation when goals change
  useEffect(() => {
    if (goals.length > 0 && user) {
      const goal = goals[0]
      const calculatedSquares = recalculateSquaresFromDeposits(
        depositHistory.map(d => ({ amount_cents: d.amount_cents })),
        goal.initial_value_cents,
        goal.num_deposits
      )

      const weeklyGoal = calculateWeeklyGoal(
        goal.final_date,
        goal.initial_value_cents,
        goal.num_deposits
      )

      const totalDeposited = depositHistory.reduce((sum, d) => sum + d.amount_cents, 0)
      const remainingCents = goal.total_cents - totalDeposited
      const progressPercent = goal.total_cents
        ? Math.round((totalDeposited / goal.total_cents) * 100)
        : 0

      setSquares(calculatedSquares)
      setProgress({
        totalDepositedCents: totalDeposited,
        remainingCents,
        progressPercent,
        weeklyGoalCents: weeklyGoal,
        squares: calculatedSquares,
      })
    }
  }, [goals, depositHistory, user])

  return (
    <DepositContext.Value
      value={{
        squares,
        progress,
        loading: false,
        error,
        recordDeposit,
        undoLastDeposit,
      }}
    >
      {children}
    </DepositContext.Value>
  )
}

// Root Provider that combines all
export const BoraGuardarProvider = ({ goals, children }: { goals?: Goal[]; children: ReactNode }) => {
  return (
    <AuthProvider>
      <MetaProvider>
        <DepositProvider goals={goals ?? []}>
          {children}
        </DepositProvider>
      </MetaProvider>
    </AuthProvider>
  )
}

// Useful hook for getting current goal
export const useCurrentGoal = (): Goal | undefined => {
  const { goals } = useMeta()
  return goals[0]
}

// Hook for goal status from the view
export const useGoalStatus = (goalId?: string) => {
  const { data: status } = supa.from('goal_status').select('*').eq('goal_id', goalId).single()
  return status
}