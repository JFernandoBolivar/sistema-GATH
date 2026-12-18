"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import useSWR from "swr";
import { CalendarDays, Copy, DoorClosed, DoorOpen, Pencil, Plus, Search, X } from "lucide-react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";

import PageLayout from "@/components/layout/page-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatusBadge } from "@/shared/ui/components/status-badge";
import { VistaCargando, VistaError, VistaVacia } from "@/shared/ui/components/vista-estados";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { DialogoConfirmacion } from "@/shared/ui/components/dialogo-confirmacion";
import { tienePermiso } from "@/shared/lib/evaluador-iam";
import { ESTADO_PERIODO, type Periodo } from "../../domain/periodo";
import { formatearFechaHora } from "../../domain/formato";
import {
  abrirPeriodoAction,
  cerrarPeriodoAction,
  listarPeriodosAction,
} from "../../infrastructure/actions/periodos-actions";
import { DialogoCopiarPeriodo } from "../components/dialogo-copiar-periodo";
import { FormularioPeriodo } from "../components/formulario-periodo";
import { Paginador } from "../components/paginador";

const ESTADOS = [
  { valor: "", texto: "Todos los estados" },
  { valor: "BORRADOR", texto: "Borradores" },
  { valor: "ABIERTO", texto: "Abiertos" },
  { valor: "CERRADO", texto: "Cerrados" },
];

const TAMANO = 10;

function useRetraso<T>(valor: T, ms: number): T {
  const [retrasado, setRetrasado] = useState(valor);
  useEffect(() => {
    const t = window.setTimeout(() => setRetrasado(valor), ms);
    return () => window.clearTimeout(t);
  }, [valor, ms]);
  return retrasado;
}

type Confirmacion = { tipo: "abrir" | "cerrar"; periodo: Periodo } | null;

