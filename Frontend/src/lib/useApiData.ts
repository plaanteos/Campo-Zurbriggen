import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, apiGet } from "./api";

export function useApiData<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(Boolean(path));
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const reload = useCallback(async () => {
    const request = ++requestId.current;
    if (!path) {
      setData(null);
      setError(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const resultado = await apiGet<T>(path);
      if (request === requestId.current) {
        setData(resultado);
        setError(null);
      }
    } catch (e) {
      if (request === requestId.current) {
        setError(e instanceof ApiError ? e.message : "No se pudo conectar con el servidor");
      }
    } finally {
      if (request === requestId.current) setLoading(false);
    }
  }, [path]);

  useEffect(() => {
    setData(null);
    void reload();
    return () => { requestId.current++; };
  }, [reload]);

  return { data, loading, error, reload };
}
