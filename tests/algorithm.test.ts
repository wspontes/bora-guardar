import {
  calculateTotal,
  generateSquareValues,
  calculateDepositDistribution,
  recalculateSquaresFromDeposits,
  calculateWeeklyGoal,
} from '../src/algorithms'

describe('Bora Guardar - Algorithm Tests', () => {
  const V = 1000 // R$ 10,00
  const N = 5 // 5 quadrados
  const total = calculateTotal(V, N)

  test('fórmula total: V × N × (N+1) / 2', () => {
    // V=1000, N=5 → 1000 × 5 × 6 / 2 = 15000
    expect(total).toBe(15000)
  })

  test('gera valores dos quadrados corretos', () => {
    const squares = generateSquareValues(V, N)
    expect(squares).toEqual([1000, 2000, 3000, 4000, 5000])
  })

  test('regra 1: depósito exato em quadrado aberto deve quitar', () => {
    const currentSquares = Array(N).fill(0) // todos abertos
    const deposit = V // 1000 - valor exato do primeiro quadrado
    const result = calculateDepositDistribution(deposit, currentSquares, V, N)

    expect(result.alert.type).toBe('ok')
    expect(result.remainingCents).toBe(0)
    // O quadrado 0 (valor 1000) deveria estar quitado
    expect(result.squaresToUpdate[0]).toBe(1000)
  })

  test('regra 2: combinação de quadrados para fechar valor', () => {
    const currentSquares = Array(N).fill(0) // todos abertos
    // Depósito de 3000 = 2000 + 1000 (quadrados 2 + 1)
    const deposit = 2000 + 1000
    const result = calculateDepositDistribution(deposit, currentSquares, V, N)

    expect(result.alert.type).toBe('ok')
    expect(result.remainingCents).toBe(0)
    // Os quadrados 1 e 0 (valores 2000 e 1000) deveriam ser quitados
    expect(result.squaresToUpdate[0]).toBe(2000) // quadrado 2
    expect(result.squaresToUpdate[1]).toBe(1000) // quadrado 1
  })

  test('regra 3: fallback com resto em quadrado maior', () => {
    const currentSquares = Array(N).fill(0) // todos abertos
    // Depósito de 2500 - não tem combinação exata
    const deposit = 2500
    const result = calculateDepositDistribution(deposit, currentSquares, V, N)

    // A regra 3 deve retornar um alerta de combinação customizada
    expect(result.alert.type).toBe('custom_combination')
    // Deve haver um resto não atribuído
    expect(result.remainingCents).toBeGreaterThan(0)
    // A mensagem deve indicar resto em quadrado maior
    expect(result.alert.message).toContain('resto')
    expect(result.alert.message).toContain('quadrado maior')
  })

  test('depósito excedente deve gerar alerta', () => {
    const currentSquares = Array(N).fill(0)
    const deposit = 99999 // muito maior que o total de 15000
    const result = calculateDepositDistribution(deposit, currentSquares, V, N)

    expect(result.alert.type).toBe('exceeds_remainder')
    expect(result.alert.message).toContain('excede')
  })

  test('depósito zero ou negativo deve retornar erro', () => {
    const currentSquares = Array(N).fill(0)
    
    expect(() => calculateDepositDistribution(0, currentSquares, V, N)).not.toThrow()
    const resultZero = calculateDepositDistribution(0, currentSquares, V, N)
    expect(resultZero.alert.type).toBe('ok')
    expect(resultZero.message).toContain('maior que zero')

    // Negative should also be handled
    const resultNeg = calculateDepositDistribution(-100, currentSquares, V, N)
    expect(resultNeg.alert.type).toBe('ok')
  })

  test('progresso semanal baseado na data final', () => {
    const futureDate = '2025-12-31'
    const weekly = calculateWeeklyGoal(futureDate, V, N)
    
    // Deve retornar um valor positivo (ano inteiro à frente)
    expect(weekly).toBeGreaterThan(0)
  })

  test('recalcular squares a partir do histórico de depósitos', () => {
    const depositsHistory = [
      { amount_cents: 1000 },
      { amount_cents: 2000 },
      { amount_cents: 3000 },
    ]
    
    const squares = recalculateSquaresFromDeposits(depositsHistory, V, N)
    
    // Deve retornar array com N quadrados
    expect(squares).toHaveLength(N)
    
    // A soma dos current_cents deveria ser <= total
    const totalCurrent = squares.reduce((sum, s) => sum + s.current_cents, 0)
    expect(totalCurrent).toBeLessThanOrEqual(total)
  })

  test('cases extremos: N = 1 (apenas um quadrado)', () => {
    const oneSquareTotal = calculateTotal(V, 1)
    expect(oneSquareTotal).toBe(V) // V × 1 × 2 / 2 = V
    
    const currentSquares = [0] // um quadrado aberto
    const result = calculateDepositDistribution(V, currentSquares, V, 1)
    
    // Depósito exato deve quitar o único quadrado
    expect(result.alert.type).toBe('ok')
    expect(result.squaresToUpdate[0]).toBe(V)
  })

  test('cases extremos: depósito igual ao total da meta', () => {
    const currentSquares = Array(N).fill(0)
    const result = calculateDepositDistribution(total, currentSquares, V, N)
    
    // Depósito total deve deixar todos os quadrados quitados
    expect(result.alert.type).toBe('ok')
    expect(result.remainingCents).toBe(0)
    
    // Todos os quadrados deveriam ter seus valores completos
    result.squaresToUpdate.forEach((val, idx) => {
      expect(val).toBe(V * (idx + 1)) // 1000, 2000, 3000, 4000, 5000
    })
  })
})