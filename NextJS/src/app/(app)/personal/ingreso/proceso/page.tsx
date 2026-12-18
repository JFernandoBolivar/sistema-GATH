import { redirect } from "next/navigation";

import { RUTA_PROCESO_INGRESO } from "@/shared/lib/administracion-sistema";

/** Ruta antigua: «Proceso de ingreso» ahora vive solo en Configuración. Redirige para conservar enlaces guardados. */
export default function Page() {
  redirect(RUTA_PROCESO_INGRESO);
}
