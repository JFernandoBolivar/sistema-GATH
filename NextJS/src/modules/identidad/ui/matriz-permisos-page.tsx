"use client";

/**
 * Matriz de permisos por rol (D4).
 *
 * Filas: permisos agrupados por módulo, con su descripción legible y plegables.
 * Columnas: roles, con el conteo de permisos y el guardado por rol.
 * Editable solo con `identidad.asignar_permisos`; el AUDITOR (y cualquier otro
 * rol con `identidad.ver_roles`) la ve en solo lectura. Cada cambio pide
 * confirmación y motivo, queda en AuditoriaLog e incrementa `permisos_version`
 * de las cuentas del rol (invalida sus sesiones).
 */
import { Fragment, useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { ArrowLeft, ChevronDown, Loader2, Save, Search, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/shared/ui/components/badge";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { DialogoMotivoAccion } from "@/shared/ui/components/dialogo-motivo-accion";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/shared/ui/components/input";
import { Label } from "@/shared/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";
import { tienePermiso } from "@/shared/lib/evaluador-iam";

import type { MatrizPermisosDTO } from "../application/dtos/usuario-dto";
import { nombreModulo } from "./modulos-permisos";
import {
  guardarMatrizAction,
  obtenerMatrizAction,
} from "../infrastructure/actions/usuario-actions";

/** Etiqueta del rol: el nombre visible que entrega el servidor (el código es solo respaldo). */
function etiquetaRol(rol: { nombre: string; nombreVisible?: string }): string {
  return rol.nombreVisible || rol.nombre;
}

export default function MatrizPermisosPage({ rolInicial }: { rolInicial?: number } = {}) {
  const { data: session } = useSession();
  const permisos = session?.user?.permisos;
  const puedeVer = tienePermiso(permisos, "identidad.ver_roles");
  const puedeEditar = tienePermiso(permisos, "identidad.asignar_permisos");

  const [matriz, setMatriz] = useState<MatrizPermisosDTO | null>(null);
  const [borrador, setBorrador] = useState<Record<number, string[]>>({});
  const [error, setError] = useState<string | null>(null);
  const [cargando, startTransition] = useTransition();
  const [rolGuardando, setRolGuardando] = useState<number | null>(null);
  const [errorMotivo, setErrorMotivo] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [cerrados, setCerrados] = useState<Set<string>>(new Set());
  const [rolFiltro, setRolFiltro] = useState<string>(rolInicial ? String(rolInicial) : "todos");
  const [rolSeleccionado, setRolSeleccionado] = useState<number | null>(rolInicial ?? null);
  const [modoComparar, setModoComparar] = useState(false);

  const cargar = () => {
    startTransition(async () => {
      setError(null);
      const datos = await obtenerMatrizAction();
      if (datos && typeof datos === "object" && "error" in datos) {
        setError((datos as { error: string }).error);
        return;
      }
      const m = datos as MatrizPermisosDTO;
      setMatriz(m);
      setBorrador(Object.fromEntries(m.roles.map((r) => [r.rolId, [...r.codigos]])));
      setRolSeleccionado((actual) => actual ?? m.roles[0]?.rolId ?? null);
    });
  };

  useEffect(() => {
    if (puedeVer) cargar();
  }, [puedeVer]);

  const filasFiltradas = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    const filas = matriz?.filas ?? [];
    if (!texto) return filas;
    return filas.filter(
      (fila) =>
        fila.codigo.toLowerCase().includes(texto) ||
        fila.nombre.toLowerCase().includes(texto) ||
        nombreModulo(fila.modulo).toLowerCase().includes(texto),
    );
  }, [matriz, busqueda]);

  const filasPorModulo = useMemo(() => {
    const mapa = new Map<string, MatrizPermisosDTO["filas"]>();
    for (const fila of filasFiltradas) {
      mapa.set(fila.modulo, [...(mapa.get(fila.modulo) ?? []), fila]);
    }
    return [...mapa.entries()].sort(([a], [b]) =>
      nombreModulo(a).localeCompare(nombreModulo(b), "es"),
    );
  }, [filasFiltradas]);

  const rolesVisibles = useMemo(() => {
    const roles = matriz?.roles ?? [];
    return rolFiltro === "todos" ? roles : roles.filter((r) => String(r.rolId) === rolFiltro);
  }, [matriz, rolFiltro]);

  const alternar = (rolId: number, codigo: string) => {
    if (!puedeEditar) return;
    setBorrador((previo) => {
      const actuales = previo[rolId] ?? [];
      const siguientes = actuales.includes(codigo)
        ? actuales.filter((c) => c !== codigo)
        : [...actuales, codigo];
      return { ...previo, [rolId]: siguientes };
    });
  };

  const totalPorRol = (rolId: number) => (borrador[rolId] ?? []).length;

  const cambiosPorRol = (rolId: number, codigosOriginales: string[]) => {
    const antes = new Set(codigosOriginales);
    const ahora = new Set(borrador[rolId] ?? []);
    let cambios = 0;
    antes.forEach((codigo) => {
      if (!ahora.has(codigo)) cambios += 1;
    });
    ahora.forEach((codigo) => {
      if (!antes.has(codigo)) cambios += 1;
    });
    return cambios;
  };

  const guardar = (motivo: string) => {
    if (rolGuardando === null) return;
    setErrorMotivo(null);
    startTransition(async () => {
      const resultado = await guardarMatrizAction(
        rolGuardando,
        borrador[rolGuardando] ?? [],
        motivo,
      );
      if (resultado && typeof resultado === "object" && "error" in resultado) {
        const fallo = resultado as { error: string; errores?: Record<string, string[]> };
        const detalle = fallo.errores?.motivo?.join(" ");
        if (detalle) setErrorMotivo(detalle);
        else toast.error(fallo.error);
        return;
      }
      toast.success("Matriz actualizada. Las sesiones del rol se invalidaron.");
      setRolGuardando(null);
      setErrorMotivo(null);
      cargar();
    });
  };

  const alternarModulo = (modulo: string) => {
    setCerrados((previo) => {
      const siguiente = new Set(previo);
      if (siguiente.has(modulo)) siguiente.delete(modulo);
      else siguiente.add(modulo);
      return siguiente;
    });
  };

  const marcarModulo = (rolId: number, modulo: string, activar: boolean) => {
    if (!puedeEditar) return;
    const codigos = (matriz?.filas ?? []).filter((f) => f.modulo === modulo).map((f) => f.codigo);
    setBorrador((previo) => {
      const actuales = new Set(previo[rolId] ?? []);
      codigos.forEach((codigo) => (activar ? actuales.add(codigo) : actuales.delete(codigo)));
      return { ...previo, [rolId]: [...actuales] };
    });
  };

  const descartar = (rolId: number) => {
    const original = matriz?.roles.find((r) => r.rolId === rolId);
    if (original) {
      setBorrador((previo) => ({ ...previo, [rolId]: [...original.codigos] }));
    }
  };

  if (!puedeVer) {
    return (
      <section className="px-6 py-4">
        <p
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive"
        >
          No tiene el permiso «identidad.ver_roles» para consultar la matriz de permisos.
        </p>
      </section>
    );
  }

  const buscando = busqueda.trim().length > 0;
  const rolActual =
    matriz?.roles.find((rol) => rol.rolId === rolSeleccionado) ?? matriz?.roles[0] ?? null;
  const cambiosActuales = rolActual ? cambiosPorRol(rolActual.rolId, rolActual.codigos) : 0;

  return (
    <section className="flex w-full min-w-0 max-w-full flex-col gap-4 px-4 py-4 lg:px-6">
      <header className="flex flex-col gap-3">
        <Link
          href="/usuarios/roles"
          className="inline-flex w-fit items-center gap-1.5 rounded-sm text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <ArrowLeft className="size-4" aria-hidden="true" /> Volver a Usuarios y roles
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <ShieldCheck className="size-5 text-muted-foreground" aria-hidden="true" />
          <h1 className="text-xl font-semibold tracking-tight">Matriz de permisos</h1>
          {!puedeEditar && <Badge variant="outline">Solo lectura</Badge>}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="hidden sm:inline-flex ml-auto"
            onClick={() => setModoComparar((valor) => !valor)}
          >
            {modoComparar ? "Vista por rol" : "Comparar roles"}
          </Button>
        </div>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Elija un rol y active los permisos que necesita. Cada guardado pide un motivo y queda en
          la bitácora.
        </p>
      </header>

      {error && (
        <p
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      {cargando && !matriz ? (
        <div className="flex justify-center py-10">
          <Loader2 className="size-6 animate-spin text-muted-foreground" aria-hidden="true" />
        </div>
      ) : !matriz ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          No se pudo cargar la matriz.
        </p>
      ) : modoComparar ? (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full min-w-0 sm:max-w-sm">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={busqueda}
                onChange={(evento) => setBusqueda(evento.target.value)}
                placeholder="Buscar permiso por nombre…"
                aria-label="Buscar permiso"
                className="pl-9"
              />
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
              <label htmlFor="matriz-rol" className="font-medium text-foreground">
                Ver solo un rol
              </label>
              <Select value={rolFiltro} onValueChange={setRolFiltro}>
                <SelectTrigger id="matriz-rol" className="min-h-9 w-52 text-sm">
                  <SelectValue placeholder="Todos los roles" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos los roles</SelectItem>
                  {matriz.roles.map((rol) => (
                    <SelectItem key={rol.rolId} value={String(rol.rolId)}>
                      {etiquetaRol(rol)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <span>
                {filasFiltradas.length} de {matriz.filas.length} permisos · {rolesVisibles.length}{" "}
                roles
              </span>
            </div>
          </div>

          <div className="max-h-[calc(100dvh-18rem)] w-full max-w-full min-w-0 overflow-auto rounded-xl border bg-card shadow-sm">
            <Table className="min-w-max" containerClassName="overflow-auto">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="sticky left-0 top-0 z-30 min-w-72 bg-card">
                    Permiso
                  </TableHead>
                  {rolesVisibles.map((rol) => (
                    <TableHead
                      key={rol.rolId}
                      className="sticky top-0 z-20 min-w-40 bg-card text-center"
                    >
                      <span className="text-sm font-semibold">{etiquetaRol(rol)}</span>
                      <span className="block text-[11px] font-normal text-muted-foreground">
                        {totalPorRol(rol.rolId)} permisos
                      </span>
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {filasPorModulo.map(([modulo, filas]) => (
                  <Fragment key={modulo}>
                    <TableRow className="bg-muted/60 hover:bg-muted/60">
                      <TableCell
                        colSpan={rolesVisibles.length + 1}
                        className="sticky left-0 z-10 bg-muted/60 px-3 py-2 text-sm font-semibold"
                      >
                        {nombreModulo(modulo)}
                      </TableCell>
                    </TableRow>
                    {filas.map((fila) => (
                      <TableRow key={fila.codigo}>
                        <TableCell className="sticky left-0 z-10 bg-card">
                          <span className="block text-sm font-medium">{fila.nombre}</span>
                          <span className="block font-mono text-[11px] text-muted-foreground">
                            {fila.codigo}
                          </span>
                        </TableCell>
                        {rolesVisibles.map((rol) => (
                          <TableCell key={`${rol.rolId}-${fila.codigo}`} className="text-center">
                            <Checkbox
                              checked={(borrador[rol.rolId] ?? []).includes(fila.codigo)}
                              disabled={!puedeEditar || cargando}
                              onCheckedChange={() => alternar(rol.rolId, fila.codigo)}
                              aria-label={`${fila.nombre} para ${etiquetaRol(rol)}`}
                            />
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </Fragment>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="lg:hidden">
            <Label htmlFor="rol-movil" className="mb-1 block text-sm font-medium">
              Rol
            </Label>
            <Select
              value={rolActual ? String(rolActual.rolId) : "sin-rol"}
              onValueChange={(valor) => setRolSeleccionado(Number(valor))}
            >
              <SelectTrigger id="rol-movil" className="h-11 w-full text-base">
                <SelectValue placeholder="Sin roles" />
              </SelectTrigger>
              <SelectContent>
                {matriz.roles.length === 0 ? (
                  <SelectItem value="sin-rol" disabled>
                    Sin roles
                  </SelectItem>
                ) : null}
                {matriz.roles.map((rol) => {
                  const cambios = cambiosPorRol(rol.rolId, rol.codigos);
                  return (
                    <SelectItem key={rol.rolId} value={String(rol.rolId)}>
                      {etiquetaRol(rol)} ({totalPorRol(rol.rolId)} activos)
                      {cambios > 0 ? ` · ${cambios} cambio(s)` : ""}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-4 lg:grid-cols-[18rem_1fr]">
            <aside aria-label="Roles" className="hidden flex-col gap-2 lg:flex">
              {matriz.roles.map((rol) => {
                const activo = rolActual?.rolId === rol.rolId;
                const cambios = cambiosPorRol(rol.rolId, rol.codigos);
                return (
                  <button
                    key={rol.rolId}
                    type="button"
                    onClick={() => setRolSeleccionado(rol.rolId)}
                    className={`flex flex-col gap-1 rounded-xl border p-3 text-left transition-colors ${
                      activo ? "border-primary bg-primary/5 shadow-sm" : "bg-card hover:bg-muted/40"
                    }`}
                    aria-current={activo ? "true" : undefined}
                  >
                    <span className="font-semibold">{etiquetaRol(rol)}</span>
                    <span className="text-xs text-muted-foreground">
                      {rol.codigos.length} permisos · {totalPorRol(rol.rolId)} activos
                    </span>
                    {cambios > 0 ? (
                      <Badge className="w-fit" variant="outline">
                        {cambios} cambio(s)
                      </Badge>
                    ) : null}
                  </button>
                );
              })}
            </aside>

            <div className="flex min-w-0 flex-col gap-3">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  value={busqueda}
                  onChange={(evento) => setBusqueda(evento.target.value)}
                  placeholder="Buscar permiso por nombre o código…"
                  aria-label="Buscar permiso"
                  className="pl-9"
                />
              </div>

              {rolActual ? (
                <div className="flex flex-col gap-3 pb-28 sm:pb-24">
                  {filasPorModulo.map(([modulo, filas]) => {
                    const abierto = buscando || !cerrados.has(modulo);
                    const activosModulo = filas.filter((f) =>
                      (borrador[rolActual.rolId] ?? []).includes(f.codigo),
                    ).length;
                    return (
                      <section key={modulo} className="rounded-xl border bg-card">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
                          <button
                            type="button"
                            onClick={() => alternarModulo(modulo)}
                            aria-expanded={abierto}
                            className="flex min-w-0 flex-1 items-center gap-2 text-left text-sm font-semibold"
                          >
                            <ChevronDown
                              className={`size-4 shrink-0 transition-transform ${abierto ? "" : "-rotate-90"}`}
                              aria-hidden="true"
                            />
                            <span className="truncate">{nombreModulo(modulo)}</span>
                            <span className="shrink-0 text-xs font-normal text-muted-foreground">
                              {activosModulo}/{filas.length}
                            </span>
                          </button>
                          {puedeEditar ? (
                            <div className="flex shrink-0 gap-1 text-xs">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-7 px-2 text-xs"
                                onClick={() => marcarModulo(rolActual.rolId, modulo, true)}
                              >
                                Activar todos
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-7 px-2 text-xs"
                                onClick={() => marcarModulo(rolActual.rolId, modulo, false)}
                              >
                                Quitar todos
                              </Button>
                            </div>
                          ) : null}
                        </div>
                        {abierto ? (
                          <ul className="divide-y">
                            {filas.map((fila) => {
                              const marcado = (borrador[rolActual.rolId] ?? []).includes(
                                fila.codigo,
                              );
                              return (
                                <li
                                  key={fila.codigo}
                                  className="flex items-center justify-between gap-3 px-3 py-2.5"
                                >
                                  <div className="min-w-0">
                                    <p className="text-sm font-medium">{fila.nombre}</p>
                                    <p className="font-mono text-[11px] text-muted-foreground">
                                      {fila.codigo}
                                    </p>
                                  </div>
                                  <Switch
                                    checked={marcado}
                                    disabled={!puedeEditar || cargando}
                                    onCheckedChange={() => alternar(rolActual.rolId, fila.codigo)}
                                    aria-label={`${fila.nombre} para ${etiquetaRol(rolActual)}`}
                                  />
                                </li>
                              );
                            })}
                          </ul>
                        ) : null}
                      </section>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No hay roles para configurar.</p>
              )}
            </div>

            {rolActual ? (
              <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 p-3 shadow-lg backdrop-blur lg:left-auto lg:right-0 lg:w-[calc(100%-18rem-3rem)]">
                <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-medium">
                    {cambiosActuales > 0
                      ? `${cambiosActuales} cambio(s) pendiente(s)`
                      : "Sin cambios pendientes"}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={cambiosActuales === 0}
                      onClick={() => descartar(rolActual.rolId)}
                    >
                      Descartar
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={cambiosActuales === 0 || !puedeEditar}
                      onClick={() => {
                        setErrorMotivo(null);
                        setRolGuardando(rolActual.rolId);
                      }}
                    >
                      <Save className="size-4" aria-hidden="true" /> Guardar cambios (
                      {cambiosActuales})
                    </Button>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {rolGuardando !== null ? (
        <DialogoMotivoAccion
          abierto
          titulo={`Confirmar cambio de la matriz de ${
            matriz?.roles.find((r) => r.rolId === rolGuardando)?.nombreVisible ||
            matriz?.roles.find((r) => r.rolId === rolGuardando)?.nombre ||
            "rol"
          }`}
          descripcion="El cambio queda en la bitácora con el antes/después y cierra las sesiones de las cuentas del rol."
          etiquetaConfirmar="Confirmar cambio"
          ayuda="Explique por qué cambia los permisos de este rol; quedará en la bitácora (mínimo 10 caracteres)."
          pendiente={cargando}
          error={errorMotivo}
          onLimpiarError={() => setErrorMotivo(null)}
          onConfirmar={guardar}
          onCancelar={() => {
            setRolGuardando(null);
            setErrorMotivo(null);
          }}
        />
      ) : null}
    </section>
  );
}
