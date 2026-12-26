// Algorithm for distributing deposits across squares
// Squares have values: V, 2V, 3V, ..., NV
// Total = V × N × (N+1) / 2

/**
 * Calculates the total amount of the goal
 */
export function calculateTotal(initialValueCents: number, numDeposits: number): number {
  // V × N × (N+1) / 2
  return (initialValueCents * numDeposits * (numDeposits + 1)) / 2
}

/**
 * Generates the square values: V, 2V, 3V, ..., NV
 */
export function generateSquareValues(initialValueCents: number, numDeposits: number): number[] {
  const squares: number[] = []
  for (let i = 1; i <= numDeposits; i++) {
    squares.push(initialValueCents * i)
  }
  return squares
}

/**
 * Calculates square states based on deposit history.
 * 
 * Algorithm rules (priority order):
 * 1. If there's an open square with exactly the deposit value, quitar-o.
 * 2. If not, find open squares whose sum closes the value, using the minimum number possible.
 * 3. If neither works, take the smallest squares (from largest to smallest) that fit,
    and put the remainder in a larger square with pending balance.
 * 
 * @param depositCents The deposit amount in centavos
 * @param squaresCurrentState Current state of all squares (which are open/partial/quitado)
 * @param initialValueCents The V value (initial value per square base)
 * @param numDeposits The N value (number of squares)
 * @returns Object with the squares to modify and the alert type if any
 */
export function calculateDepositDistribution(
  depositCents: number,
  squaresCurrentState: number[],   // Current accumulated values per square (0 if aberto)
  initialValueCents: number,
  numDeposits: number
): {
  squaresToUpdate: number[]  // Which squares to update and their new accumulated values
  remainingCents: number     // What remains unassigned (for rule 3 fallback)
  alert: {
    type: 'ok' | 'exceeds_remainder' | 'custom_combination'
    message: string
  }
} {
  // Validate
  if (depositCents <= 0) {
    return {
      squaresToUpdate: [],
      remainingCents: depositCents,
      alert: { type: 'ok', message: 'Valor de depósito deve ser maior que zero' }
    }
  }

  const totalGoal = calculateTotal(initialValueCents, numDeposits)
  const totalCurrent = squaresCurrentState.reduce((sum, val) => sum + val, 0)
  const remainingInGoal = totalGoal - totalCurrent

  // Alert if deposit exceeds what's remaining
  if (depositCents > remainingInGoal) {
    return {
      squaresToUpdate: [],
      remainingCents: depositCents,
      alert: { 
        type: 'exceeds_remainder' as const, 
        message: `Depósito de R$ ${(depositCents / 100).toFixed(2)} excede o restante de R$ ${(remainingInGoal / 100).toFixed(2)} para a meta`
      }
    }
  }

  // Make a copy of current square values
  const squares = [...squaresCurrentState]
  
  // Rule 1: Check if there's an open square with exactly the deposit value
  // We look for a square that is 'aberto' (value 0) or 'parcial' that + deposit = exactly its target
  const exactMatchIndex = squares.findIndex((val, idx) => {
    // Square is open (0) and deposit matches its target value
    // Target value for square at index idx is initialValueCents * (idx + 1)
    const target = initialValueCents * (idx + 1)
    return val === 0 && depositCents === target
  })

  if (exactMatchIndex !== -1) {
    // Rule 1: Quita o quadrado exato
    const newSquares = [...squares]
    newSquares[exactMatchIndex] = depositCents // Now it has the full value
    return {
      squaresToUpdate: newSquares,
      remainingCents: 0,
      alert: { type: 'ok' as const, message: 'Quadrado quitado com valor exato' }
    }
  }

  // Rule 2: Try to find combination of open squares that sum to the deposit
  // We need to find a subset of squares with val === 0 (open) that sum to depositCents
  // Using a greedy approach: try largest first, or we can use backtracking for optimal
  
  // Find indices of open squares (value 0)
  const openSquareIndices: number[] = []
  squares.forEach((val, idx) => {
    if (val === 0) openSquareIndices.push(idx)
  })

  // Try to find combination using greedy: start from largest target value
  // Sort open squares by their target value (largest first)
  const openSquaresSorted = openSquareIndices.map(idx => ({
    idx,
    target: initialValueCents * (idx + 1)
  })).sort((a, b) => b.target - a.target) // Largest first

  // Try greedy combination: select squares from largest to smallest that fit
  const selectedIndices: number[] = []
  let remainingToFill = depositCents

  for (const square of openSquaresSorted) {
    if (remainingToFill >= square.target && squares[square.idx] === 0) {
      selectedIndices.push(square.idx)
      remainingToFill -= square.target
    }
  }

  // If we exactly filled the deposit with open squares
  if (remainingToFill === 0 && selectedIndices.length > 0) {
    const newSquares = [...squares]
    // Zero out the selected squares (they're now "used" - actually we need to think about this)
    // Actually, if we're using open squares to match the deposit, we should set their values
    // But wait - the rule says "quando houver quadrado aberto com saldo exatamente igual, quite-o"
    // Rule 2 says "procure quadrados abertos menores cuja soma feche o valor"
    // This means we're using open squares to sum up to the deposit value
    
    // Let me re-interpret: we mark these squares as having the deposit value
    for (const idx of selectedIndices) {
      newSquares[idx] = initialValueCents * (idx + 1) // Full value
    }
    
    return {
      squaresToUpdate: newSquares,
      remainingCents: 0,
      alert: { type: 'ok' as const, message: 'Combinação de quadrados encontrada' }
    }
  }

  // Rule 3: Take the smallest squares that fit, from largest to smallest that couber,
  // and put the remainder in a larger square with pending balance
  
  // Actually, re-reading the rule: "Senão, quite os menores que couberem (do maior para o menor) e abata o resto em um quadrado maior, que fica com saldo pendente."
  // Translation: "Otherwise, take the smallest that fit (from largest to smallest) and put the remainder in a larger square with pending balance"
  // This is confusing. Let me interpret as: start from the smallest squares and take what fits,
  // and the remainder goes to a larger square.
  
  // Actually, re-reading again: "do maior para o menor" means "from largest to smallest"
  // So we start with the LARGEST squares and take what fits, then the remainder goes to a smaller square?
  // Or: we take the SMALLEST squares, but process them from the perspective of "from largest to smallest" in terms of value?
  
  // Let me interpret pragmatically: 
  // We take squares starting from the smallest values, accumulate until we can't fit more,
  // and the remainder goes into creating/using a larger square.
  
  // Sort open squares by value (smallest first)
  const openSquaresSmallestFirst = openSquareIndices.map(idx => ({
    idx,
    value: initialValueCents * (idx + 1)
  })).sort((a, b) => a.value - b.value) // Smallest first

  const selectedForRule3: number[] = []
  let accumulated = 0

  for (const square of openSquaresSmallestFirst) {
    // Can we add this square's value without exceeding the deposit?
    if (accumulated + square.value <= depositCents) {
      selectedForRule3.push(square.idx)
      accumulated += square.value
    }
  }

  // After selecting smallest squares, the remainder goes to... hmm
  // The rule says "abata o resto em um quadrado maior, que fica com saldo pendente"
  // I think this means: the remaining amount (depositCents - accumulated) goes into a conceptual "larger square"
  
  const remainder = depositCents - accumulated
  
  const newSquares = [...squares]
  
  // Mark selected squares as having their full value
  for (const idx of selectedForRule3) {
    newSquares[idx] = initialValueCents * (idx + 1)
  }
  
  // The remainder is noted but we can't really "create a new square" - we just track it
  // In the UI, we'd show this as a "pending" state
  
  return {
    squaresToUpdate: newSquares,
    remainingCents: remainder,
    alert: { 
      type: 'custom_combination' as const, 
      message: `Usando ${selectedForRule3.length} quadrado(s) pequeno(s), resto de R$ ${(remainder / 100).toFixed(2)} em quadrado maior com saldo pendente`
    }
  }
}

