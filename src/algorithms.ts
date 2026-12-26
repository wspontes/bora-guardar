// Quadrados V, 2V ... NV. Devolve quanto falta em cada um após os depósitos (centavos).
export function remaining(v: number, n: number, deposits: number[]) {
  const rem = Array.from({ length: n }, (_, i) => v * (i + 1))
  for (const d of deposits) apply(rem, d)
  return rem
}

function apply(rem: number[], amount: number) {
  const exact = rem.indexOf(amount)
  if (exact >= 0) { rem[exact] = 0; return }
  const combo = fewest(rem, amount)
  if (combo) { combo.forEach(i => (rem[i] = 0)); return }
  let left = amount
  for (let i = rem.length - 1; i >= 0; i--)
    if (rem[i] > 0 && rem[i] <= left) { left -= rem[i]; rem[i] = 0 }
  // o que sobrou é menor que qualquer quadrado aberto: fica parcial no próximo
  const next = rem.findIndex(r => r > 0)
  if (next >= 0) rem[next] -= left
}

// menor número de quadrados cuja soma fecha exatamente o valor
function fewest(rem: number[], amount: number): number[] | null {
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)
  const items = rem.map((r, i) => ({ r, i })).filter(x => x.r > 0 && x.r < amount)
  const g = items.reduce((a, x) => gcd(a, x.r), amount)
  const t = amount / g
  if (t > 200000) return null
  const best = new Array<number>(t + 1).fill(Infinity)
  best[0] = 0
  const used = items.map(({ r }) => {
    const w = r / g, mark = new Uint8Array(t + 1)
    for (let s = t; s >= w; s--)
      if (best[s - w] + 1 < best[s]) { best[s] = best[s - w] + 1; mark[s] = 1 }
    return mark
  })
  if (best[t] === Infinity) return null
  const out: number[] = []
  for (let k = items.length - 1, s = t; k >= 0 && s > 0; k--)
    if (used[k][s]) { out.push(items[k].i); s -= items[k].r / g }
  return out
}
