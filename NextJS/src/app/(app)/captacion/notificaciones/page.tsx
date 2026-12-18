import { redirect } from "next/navigation";

import { RUTA_NOTIFICACIONES_PERSONAL } from "@/shared/lib/administracion-sistema";

/** Las notificaciones son una sola bandeja por usuario: las rutas por área redirigen a la canónica. */
export default function Page() {
  redirect(RUTA_NOTIFICACIONES_PERSONAL);
}
