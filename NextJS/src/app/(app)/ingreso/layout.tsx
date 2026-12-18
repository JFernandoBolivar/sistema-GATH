import type { ReactNode } from "react";
import PersonalLayout from "../personal/layout";

/** El resumen de ingreso vive dentro de «Gestión de Trabajadores → Ingreso de personal». */
export default function Layout({ children }: Readonly<{ children: ReactNode }>) {
  return <PersonalLayout>{children}</PersonalLayout>;
}
