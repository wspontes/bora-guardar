// Database types for Bora Guardar

// Goals table
export interface Goal {
  id: string
  user_id: string
  initial_value_cents: number  // V - valor inicial em centavos
  num_deposits: number          // N - quantidade de depósitos/quadrados
  final_date: string            // Data final da meta (YYYY-MM-DD)
  total_cents: number           // V × N × (N+1) / 2 - total da meta
  created_at: string
  updated_at: string
}

// Deposits table
export interface Deposit {
  id: string
  user_id: string
  goal_id: string
  amount_cents: number          // Valor do depósito em centavos
  created_at: string
}

// Square state - calculated from deposits
export type SquareState = 'aberto' | 'parcial' | 'quitado'

export interface Square {
  id: number           // Índice (1-based): 1V, 2V, 3V, ... NV
  value_cents: number  // Valor do quadrado (index * V)
  current_cents: number // Valor acumulado naquele quadrado
  state: SquareState   // aberto, parcial ou quitado
  // Para "parcial": pode haver um breakdown de quais depósitos compõem esse valor
}

// Progress calculation
export interface GoalProgress {
  totalDepositedCents: number
  remainingCents: number
  progressPercent: number
  weeklyGoalCents: number   // Quanto guardar por semana até a data
  squares: Square[]
}

// Alert types
export enum DepositAlertType {
  OK = 'ok',
  EXCEEDS_REMAINDER = 'exceeds_remainder',
  CUSTOM_COMBINATION = 'custom_combination'
}

export interface DepositAlert {
  type: DepositAlertType
  message: string
  suggestedSquares?: Square[]
}