"use client";

/**
 * Detalle de un usuario (D4): cambiar rol, activar/desactivar con motivo,
 * restablecer acceso, cambiar correo de acceso (pantalla pendiente de D8),
 * overrides allow/deny y permiso efectivo calculado en el servidor.
 *
 * El frontend nunca calcula el permiso efectivo: muestra `permisos.efectivos`
 * tal como lo devuelve el motor IAM del backend (un deny siempre gana).
 */
import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  AlertTriangle,
  ArrowLeft,
  ExternalLink,
  KeyRound,
  Mail,
  Power,
  Save,
  ShieldCheck,
  UserCog,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { CONDICION_PASIVO } from "@/shared/domain/catalogos";

import { DialogoMotivoAccion } from "@/shared/ui/components/dialogo-motivo-accion";
import { Badge } from "@/shared/ui/components/badge";
import { Button } from "@/shared/ui/components/button";
import { Combobox } from "@/shared/ui/components/combobox";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/components/card";
import { Field } from "@/shared/ui/components/field";
import { Input } from "@/shared/ui/components/input";
import { Label } from "@/shared/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Skeleton } from "@/shared/ui/components/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";
import { tienePermiso } from "@/shared/lib/evaluador-iam";
import PageLayout from "@/components/layout/page-layout";

import { nombreModulo } from "./modulos-permisos";

import type { PermisoDTO, RolDTO, UsuarioDetalleDTO } from "../application/dtos/usuario-dto";
import {
  cambiarCorreoAccesoAction,
  cambiarEstadoUsuarioAction,
  editarUsuarioAction,
  getPermisosAction,
  getRolesAction,
  guardarOverridesAction,
  obtenerDetalleUsuarioAction,
  restablecerAccesoAction,
} from "../infrastructure/actions/usuario-actions";

type FuenteCorreo = "INSTITUCIONAL" | "ALTERNATIVO" | "OTRO";
type AccionMotivo =
  | { tipo: "rol" }
  | { tipo: "estado"; nuevo: boolean }
  | { tipo: "correo" }
  | { tipo: "restablecer" }
  | { tipo: "overrides" };

function fechaLegible(iso: string | null): string {
  if (!iso) return "—";
  const fecha = new Date(iso);
  return Number.isNaN(fecha.getTime())
    ? "—"
    : fecha.toLocaleString("es-VE", { dateStyle: "short", timeStyle: "short" });
}

/** Iniciales para el avatar del encabezado; nunca queda vacío. */
export function inicialesDe(nombres: string, apellidos: string): string {
  const iniciales = `${nombres.trim().charAt(0)}${apellidos.trim().charAt(0)}`.toUpperCase();
  return iniciales.trim() || "?";
}

