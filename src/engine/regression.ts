/**
 * Regressão ridge (mínimos quadrados com regularização L2) para várias saídas.
 * As colunas são padronizadas (média 0, desvio 1) antes do ajuste, para que
 * lambda tenha o mesmo efeito em todas; o intercepto não é penalizado.
 *
 * `minStd` é um piso para o desvio usado na padronização: uma coluna quase
 * constante na calibração (ex.: cabeça parada) não é ampliada até virar
 * ruído com peso enorme, o que faria a previsão disparar quando ela variar.
 * A penalidade efetiva é lambda × n, ou seja, lambda é relativo ao nº de amostras.
 */

export interface RidgeModel {
  mean: number[];
  std: number[];
  /** weights[saída] = [intercepto, w1, w2, ...] na escala padronizada. */
  weights: number[][];
}

export function fitRidge(X: number[][], Y: number[][], lambda: number, minStd = 0): RidgeModel {
  const n = X.length;
  if (n === 0) throw new Error('fitRidge: sem amostras');
  const d = X[0].length;
  const outputs = Y[0].length;

  const mean = new Array<number>(d).fill(0);
  const std = new Array<number>(d).fill(0);
  for (const row of X) for (let j = 0; j < d; j++) mean[j] += row[j] / n;
  for (const row of X) for (let j = 0; j < d; j++) std[j] += (row[j] - mean[j]) ** 2 / n;
  for (let j = 0; j < d; j++) {
    std[j] = Math.max(Math.sqrt(std[j]), minStd);
    if (std[j] < 1e-9) std[j] = 1; // coluna constante: fica ~0 depois de centrar
  }

  // Matriz de projeto com intercepto: Z = [1, (x - média) / desvio]
  const Z = X.map((row) => [1, ...row.map((v, j) => (v - mean[j]) / std[j])]);
  const p = d + 1;

  const A: number[][] = Array.from({ length: p }, () => new Array<number>(p).fill(0));
  for (const z of Z) for (let i = 0; i < p; i++) for (let j = 0; j < p; j++) A[i][j] += z[i] * z[j];
  for (let i = 1; i < p; i++) A[i][i] += lambda * n;

  const weights: number[][] = [];
  for (let o = 0; o < outputs; o++) {
    const b = new Array<number>(p).fill(0);
    for (let k = 0; k < n; k++) for (let i = 0; i < p; i++) b[i] += Z[k][i] * Y[k][o];
    weights.push(solve(A, b));
  }
  return { mean, std, weights };
}

export function predictRidge(model: RidgeModel, x: number[]): number[] {
  const z = [1, ...x.map((v, j) => (v - model.mean[j]) / model.std[j])];
  return model.weights.map((w) => w.reduce((acc, wi, i) => acc + wi * z[i], 0));
}

/** Eliminação de Gauss com pivoteamento parcial. Não altera A nem b. */
export function solve(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let pivot = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[pivot][c])) pivot = r;
    if (Math.abs(M[pivot][c]) < 1e-12) throw new Error('solve: sistema singular');
    [M[c], M[pivot]] = [M[pivot], M[c]];
    for (let r = c + 1; r < n; r++) {
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = M[r][n];
    for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k];
    x[r] = s / M[r][r];
  }
  return x;
}
