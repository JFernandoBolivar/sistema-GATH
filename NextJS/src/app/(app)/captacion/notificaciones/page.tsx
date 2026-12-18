import { redirect } from "next/navigation";

/** Las notificaciones son una sola bandeja por usuario: las rutas por área redirigen a la canónica. */
export default function Page() {
  redirect("/personal/notificaciones");
}