/** Foto del trabajador si existe; si no hay foto (404) o no hay permiso, sus iniciales. */
function AvatarUsuario({
  cedula,
  nombres,
  apellidos,
}: {
  cedula: string;
  nombres: string;
  apellidos: string;
}) {
  const [sinFoto, setSinFoto] = useState(false);
  const clase =
    "flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 text-xl font-semibold text-primary";
  if (sinFoto || !cedula) {
    return (
      <div aria-hidden="true" className={clase}>
        {inicialesDe(nombres, apellidos)}
      </div>
    );
  }
  return (
    <div className={clase}>
      {/* Foto autenticada del mismo origen; `next/image` no reenvía cookies al optimizador. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/api/v1/personal/${encodeURIComponent(cedula)}/foto/`}
        alt={`Foto de ${nombres} ${apellidos}`}
        className="size-full object-cover"
        onError={() => setSinFoto(true)}
      />
    </div>
  );
}

export default function UsuarioDetallePage({ id }: { id: number }) {
  const { data: session } = useSession();
  const permisos = session?.user?.permisos;
  const puedeVer = tienePermiso(permisos, "identidad.ver_usuarios");
  const puedeEditar = tienePermiso(permisos, "identidad.editar_usuarios");
  const puedeEstado = tienePermiso(permisos, "identidad.desactivar_usuarios");
  const puedeRestablecer = tienePermiso(permisos, "identidad.restablecer_acceso");
  const puedeCorreo = tienePermiso(permisos, "identidad.cambiar_correo_acceso");
  const puedeOverrides = tienePermiso(permisos, "identidad.gestionar_permisos_individuales");
  const puedeCatalogo = puedeOverrides || tienePermiso(permisos, "identidad.listar_permisos");

  const [detalle, setDetalle] = useState<UsuarioDetalleDTO | null>(null);
  const [roles, setRoles] = useState<RolDTO[]>([]);
  const [catalogo, setCatalogo] = useState<PermisoDTO[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [cargando, startTransition] = useTransition();

  const [rolId, setRolId] = useState<string>("");
  const [fuenteCorreo, setFuenteCorreo] = useState<FuenteCorreo>("INSTITUCIONAL");
  const [fuenteCorreoInicial, setFuenteCorreoInicial] = useState<FuenteCorreo>("INSTITUCIONAL");
  const [correoOtro, setCorreoOtro] = useState("");
  const [allow, setAllow] = useState<string[]>([]);
  const [deny, setDeny] = useState<string[]>([]);
  const [nuevoAllow, setNuevoAllow] = useState("__none");
  const [nuevoDeny, setNuevoDeny] = useState("__none");
  const [accionMotivo, setAccionMotivo] = useState<AccionMotivo | null>(null);
  const [errorMotivo, setErrorMotivo] = useState<string | null>(null);
  const [erroresCampo, setErroresCampo] = useState<Record<string, string>>({});

  const mensajeDe = (
    errores: Record<string, string[]> | undefined,
    ...claves: string[]
  ): string | undefined => {
    for (const clave of claves) {
      const mensaje = errores?.[clave]?.join(" ");
      if (mensaje) return mensaje;
    }
    return undefined;
  };

  const ponerError = (campo: string, mensaje: string | undefined) => {
    if (!mensaje) return false;
    setErroresCampo((previo) => ({ ...previo, [campo]: mensaje }));
    return true;
  };

  const limpiarError = (campo: string) =>
    setErroresCampo((previo) => {
      if (!previo[campo]) return previo;
      const copia = { ...previo };
      delete copia[campo];
      return copia;
    });

  const cargar = () => {
    startTransition(async () => {
      setError(null);
      try {
        const datos = await obtenerDetalleUsuarioAction(id);
        if (datos && typeof datos === "object" && "error" in datos) {
          setError((datos as { error: string }).error);
          return;
        }
        const d = datos as UsuarioDetalleDTO;
        setDetalle(d);
        setRolId(d.rolId ? String(d.rolId) : "__none");
        setAllow(d.permisos.allow);
        setDeny(d.permisos.deny);
        const fuenteInicial: FuenteCorreo =
          d.condicion?.toUpperCase() === CONDICION_PASIVO ? "ALTERNATIVO" : "INSTITUCIONAL";
        setFuenteCorreoInicial(fuenteInicial);
        setFuenteCorreo(fuenteInicial);
        setCorreoOtro("");
      } catch {
        setError("No fue posible cargar el usuario.");
      }
    });
  };

  useEffect(() => {
    if (!puedeVer) return;
    cargar();
    const catalogos: Promise<[RolDTO[], PermisoDTO[]]> = puedeCatalogo
      ? Promise.all([getRolesAction(), getPermisosAction().catch(() => [] as PermisoDTO[])])
      : getRolesAction().then((r) => [r, [] as PermisoDTO[]] as [RolDTO[], PermisoDTO[]]);
    catalogos
      .then(([r, p]) => {
        setRoles(r);
        setCatalogo(p);
      })
      .catch(() => setError("No fue posible cargar los catálogos."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puedeVer, puedeCatalogo, id]);

  const volverAUsuarios = (
    <Link
      href="/usuarios"
      className="inline-flex w-fit items-center gap-1.5 rounded-sm text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
    >
      <ArrowLeft className="size-4" aria-hidden="true" /> Volver a Usuarios
    </Link>
  );

  if (!puedeVer) {
    return (
      <PageLayout migas={volverAUsuarios} title="Detalle del usuario">
        <p
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive"
        >
          No tiene el permiso «identidad.ver_usuarios» para consultar este usuario.
        </p>
      </PageLayout>
    );
  }

  const abrirMotivo = (accion: AccionMotivo) => {
    setErrorMotivo(null);
    if (accion.tipo === "correo") {
      if (fuenteCorreo === "OTRO" && correoOtro.trim() === "") {
        ponerError("correoOtro", "Indique el correo a utilizar.");
        return;
      }
      limpiarError("correoOtro");
    }
    setAccionMotivo(accion);
  };

  const cerrarMotivo = () => {
    setAccionMotivo(null);
    setErrorMotivo(null);
  };

  const confirmarMotivo = (motivo: string) => {
    if (!detalle || !accionMotivo) return;
    const accion = accionMotivo;
    setErrorMotivo(null);
    startTransition(async () => {
      let resultado: unknown;
      if (accion.tipo === "rol") {
        resultado = await editarUsuarioAction(detalle.id, {
          rolId: rolId === "__none" ? null : Number(rolId),
          motivo,
        });
      } else if (accion.tipo === "estado") {
        resultado = await cambiarEstadoUsuarioAction(detalle.id, accion.nuevo, motivo);
      } else if (accion.tipo === "correo") {
        limpiarError("correoOtro");
        resultado = await cambiarCorreoAccesoAction(detalle.cedula, {
          fuente: fuenteCorreo,
          correo: fuenteCorreo === "OTRO" ? correoOtro : undefined,
          motivo,
        });
      } else if (accion.tipo === "restablecer") {
        resultado = await restablecerAccesoAction(detalle.id, motivo);
      } else {
        resultado = await guardarOverridesAction(detalle.id, { allow, deny, motivo });
      }

      if (resultado && typeof resultado === "object" && "error" in resultado) {
        const fallo = resultado as { error: string; errores?: Record<string, string[]> };
        if (accion.tipo === "correo") {
          const errorCorreo = mensajeDe(fallo.errores, "correo");
          if (errorCorreo) {
            ponerError("correoOtro", errorCorreo);
            setAccionMotivo(null);
            return;
          }
        }
        const errorEnMotivo = mensajeDe(fallo.errores, "motivo", "fuente");
        if (errorEnMotivo) setErrorMotivo(errorEnMotivo);
        else toast.error(fallo.error);
        return;
      }

      if (accion.tipo === "rol") {
        toast.success("Rol actualizado.");
      } else if (accion.tipo === "estado") {
        toast.success(accion.nuevo ? "Cuenta activada." : "Cuenta desactivada.");
      } else if (accion.tipo === "correo") {
        toast.success("Correo de acceso actualizado.");
        setCorreoOtro("");
      } else if (accion.tipo === "restablecer") {
        toast.success("Acceso restablecido: la contraseña inicial es la cédula.");
      } else {
        toast.success("Permisos individuales actualizados.");
      }
      setAccionMotivo(null);
      setErrorMotivo(null);
      cargar();
    });
  };

  // Respaldo legible sin mostrar el código: «ver_cargos» -> «Ver cargos».
  const nombrePermiso = (codigo: string): string => {
    const delCatalogo = catalogo.find((p) => p.codigo === codigo)?.nombre;
    if (delCatalogo) return delCatalogo;
    const accion = (codigo.split(".")[1] ?? codigo).replace(/_/g, " ").trim();
    return accion.charAt(0).toUpperCase() + accion.slice(1);
  };

  const opcionesDisponibles = catalogo.filter(
    (p) => !allow.includes(p.codigo) && !deny.includes(p.codigo),
  );
  const opcionesPorModulo = Object.entries(
    opcionesDisponibles.reduce<Record<string, PermisoDTO[]>>((grupos, p) => {
      const modulo = p.codigo.split(".")[0];
      (grupos[modulo] ??= []).push(p);
      return grupos;
    }, {}),
  ).sort(([a], [b]) => nombreModulo(a).localeCompare(nombreModulo(b), "es"));

  const gruposPermiso = opcionesPorModulo.map(([modulo, items]) => ({
    etiqueta: nombreModulo(modulo),
    opciones: items.map((p) => ({ value: p.codigo, label: p.nombre })),
  }));

  const nombreUsuario = detalle ? `${detalle.nombres} ${detalle.apellidos}` : "";
  const rolInicial = detalle ? (detalle.rolId ? String(detalle.rolId) : "__none") : "__none";
  const rolSucio = Boolean(detalle) && rolId !== rolInicial;
  const correoSucio =
    Boolean(detalle) &&
    (fuenteCorreo !== fuenteCorreoInicial || (fuenteCorreo === "OTRO" && correoOtro.trim() !== ""));
  const overridesSucios =
    Boolean(detalle) &&
    (JSON.stringify([...allow].sort()) !==
      JSON.stringify([...(detalle?.permisos.allow ?? [])].sort()) ||
      JSON.stringify([...deny].sort()) !==
        JSON.stringify([...(detalle?.permisos.deny ?? [])].sort()));

  const nombrePersona = nombreUsuario || "esta persona";
  const modalMotivo = (() => {
    if (!accionMotivo) return null;
    if (accionMotivo.tipo === "rol") {
      return {
        titulo: "Confirmar cambio de rol",
        descripcion:
          "Se actualizará el rol asignado y se aplicarán los permisos base del rol seleccionado.",
        etiquetaConfirmar: "Guardar rol",
        ayuda: "Explique por qué cambia el rol; quedará en la bitácora (mínimo 10 caracteres).",
        peligro: false,
      };
    }
    if (accionMotivo.tipo === "estado") {
      return {
        titulo: accionMotivo.nuevo ? "¿Activar esta cuenta?" : "¿Desactivar esta cuenta?",
        descripcion: accionMotivo.nuevo
          ? `Se volverá a habilitar el acceso de ${nombrePersona} al sistema.`
          : `Se bloqueará el acceso de ${nombrePersona} al sistema y sus sesiones activas dejarán de funcionar.`,
        etiquetaConfirmar: accionMotivo.nuevo ? "Activar cuenta" : "Desactivar cuenta",
        ayuda:
          "Explique por qué activa o desactiva la cuenta; quedará en la bitácora (mínimo 10 caracteres).",
        peligro: !accionMotivo.nuevo,
      };
    }
    if (accionMotivo.tipo === "correo") {
      return {
        titulo: "Confirmar cambio de correo de acceso",
        descripcion: `Se actualizará el correo con el que ${nombrePersona} inicia sesión.`,
        etiquetaConfirmar: "Guardar correo",
        ayuda:
          "Explique por qué cambia el correo de acceso; quedará en la bitácora (mínimo 10 caracteres).",
        peligro: false,
      };
    }
    if (accionMotivo.tipo === "restablecer") {
      return {
        titulo: "¿Restablecer el acceso?",
        descripcion: `La contraseña de ${nombrePersona} volverá a ser su cédula, se revocarán sus sesiones activas y se le avisará por correo.`,
        etiquetaConfirmar: "Restablecer acceso",
        ayuda:
          "Explique por qué restablece el acceso; quedará en la bitácora (mínimo 10 caracteres).",
        peligro: true,
      };
    }
    return {
      titulo: "Confirmar cambio de permisos individuales",
      descripcion: `Se aplicarán las concesiones y denegaciones individuales seleccionadas para ${nombrePersona}.`,
      etiquetaConfirmar: "Guardar permisos",
      ayuda:
        "Explique por qué concede o deniega estos permisos; quedará en la bitácora (mínimo 10 caracteres).",
      peligro: false,
    };
  })();

  return (
    <PageLayout
      migas={volverAUsuarios}
      title="Detalle del usuario"
      description="Consulte y actualice el rol, estado, acceso y permisos individuales de la cuenta."
    >
      {error && (
        <p
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      {cargando && !detalle ? (
        <div
          className="flex flex-col gap-4"
          role="status"
          aria-label="Cargando detalle del usuario"
        >
          <Skeleton className="h-44 w-full rounded-xl" />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Skeleton className="h-72 w-full rounded-xl" />
            <Skeleton className="h-72 w-full rounded-xl" />
          </div>
          <Skeleton className="h-96 w-full rounded-xl" />
        </div>
      ) : detalle ? (
        <>
          <Card className="overflow-hidden">
            <CardContent className="flex flex-col gap-4 p-5">
              <div className="flex min-w-0 items-start gap-4">
                <AvatarUsuario
                  cedula={detalle.cedula}
                  nombres={detalle.nombres}
                  apellidos={detalle.apellidos}
                />
                <div className="min-w-0">
                  <h2 className="break-words text-2xl font-semibold leading-tight tracking-tight text-foreground">
                    {detalle.nombres} {detalle.apellidos}
                  </h2>
                  <p className="text-sm text-muted-foreground">Cédula {detalle.cedula}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <Badge variant="secondary">
                      Rol:{" "}
                      {detalle.permisos.rolNombreVisible ??
                        detalle.permisos.rolNombre ??
                        detalle.rolNombreVisible ??
                        detalle.rolNombre ??
                        "Sin rol"}
                    </Badge>
                    <Badge
                      variant="outline"
                      className={cn(
                        detalle.isActive
                          ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                          : "border-border bg-muted/50 text-muted-foreground",
                      )}
                    >
                      {detalle.isActive ? "Cuenta activa" : "Cuenta inactiva"}
                    </Badge>
                    <Badge variant="outline">
                      Condición: {detalle.condicion ?? "SIN ASIGNACIÓN"}
                    </Badge>
                  </div>
                </div>
              </div>
              <dl className="grid grid-cols-1 gap-3 border-t pt-4 text-sm sm:grid-cols-3">
                <div className="min-w-0">
                  <dt className="text-muted-foreground">Correo de acceso</dt>
                  <dd className="truncate font-medium" title={detalle.correo ?? undefined}>
                    {detalle.correo ?? "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Último acceso</dt>
                  <dd className="font-medium">
                    {detalle.ultimoAcceso
                      ? fechaLegible(detalle.ultimoAcceso)
                      : "Sin accesos registrados"}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Contraseña inicial</dt>
                  <dd className="font-medium">
                    {detalle.passwordInicialPendiente
                      ? "Pendiente de cambio"
                      : "Sin cambio pendiente"}
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          <section className="flex flex-col gap-3" aria-labelledby="seccion-cuenta-rol">
            <div className="flex flex-col gap-0.5">
              <h2
                id="seccion-cuenta-rol"
                className="text-base font-semibold tracking-tight text-foreground"
              >
                Cuenta y rol
              </h2>
              <p className="text-sm text-muted-foreground">
                Administre el rol base y el estado de acceso de la cuenta.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <UserCog className="size-4" aria-hidden="true" /> Rol
                  </CardTitle>
                  <CardDescription>Define los permisos base de la cuenta.</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  {puedeEditar ? (
                    <>
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="detalle-rol">Rol asignado</Label>
                        <Select value={rolId} onValueChange={setRolId}>
                          <SelectTrigger id="detalle-rol" className="w-full">
                            <SelectValue placeholder="Seleccione" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__none">— Sin rol —</SelectItem>
                            {roles.map((r) => (
                              <SelectItem key={r.id} value={String(r.id)}>
                                {r.nombreVisible}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        <Button
                          type="button"
                          onClick={() => abrirMotivo({ tipo: "rol" })}
                          disabled={cargando || !rolSucio}
                          className="self-start"
                        >
                          <Save className="size-4" aria-hidden="true" /> Guardar rol
                        </Button>
                        {rolSucio ? (
                          <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
                            Cambios sin guardar
                          </span>
                        ) : null}
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      No tiene permiso para cambiar el rol.
                    </p>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Power className="size-4" aria-hidden="true" /> Estado
                  </CardTitle>
                  <CardDescription>
                    Activar o desactivar la cuenta siempre exige un motivo.
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  {puedeEstado ? (
                    <>
                      <div className="flex items-center gap-2 text-sm">
                        <span className="text-muted-foreground">Estado actual:</span>
                        <Badge
                          variant="outline"
                          className={cn(
                            detalle.isActive
                              ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                              : "border-border bg-muted/50 text-muted-foreground",
                          )}
                        >
                          {detalle.isActive ? "Cuenta activa" : "Cuenta inactiva"}
                        </Badge>
                      </div>
                      <div
                        className={cn(
                          "flex flex-col gap-2 rounded-lg border p-3",
                          detalle.isActive
                            ? "border-destructive/30 bg-destructive/5"
                            : "border-border bg-muted/40",
                        )}
                      >
                        <p className="text-xs text-muted-foreground">
                          {detalle.isActive
                            ? "Desactivar bloquea el acceso de esta persona al sistema. Se pedirá el motivo y confirmación."
                            : "Activar vuelve a habilitar el acceso de esta persona. Se pedirá el motivo y confirmación."}
                        </p>
                        <Button
                          type="button"
                          variant={detalle.isActive ? "destructive" : "default"}
                          onClick={() => abrirMotivo({ tipo: "estado", nuevo: !detalle.isActive })}
                          disabled={cargando}
                          className="self-start"
                        >
                          <Power className="size-4" aria-hidden="true" />
                          {detalle.isActive ? "Desactivar cuenta" : "Activar cuenta"}
                        </Button>
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      No tiene permiso para cambiar el estado de la cuenta.
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>
          </section>

          <section className="flex flex-col gap-3" aria-labelledby="seccion-acceso-seguridad">
            <div className="flex flex-col gap-0.5">
              <h2
                id="seccion-acceso-seguridad"
                className="text-base font-semibold tracking-tight text-foreground"
              >
                Acceso y seguridad
              </h2>
              <p className="text-sm text-muted-foreground">
                Gestione el correo de acceso y las credenciales de la cuenta.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Mail className="size-4" aria-hidden="true" /> Correo de acceso
                  </CardTitle>
                  <CardDescription>
                    Para personal pasivo o trabajadores que necesitan otro correo.
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  {puedeCorreo ? (
                    <>
                      <Field>
                        <Label htmlFor="fuente-correo">Origen del nuevo correo</Label>
                        <Select
                          value={fuenteCorreo}
                          onValueChange={(v) => setFuenteCorreo(v as typeof fuenteCorreo)}
                        >
                          <SelectTrigger id="fuente-correo">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="INSTITUCIONAL">
                              Correo institucional actual
                            </SelectItem>
                            <SelectItem value="ALTERNATIVO">
                              Correo alternativo del trabajador
                            </SelectItem>
                            <SelectItem value="OTRO">Otro correo</SelectItem>
                          </SelectContent>
                        </Select>
                      </Field>
                      {fuenteCorreo === "OTRO" && (
                        <Field data-invalid={!!erroresCampo.correoOtro}>
                          <Label htmlFor="correo-otro">Correo a utilizar</Label>
                          <Input
                            id="correo-otro"
                            type="email"
                            maxLength={254}
                            value={correoOtro}
                            onChange={(e) => {
                              setCorreoOtro(e.target.value);
                              limpiarError("correoOtro");
                            }}
                            aria-invalid={!!erroresCampo.correoOtro}
                          />
                          {erroresCampo.correoOtro && (
                            <p role="alert" className="text-sm text-destructive">
                              {erroresCampo.correoOtro}
                            </p>
                          )}
                        </Field>
                      )}
                      <div className="flex flex-wrap items-center gap-3">
                        <Button
                          type="button"
                          onClick={() => abrirMotivo({ tipo: "correo" })}
                          disabled={cargando || !correoSucio}
                          className="self-start"
                        >
                          Guardar correo
                        </Button>
                        {correoSucio ? (
                          <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
                            Cambios sin guardar
                          </span>
                        ) : null}
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      No tiene permiso para cambiar el correo de acceso.
                    </p>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <KeyRound className="size-4" aria-hidden="true" /> Restablecer acceso
                  </CardTitle>
                  <CardDescription>
                    Devuelve la contraseña inicial y revoca las sesiones activas.
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  {puedeRestablecer ? (
                    <>
                      <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
                        <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                        <p>
                          La contraseña vuelve a ser la cédula, se revocan las sesiones activas y se
                          avisa por correo. Se pedirá el motivo y confirmación antes de aplicar el
                          cambio.
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => abrirMotivo({ tipo: "restablecer" })}
                        disabled={cargando}
                        className="self-start border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
                      >
                        <KeyRound className="size-4" aria-hidden="true" /> Restablecer acceso
                      </Button>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      No tiene permiso para restablecer el acceso.
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>
          </section>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="size-4" aria-hidden="true" /> Permisos individuales
              </CardTitle>
              <CardDescription>
                Excepciones directas asignadas al usuario sobre los permisos de su rol.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
              {/* Línea normativa O18: Rol: X — ver permisos del rol en la Matriz */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/40 px-4 py-3 text-sm">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-muted-foreground">Rol:</span>
                  <strong className="font-semibold text-foreground">
                    {detalle.permisos.rolNombreVisible ??
                      detalle.permisos.rolNombre ??
                      detalle.rolNombreVisible ??
                      detalle.rolNombre ??
                      "Sin rol"}
                  </strong>
                  <span className="text-muted-foreground">—</span>
                  <Link
                    href={
                      detalle.rolId ? `/usuarios/matriz?rolId=${detalle.rolId}` : "/usuarios/matriz"
                    }
                    className="inline-flex items-center gap-1 text-primary font-medium underline-offset-4 hover:underline"
                  >
                    Ver permisos del rol en la Matriz
                    <ExternalLink className="size-3.5" aria-hidden="true" />
                  </Link>
                </div>
                <Badge
                  variant="outline"
                  className="text-xs"
                  title="Versión de los permisos del usuario"
                >
                  Versión {detalle.permisos.version}
                </Badge>
              </div>

              <p className="text-xs text-muted-foreground">
                El acceso final combina los permisos del rol con las concesiones y denegaciones
                individuales; una denegación siempre prevalece.
              </p>

              {/* Lista de excepciones individuales del usuario */}
              <div className="flex flex-col gap-3">
                <p className="text-sm font-semibold tracking-tight text-foreground">
                  Excepciones individuales asignadas
                </p>

                {detalle.permisos.allow.length === 0 && detalle.permisos.deny.length === 0 ? (
                  <div className="rounded-md border border-dashed p-4 text-center">
                    <p className="text-sm text-muted-foreground">
                      Sin permisos individuales: usa solo los de su rol.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-hidden rounded-md border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Permiso</TableHead>
                          <TableHead>Tipo</TableHead>
                          <TableHead>Motivo</TableHead>
                          <TableHead>Fecha</TableHead>
                          <TableHead>Asignado por</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {detalle.permisos.allow.map((codigo) => (
                          <TableRow key={`allow-${codigo}`}>
                            <TableCell className="text-xs font-medium">
                              {nombrePermiso(codigo)}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant="secondary"
                                className="text-xs bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                              >
                                Concedido
                              </Badge>
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {detalle.permisos.motivo || "Excepción individual aprobada"}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {fechaLegible(
                                detalle.permisos.fechaActualizacion ?? detalle.ultimoAcceso,
                              )}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {detalle.permisos.asignadoPor || "Administrador del sistema"}
                            </TableCell>
                          </TableRow>
                        ))}
                        {detalle.permisos.deny.map((codigo) => (
                          <TableRow key={`deny-${codigo}`}>
                            <TableCell className="text-xs font-medium">
                              {nombrePermiso(codigo)}
                            </TableCell>
                            <TableCell>
                              <Badge variant="destructive" className="text-xs">
                                Denegado
                              </Badge>
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {detalle.permisos.motivo || "Restricción individual aprobada"}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {fechaLegible(
                                detalle.permisos.fechaActualizacion ?? detalle.ultimoAcceso,
                              )}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {detalle.permisos.asignadoPor || "Administrador del sistema"}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </div>

              {/* Formulario de gestión para administradores con puedeOverrides */}
              {puedeOverrides && (
                <div className="border-t pt-4 flex flex-col gap-4">
                  <p className="text-sm font-semibold tracking-tight text-foreground">
                    Modificar permisos individuales
                  </p>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <p className="mb-1 text-sm font-medium">Conceder</p>
                      <p className="mb-2 text-xs text-muted-foreground">
                        Permisos adicionales a los de su rol.
                      </p>
                      {allow.length > 0 ? (
                        <ul className="mb-2 flex flex-wrap gap-2">
                          {allow.map((codigo) => (
                            <li key={codigo}>
                              <Badge
                                variant="secondary"
                                className="gap-1 rounded-md py-1 pl-2 pr-1"
                              >
                                {nombrePermiso(codigo)}
                                <button
                                  type="button"
                                  aria-label={`Quitar ${nombrePermiso(codigo)} de los permisos concedidos`}
                                  onClick={() => setAllow(allow.filter((c) => c !== codigo))}
                                  className="inline-flex size-6 shrink-0 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-black/10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                                >
                                  <X className="size-3.5" aria-hidden="true" />
                                </button>
                              </Badge>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <div className="min-w-0 flex-1">
                          <Combobox
                            options={[]}
                            grupos={gruposPermiso}
                            value={nuevoAllow === "__none" ? "" : nuevoAllow}
                            onChange={setNuevoAllow}
                            placeholder="Seleccione un permiso"
                            searchPlaceholder="Buscar permiso o módulo..."
                            emptyText="Sin permisos que coincidan."
                            className="w-full"
                            ariaLabel="Permiso a conceder"
                          />
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          className="shrink-0"
                          disabled={nuevoAllow === "__none"}
                          onClick={() => {
                            if (nuevoAllow !== "__none") {
                              setAllow([...allow, nuevoAllow]);
                              setNuevoAllow("__none");
                            }
                          }}
                        >
                          Añadir
                        </Button>
                      </div>
                    </div>
                    <div>
                      <p className="mb-1 text-sm font-medium">Denegar</p>
                      <p className="mb-2 text-xs text-muted-foreground">
                        Permisos que se retiran aunque los tenga su rol.
                      </p>
                      {deny.length > 0 ? (
                        <ul className="mb-2 flex flex-wrap gap-2">
                          {deny.map((codigo) => (
                            <li key={codigo}>
                              <Badge
                                variant="destructive"
                                className="gap-1 rounded-md py-1 pl-2 pr-1"
                              >
                                {nombrePermiso(codigo)}
                                <button
                                  type="button"
                                  aria-label={`Quitar ${nombrePermiso(codigo)} de los permisos denegados`}
                                  onClick={() => setDeny(deny.filter((c) => c !== codigo))}
                                  className="inline-flex size-6 shrink-0 items-center justify-center rounded-sm text-white/90 transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                                >
                                  <X className="size-3.5" aria-hidden="true" />
                                </button>
                              </Badge>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <div className="min-w-0 flex-1">
                          <Combobox
                            options={[]}
                            grupos={gruposPermiso}
                            value={nuevoDeny === "__none" ? "" : nuevoDeny}
                            onChange={setNuevoDeny}
                            placeholder="Seleccione un permiso"
                            searchPlaceholder="Buscar permiso o módulo..."
                            emptyText="Sin permisos que coincidan."
                            className="w-full"
                            ariaLabel="Permiso a denegar"
                          />
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          className="shrink-0"
                          disabled={nuevoDeny === "__none"}
                          onClick={() => {
                            if (nuevoDeny !== "__none") {
                              setDeny([...deny, nuevoDeny]);
                              setNuevoDeny("__none");
                            }
                          }}
                        >
                          Añadir
                        </Button>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <Button
                      type="button"
                      onClick={() => abrirMotivo({ tipo: "overrides" })}
                      disabled={cargando || !overridesSucios}
                      className="self-start"
                    >
                      <Save className="size-4" aria-hidden="true" /> Guardar permisos
                    </Button>
                    {overridesSucios ? (
                      <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
                        Cambios sin guardar
                      </span>
                    ) : null}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      ) : (
        <p className="py-8 text-center text-sm text-muted-foreground">No se encontró el usuario.</p>
      )}

      {modalMotivo ? (
        <DialogoMotivoAccion
          abierto
          titulo={modalMotivo.titulo}
          descripcion={modalMotivo.descripcion}
          etiquetaConfirmar={modalMotivo.etiquetaConfirmar}
          ayuda={modalMotivo.ayuda}
          peligro={modalMotivo.peligro}
          pendiente={cargando}
          error={errorMotivo}
          onLimpiarError={() => setErrorMotivo(null)}
          onConfirmar={confirmarMotivo}
          onCancelar={cerrarMotivo}
        />
      ) : null}
    </PageLayout>
  );
}
