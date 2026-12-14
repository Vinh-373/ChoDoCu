import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { baiDangApi } from "../api/baiDang";

interface BoostDurationContextValue {
  hours: number;
  setHours: (hours: number) => void;
}

const BoostDurationContext = createContext<BoostDurationContextValue | null>(null);

export function BoostDurationProvider({ children }: { children: ReactNode }) {
  const [hours, setHoursState] = useState(72);
  useEffect(() => {
    void baiDangApi.thoiGianDayTin().then(setHoursState).catch(() => undefined);
  }, []);
  const setHours = useCallback((value: number) => setHoursState(value), []);
  const value = useMemo(() => ({ hours, setHours }), [hours, setHours]);

  return <BoostDurationContext.Provider value={value}>{children}</BoostDurationContext.Provider>;
}

export function useBoostDuration() {
  const context = useContext(BoostDurationContext);
  if (!context) throw new Error("useBoostDuration phải nằm trong BoostDurationProvider");
  return context;
}
