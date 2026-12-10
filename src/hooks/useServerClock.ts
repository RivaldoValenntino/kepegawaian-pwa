import { useEffect, useState } from 'react';
import { getWibComponents } from '../lib/time';
import { useAttendanceStore } from '../stores/attendanceStore';

export function useServerClock() {
  const clockOffsetMs = useAttendanceStore((s) => s.clockOffsetMs);
  const [tick, setTick] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => {
      setTick(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const nowDate = new Date(tick + clockOffsetMs);
  const wib = getWibComponents(nowDate);
  return { nowDate, wib };
}
