import { useCallback, useEffect, useState } from "react";
import { parseCube } from "../engine";
import { deleteLut, listLuts, putLut, type StoredLut } from "./lutStore";

const ACTIVE_KEY = "dlogm.activeLut";
const newId = () =>
  crypto.randomUUID?.() ?? Math.random().toString(36).slice(2);

export function useLuts() {
  const [luts, setLuts] = useState<StoredLut[]>([]);
  const [activeId, setActiveId] = useState<string | null>(() =>
    localStorage.getItem(ACTIVE_KEY),
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listLuts()
      .then((l) => setLuts(l.sort((a, b) => a.addedAt - b.addedAt)))
      .catch(() => setError("Could not read your saved LUTs."));
  }, []);

  const active = luts.find((l) => l.id === activeId) ?? luts[0] ?? null;

  const select = useCallback((id: string) => {
    setActiveId(id);
    localStorage.setItem(ACTIVE_KEY, id);
  }, []);

  const add = useCallback(
    async (files: File[]) => {
      setError(null);
      for (const file of files) {
        try {
          const text = await file.text();
          parseCube(text); // reject bad files before saving
          const lut: StoredLut = {
            id: newId(),
            name: file.name.replace(/\.cube$/i, ""),
            text,
            addedAt: Date.now(),
          };
          await putLut(lut);
          setLuts((l) => [...l, lut]);
          select(lut.id);
        } catch (e) {
          setError(`${file.name}: ${(e as Error).message}`);
        }
      }
      navigator.storage?.persist?.(); // ask the browser not to evict saved LUTs
    },
    [select],
  );

  const remove = useCallback(async (id: string) => {
    await deleteLut(id);
    setLuts((l) => l.filter((x) => x.id !== id));
  }, []);

  return { luts, active, select, add, remove, error };
}
