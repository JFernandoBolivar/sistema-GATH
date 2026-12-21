/** Ordena grados numéricos por valor (1, 2, …, 9, 10) y deja los no numéricos al final. */
export function compararGrados(a: string, b: string): number {
  const textoA = (a ?? "").trim();
  const textoB = (b ?? "").trim();
  const aNumerico = /^\d+$/.test(textoA);
  const bNumerico = /^\d+$/.test(textoB);
  if (aNumerico && bNumerico) return Number(textoA) - Number(textoB);
  if (aNumerico) return -1;
  if (bNumerico) return 1;
  return textoA.localeCompare(textoB, "es", { numeric: true, sensitivity: "base" });
}

export function ordenarGrados<T extends { nombre: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => compararGrados(a.nombre, b.nombre));
}
