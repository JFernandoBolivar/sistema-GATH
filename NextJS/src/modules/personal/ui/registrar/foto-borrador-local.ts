import type { TipoRegistro } from "../../application/dtos/borrador-registro-dto";

const DB_NOMBRE = "gath_registro_borradores";
const DB_VERSION = 1;
const STORE_FOTOS = "fotos";

interface FotoGuardada {
  clave: string;
  blob: Blob;
  tipo: string;
  nombre: string;
  guardadoEn: string;
}

function claveFoto(usuarioCedula: string, tipo: TipoRegistro): string {
  return `${usuarioCedula || "anon"}:${tipo}`;
}

function abrirDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB no está disponible."));
      return;
    }
    const peticion = window.indexedDB.open(DB_NOMBRE, DB_VERSION);
    peticion.onupgradeneeded = () => {
      const db = peticion.result;
      if (!db.objectStoreNames.contains(STORE_FOTOS)) {
        db.createObjectStore(STORE_FOTOS, { keyPath: "clave" });
      }
    };
    peticion.onsuccess = () => resolve(peticion.result);
    peticion.onerror = () => reject(peticion.error ?? new Error("Error al abrir IndexedDB."));
  });
}

function vigente(guardadoEn: string | undefined, dias: number): boolean {
  if (!guardadoEn) return false;
  const fecha = new Date(guardadoEn).getTime();
  if (!Number.isFinite(fecha)) return false;
  return Date.now() - fecha <= Math.max(1, dias) * 24 * 60 * 60 * 1000;
}

export async function guardarFotoBorrador(
  usuarioCedula: string,
  tipo: TipoRegistro,
  archivo: File,
): Promise<boolean> {
  try {
    const db = await abrirDb();
    return await new Promise<boolean>((resolve) => {
      const tx = db.transaction(STORE_FOTOS, "readwrite");
      const registro: FotoGuardada = {
        clave: claveFoto(usuarioCedula, tipo),
        blob: archivo,
        tipo: archivo.type || "image/jpeg",
        nombre: archivo.name || "foto-registro.jpg",
        guardadoEn: new Date().toISOString(),
      };
      const req = tx.objectStore(STORE_FOTOS).put(registro);
      req.onsuccess = () => resolve(true);
      req.onerror = () => resolve(false);
    });
  } catch {
    return false;
  }
}

export async function recuperarFotoBorrador(
  usuarioCedula: string,
  tipo: TipoRegistro,
  diasVigencia: number,
): Promise<File | null> {
  try {
    const db = await abrirDb();
    return await new Promise<File | null>((resolve) => {
      const tx = db.transaction(STORE_FOTOS, "readonly");
      const store = tx.objectStore(STORE_FOTOS);
      const clave = claveFoto(usuarioCedula, tipo);
      const req = store.get(clave);
      req.onsuccess = () => {
        const registro = req.result as FotoGuardada | undefined;
        if (!registro?.blob || !vigente(registro.guardadoEn, diasVigencia)) {
          if (registro) store.delete(clave);
          resolve(null);
          return;
        }
        resolve(
          new File([registro.blob], registro.nombre, {
            type: registro.tipo,
            lastModified: new Date(registro.guardadoEn).getTime(),
          }),
        );
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function eliminarFotoBorrador(
  usuarioCedula: string,
  tipo: TipoRegistro,
): Promise<boolean> {
  try {
    const db = await abrirDb();
    return await new Promise<boolean>((resolve) => {
      const tx = db.transaction(STORE_FOTOS, "readwrite");
      const req = tx.objectStore(STORE_FOTOS).delete(claveFoto(usuarioCedula, tipo));
      req.onsuccess = () => resolve(true);
      req.onerror = () => resolve(false);
    });
  } catch {
    return false;
  }
}
