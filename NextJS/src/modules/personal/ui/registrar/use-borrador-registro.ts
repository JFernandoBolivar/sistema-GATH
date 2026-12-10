"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  descartarBorradorRegistroAction,
  guardarBorradorRegistroAction,
  obtenerBorradorRegistroAction,
  type ResultadoBorrador,
} from "../../infrastructure/actions/borrador-registro-actions";
import type {
  BorradorRegistroDTO,
  TipoRegistro,
} from "../../application/dtos/borrador-registro-dto";
import { serializarDatosBorrador } from "./borrador-registro";
import {
  eliminarFotoBorrador,
  guardarFotoBorrador,
  recuperarFotoBorrador,
} from "./foto-borrador-local";

export interface BorradorPendiente {
  borrador: BorradorRegistroDTO;
  foto: File | null;
}

interface ExtrasBorrador {
  tipoNominaId?: number;
  motivoId?: number;
  fechaVigencia?: string;
}

const DEBOUNCE_MS = 1500;

export function useBorradorRegistro({
  tipo,
  usuarioCedula,
}: {
  tipo: TipoRegistro;
  usuarioCedula: string;
}) {
  const [pendiente, setPendiente] = useState<BorradorPendiente | null>(null);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [guardadoEn, setGuardadoEn] = useState<Date | null>(null);
  const [errorGuardado, setErrorGuardado] = useState<string | null>(null);
  const [hayCambios, setHayCambios] = useState(false);

  const valoresRef = useRef<Record<string, unknown>>({});
  const extrasRef = useRef<ExtrasBorrador>({});
  const pasoRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirtyRef = useRef(false);
  const versionRef = useRef(0);
  const guardandoRef = useRef(false);
  const reintentarRef = useRef(false);

  useEffect(() => {
    let activo = true;
    (async () => {
      const res = await obtenerBorradorRegistroAction(tipo);
      if (!activo) return;
      if (res.ok && res.datos) {
        const foto = await recuperarFotoBorrador(usuarioCedula, tipo, res.datos.diasVigencia);
        if (!activo) return;
        setPendiente({ borrador: res.datos, foto });
      }
      setCargando(false);
    })();
    return () => {
      activo = false;
    };
  }, [tipo, usuarioCedula]);

  const combinar = useCallback(
    (parcial?: object, paso?: number, extras?: ExtrasBorrador) => {
      if (parcial) valoresRef.current = { ...valoresRef.current, ...parcial };
      if (extras) extrasRef.current = { ...extrasRef.current, ...extras };
      if (paso !== undefined) pasoRef.current = paso;
      dirtyRef.current = true;
      versionRef.current += 1;
      setHayCambios(true);

      const foto = (parcial as { file?: unknown } | undefined)?.file;
      if (foto instanceof File) {
        void guardarFotoBorrador(usuarioCedula, tipo, foto);
      }
    },
    [tipo, usuarioCedula],
  );

  const ejecutarGuardado = useCallback(async (): Promise<ResultadoBorrador<BorradorRegistroDTO> | null> => {
    if (!dirtyRef.current) return null;
    if (guardandoRef.current) {
      reintentarRef.current = true;
      return null;
    }
    guardandoRef.current = true;
    setGuardando(true);
    setErrorGuardado(null);
    const version = versionRef.current;
    try {
      const res = await guardarBorradorRegistroAction(tipo, {
        paso: pasoRef.current,
        datos: serializarDatosBorrador(valoresRef.current),
        tipoNominaId: extrasRef.current.tipoNominaId,
        motivoId: extrasRef.current.motivoId,
        fechaVigencia: extrasRef.current.fechaVigencia,
        version: 1,
      });
      if (res.ok) {
        setGuardadoEn(res.datos.actualizadoEn ? new Date(res.datos.actualizadoEn) : new Date());
        if (versionRef.current === version) {
          dirtyRef.current = false;
          setHayCambios(false);
        }
      } else {
        setErrorGuardado(res.mensaje);
      }
      return res;
    } finally {
      guardandoRef.current = false;
      setGuardando(false);
      if (reintentarRef.current) {
        reintentarRef.current = false;
        if (dirtyRef.current) {
          setTimeout(() => void ejecutarGuardado(), 0);
        }
      }
    }
  }, [tipo]);

  const programar = useCallback(
    (parcial?: object, paso?: number, extras?: ExtrasBorrador) => {
      combinar(parcial, paso, extras);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        void ejecutarGuardado();
      }, DEBOUNCE_MS);
    },
    [combinar, ejecutarGuardado],
  );

  const guardarAhora = useCallback(
    async (parcial?: object, paso?: number, extras?: ExtrasBorrador) => {
      combinar(parcial, paso, extras);
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      return ejecutarGuardado();
    },
    [combinar, ejecutarGuardado],
  );

  const descartar = useCallback(async () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    dirtyRef.current = false;
    setHayCambios(false);
    setPendiente(null);
    setGuardadoEn(null);
    setErrorGuardado(null);
    await descartarBorradorRegistroAction(tipo);
    await eliminarFotoBorrador(usuarioCedula, tipo);
  }, [tipo, usuarioCedula]);

  useEffect(() => {
    const guardarAlSalir = () => {
      if (dirtyRef.current) void ejecutarGuardado();
    };
    const alOcultar = () => {
      if (document.visibilityState === "hidden") guardarAlSalir();
    };
    window.addEventListener("pagehide", guardarAlSalir);
    document.addEventListener("visibilitychange", alOcultar);
    return () => {
      window.removeEventListener("pagehide", guardarAlSalir);
      document.removeEventListener("visibilitychange", alOcultar);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [ejecutarGuardado]);

  return {
    pendiente,
    cargando,
    guardando,
    guardadoEn,
    errorGuardado,
    hayCambios,
    programar,
    guardarAhora,
    descartar,
    setPendiente,
  };
}