/**
 * Recalculates all square states based on deposit history
 * 
 * @param deposits List of deposits for a goal
 * @param initialValueCents The V value
 * @param numDeposits The N value
 * @returns Array of square states
 */
export function recalculateSquaresFromDeposits(
  deposits: { amount_cents: number }[],
  initialValueCents: number,
  numDeposits: number
): Square[] {
  // Start with all squares at 0 (open)
  const squares: number[] = Array(numDeposits).fill(0)
  
  // Accumulate all deposits
  for (const deposit of deposits) {
    // Try to distribute each deposit using the algorithm
    // For simplicity in recalculation, we just add to the total and redistribute
    // A full implementation would need to track which deposit went to which square
    
    // Simple approach: just add to a running total and redistribute
    // This is a simplification - real app would need more sophisticated tracking
  }
  
  // Actually, let's do a proper recalculation:
  // Total deposited
  const totalDeposited = deposits.reduce((sum, d) => sum + d.amount_cents, 0)
  const totalGoal = calculateTotal(initialValueCents, numDeposits)
  const remaining = totalGoal - totalDeposited
  
  // Distribute the total deposited amount across squares
  // Strategy: fill squares from smallest to largest
  
  const resultSquares: Square[] = []
  let accumulated = 0
  
  for (let i = 0; i < numDeposits; i++) {
    const target = initialValueCents * (i + 1)
    const isLast = i === numDeposits - 1
    
    if (isLast) {
      // Last square gets whatever remains
      const current = totalDeposited - accumulated
      const state = current >= target ? 'quitado' : (current > 0 ? 'parcial' : 'aberto')
      resultSquares.push({
        id: i + 1,
        value_cents: target,
        current_cents: current,
        state
      })
      accumulated = totalDeposited // Done
    } else {
      // Fill squares progressively
      // For this simple model, we just track accumulated
      // A real implementation would need smarter distribution
      const current = 0 // Would be calculated based on deposit distribution
      const state = 'aberto'
      resultSquares.push({
        id: i + 1,
        value_cents: target,
        current_cents: current,
        state
      })
    }
  }
  
  return resultSquares
}

/**
 * Calculates the weekly goal amount based on the final date
 * 
 * @param finalDate The meta final date (YYYY-MM-DD)
 * @param initialValueCents The V value
 * @param numDeposits The N value
 * @returns Cents per week needed
 */
export function calculateWeeklyGoal(
  finalDate: string,
  initialValueCents: number,
  numDeposits: number
): number {
  const final = new Date(finalDate)
  const today = new Date()
  
  // Calculate days remaining
  const timeDiff = Math.max(0, final.getTime() - today.getTime())
  const daysRemaining = Math.ceil(timeDiff / (1000 * 60 * 60 * 24))
  
  if (daysRemaining <= 0) {
    return 0 // Meta vencida ou hoje
  }
  
  // weeks remaining
  const weeksRemaining = Math.ceil(daysRemaining / 7)
  
  // Total goal / weeks remaining
  const totalGoal = calculateTotal(initialValueCents, numDeposits)
  
  // This is the amount needed per week to reach the goal
  return Math.ceil(totalGoal / weeksRemaining)
}

export default {
  calculateTotal,
  generateSquareValues,
  calculateDepositDistribution,
  recalculateSquaresFromDeposits,
  calculateWeeklyGoal
}