export function PeriodosView() {
  const { data: session } = useSession();
  const gestiona = tienePermiso(session?.user?.permisos, "postulacion.gestionar_periodos");
  const [estado, setEstado] = useState("");
  const [texto, setTexto] = useState("");
  const [pagina, setPagina] = useState(1);
  const [form, setForm] = useState<{ periodo: Periodo | null } | null>(null);
  const [copiar, setCopiar] = useState<Periodo | null>(null);
  const [confirmacion, setConfirmacion] = useState<Confirmacion>(null);
  const [errorConfirmacion, setErrorConfirmacion] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const q = useRetraso(texto.trim(), 350);
  const offset = (pagina - 1) * TAMANO;

  const { data, error, isLoading, isValidating, mutate } = useSWR(
    ["periodos-captacion", estado, q, pagina],
    async () => {
      const r = await listarPeriodosAction({ estado, texto: q, limit: TAMANO, offset });
      if (!r.ok) throw new Error(r.error);
      return r.data;
    },
    { keepPreviousData: true },
  );

  const hayFiltros = Boolean(estado || q);
  const totalPaginas = data ? Math.max(1, Math.ceil(data.total / (data.limit || TAMANO))) : 1;
  const chips = useMemo(
    () => [
      ...(q ? [{ id: "q", label: "Búsqueda", valorLegible: q }] : []),
      ...(estado
        ? [
            {
              id: "estado",
              label: "Estado",
              valorLegible: ESTADOS.find((e) => e.valor === estado)?.texto ?? estado,
            },
          ]
        : []),
    ],
    [q, estado],
  );

  function limpiar() {
    setTexto("");
    setEstado("");
    setPagina(1);
  }

  function ejecutar(fn: () => Promise<{ ok: boolean; error?: string }>, exito: string) {
    setErrorConfirmacion(null);
    iniciar(async () => {
      const r = await fn();
      if (!r.ok) {
        setErrorConfirmacion(r.error ?? "No fue posible completar la acción.");
        return;
      }
      toast.success(exito);
      setConfirmacion(null);
      void mutate();
    });
  }

  function pedirConfirmacion(c: NonNullable<Confirmacion>) {
    setErrorConfirmacion(null);
    setConfirmacion(c);
  }

  return (
    <PageLayout
      title="Períodos de captación"
      description="Agrupe cargos y requisitos por convocatoria. Mientras esté en borrador puede ajustar todo; al abrirlo, la configuración se congela."
      accion={
        gestiona ? (
          <Button type="button" onClick={() => setForm({ periodo: null })}>
            <Plus aria-hidden /> Nuevo período
          </Button>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-4">
        <div className="rounded-xl border border-border/70 bg-card p-4 shadow-sm">
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="filtrar-periodo-texto">Buscar período</Label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <Input
                  id="filtrar-periodo-texto"
                  value={texto}
                  onChange={(e) => {
                    setTexto(e.target.value);
                    setPagina(1);
                  }}
                  placeholder="Buscar por nombre o descripción…"
                  className="pl-9 pr-9"
                />
                {texto ? (
                  <button
                    type="button"
                    onClick={() => {
                      setTexto("");
                      setPagina(1);
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground hover:text-foreground"
                    aria-label="Borrar búsqueda"
                  >
                    <X className="size-4" aria-hidden />
                  </button>
                ) : null}
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="filtro-estado">Estado</Label>
              <Select
                value={estado || "todos"}
                onValueChange={(v) => {
                  setEstado(v === "todos" ? "" : v);
                  setPagina(1);
                }}
              >
                <SelectTrigger id="filtro-estado">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ESTADOS.map((e) => (
                    <SelectItem key={e.valor || "todos"} value={e.valor || "todos"}>
                      {e.texto}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          {hayFiltros ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-muted-foreground">Filtros aplicados:</span>
                {chips.map((c) => (
                  <span
                    key={c.id}
                    className="rounded-full border bg-muted/40 px-2.5 py-0.5 text-xs"
                  >
                    <strong>{c.label}:</strong> {c.valorLegible}
                  </span>
                ))}
                <span className="text-xs text-muted-foreground">
                  {data ? `${data.total} ${data.total === 1 ? "período" : "períodos"}` : ""}
                </span>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="min-h-10"
                onClick={limpiar}
              >
                Limpiar filtros
              </Button>
            </div>
          ) : null}
        </div>

        {isLoading ? (
          <VistaCargando mensaje="Cargando períodos…" onReintentar={() => void mutate()} />
        ) : null}
        {error ? (
          <VistaError
            mensaje={error instanceof Error ? error.message : "No fue posible cargar los períodos."}
            onReintentar={() => void mutate()}
          />
        ) : null}

        {data && data.results.length === 0 ? (
          <VistaVacia
            titulo={hayFiltros ? "Ningún período coincide" : "Aún no hay períodos de captación"}
            descripcion={
              hayFiltros
                ? "Pruebe con otra búsqueda o limpie los filtros."
                : "Cree el primer período para agrupar los cargos de la convocatoria."
            }
            accion={
              hayFiltros ? (
                <Button type="button" variant="outline" onClick={limpiar}>
                  Limpiar filtros
                </Button>
              ) : gestiona ? (
                <Button type="button" onClick={() => setForm({ periodo: null })}>
                  <Plus aria-hidden /> Nuevo período
                </Button>
              ) : undefined
            }
          />
        ) : null}

        <ul className="flex flex-col gap-4">
          {data?.results.map((p) => {
            const e = ESTADO_PERIODO[p.estado];
            return (
              <li
                key={p.id}
                className="rounded-xl border border-border/70 bg-card p-4 shadow-sm sm:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-lg font-semibold">
                      <Link href={`/captacion/periodos/${p.id}`} className="hover:underline">
                        {p.nombre}
                      </Link>
                    </h2>
                    {p.descripcion ? (
                      <p className="mt-1 text-sm text-pretty text-muted-foreground">
                        {p.descripcion}
                      </p>
                    ) : null}
                  </div>
                  <StatusBadge texto={e.texto} tono={e.tono} />
                </div>
                <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
                  <div>
                    <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                      Apertura
                    </dt>
                    <dd className="font-medium">{formatearFechaHora(p.fechaApertura)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                      Cierre
                    </dt>
                    <dd className="font-medium">{formatearFechaHora(p.fechaCierre)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                      Cargos convocados
                    </dt>
                    <dd className="font-medium">{p.puestos}</dd>
                  </div>
                </dl>
                {p.estado !== "BORRADOR" ? (
                  <p className="mt-3 text-xs text-muted-foreground">
                    {p.estado === "ABIERTO"
                      ? "La configuración está congelada mientras el período está abierto. Puede copiarlo para preparar una nueva convocatoria."
                      : "Período cerrado: no recibe nuevas postulaciones. Puede copiarlo a un nuevo borrador."}
                  </p>
                ) : null}
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-3">
                  <Button asChild variant="outline" size="sm" className="min-h-10">
                    <Link href={`/captacion/periodos/${p.id}`}>
                      <CalendarDays aria-hidden /> Ver detalle
                    </Link>
                  </Button>
                  {gestiona && p.estado === "BORRADOR" ? (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        className="min-h-10"
                        onClick={() => pedirConfirmacion({ tipo: "abrir", periodo: p })}
                        disabled={pendiente}
                      >
                        <DoorOpen aria-hidden /> Abrir período
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="min-h-10"
                        onClick={() => setForm({ periodo: p })}
                      >
                        <Pencil aria-hidden /> Editar
                      </Button>
                    </>
                  ) : null}
                  {gestiona && p.estado === "ABIERTO" ? (
                    <Button
                      type="button"
                      size="sm"
                      className="min-h-10"
                      onClick={() => pedirConfirmacion({ tipo: "cerrar", periodo: p })}
                      disabled={pendiente}
                    >
                      <DoorClosed aria-hidden /> Cerrar período
                    </Button>
                  ) : null}
                  {gestiona ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="min-h-10"
                      onClick={() => setCopiar(p)}
                    >
                      <Copy aria-hidden /> Copiar
                    </Button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>

        {data && data.total > TAMANO ? (
          <div className="rounded-xl border bg-card px-4 pb-4 pt-0">
            <Paginador
              pagina={pagina}
              totalPaginas={totalPaginas}
              total={data.total}
              cargando={isValidating}
              onPagina={setPagina}
            />
          </div>
        ) : null}
      </div>

      {form ? (
        <FormularioPeriodo
          abierto
          periodo={form.periodo}
          onCerrar={() => setForm(null)}
          onGuardado={() => void mutate()}
        />
      ) : null}
      {copiar ? (
        <DialogoCopiarPeriodo
          periodo={copiar}
          onCerrar={() => setCopiar(null)}
          onCopiado={() => void mutate()}
        />
      ) : null}
      <DialogoConfirmacion
        abierto={confirmacion !== null}
        titulo={
          confirmacion?.tipo === "abrir"
            ? "Abrir el período de captación"
            : "Cerrar el período de captación"
        }
        descripcion={
          confirmacion?.tipo === "abrir"
            ? `Al abrir «${confirmacion.periodo.nombre}», la configuración de cargos, requisitos y documentos quedará congelada y los postulantes podrán postularse.`
            : `Al cerrar «${confirmacion?.periodo.nombre ?? ""}», el período dejará de recibir postulaciones. Podrá copiarlo a un nuevo borrador cuando lo necesite.`
        }
        etiquetaConfirmar={confirmacion?.tipo === "abrir" ? "Abrir período" : "Cerrar período"}
        pendiente={pendiente}
        error={errorConfirmacion}
        onConfirmar={() => {
          if (!confirmacion) return;
          const { tipo, periodo } = confirmacion;
          if (tipo === "abrir") {
            ejecutar(
              () => abrirPeriodoAction(periodo.id),
              "Período abierto. La configuración quedó congelada.",
            );
          } else {
            ejecutar(
              () => cerrarPeriodoAction(periodo.id),
              "Período cerrado. Ya no recibe postulaciones.",
            );
          }
        }}
        onCancelar={() => {
          setConfirmacion(null);
          setErrorConfirmacion(null);
        }}
      />
    </PageLayout>
  );
}
