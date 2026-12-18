import { redirect } from "next/navigation";

/** Ruta antigua: «Proceso de ingreso» ahora vive solo en Configuración. Redirige para conservar enlaces guardados. */
export default function Page() {
  redirect("/configuracion/proceso-ingreso");
}
