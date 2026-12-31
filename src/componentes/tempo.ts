"use client";
import { useCallback, useEffect, useRef } from "react";

/** Conta o tempo com a aba visível desde a última coleta. */
export function useTempoDeEstudo() {
  const acumulado = useRef(0);
  const desde = useRef<number | null>(null);
  useEffect(() => {
    const mudar = () => {
      if (document.hidden) { if (desde.current !== null) acumulado.current += performance.now() - desde.current; desde.current = null; }
      else desde.current ??= performance.now();
    };
    mudar();
    document.addEventListener("visibilitychange", mudar);
    return () => document.removeEventListener("visibilitychange", mudar);
  }, []);
  return useCallback(() => {
    const agora = performance.now();
    const seg = (acumulado.current + (desde.current !== null ? agora - desde.current : 0)) / 1000;
    acumulado.current = 0;
    if (desde.current !== null) desde.current = agora;
    return seg;
  }, []);
}
