/**
 * Claves con las que Auth.js cifra/descifra la cookie de sesión.
 *
 * `AUTH_SECRET` es la clave vigente (con la que se emiten las cookies nuevas).
 * `AUTH_SECRET_PREVIOUS` permite descifrar cookies emitidas antes de una rotación
 * planificada sin cerrar la sesión a todos los usuarios de golpe. El orden importa:
 * Auth.js cifra siempre con la primera clave y prueba todas al descifrar.
 */
export function secretosDeSesion(env: Record<string, string | undefined> = process.env): string[] {
  const actual = (env.AUTH_SECRET || env.NEXTAUTH_SECRET || "").trim();
  const anterior = (env.AUTH_SECRET_PREVIOUS || "").trim();
  return [actual, anterior].filter(
    (valor, indice, lista) => Boolean(valor) && lista.indexOf(valor) === indice,
  );
}
