import { useQuery } from "@tanstack/react-query";
import type { AppSettings, DailyMenuItem } from "@shared/schema";

export function useSettings() {
  return useQuery<AppSettings | null>({
    queryKey: ["/api/settings"],
    queryFn: async () => {
      const res = await fetch("/api/settings");
      if (!res.ok) return null;
      return res.json();
    },
    staleTime: 60_000,
  });
}

export function useWeekMenu(startDate?: string | null, endDate?: string | null) {
  return useQuery<DailyMenuItem[]>({
    queryKey: ["/api/daily-menu/week", startDate, endDate],
    queryFn: async () => {
      if (!startDate || !endDate) return [];
      const res = await fetch(`/api/daily-menu/week?start=${startDate}&end=${endDate}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!startDate && !!endDate,
    staleTime: 30_000,
  });
}

// Utilities

/** Parse "12:00 PM" style time string → { hours, minutes } in 24h */
export function parseCutoffTime(timeStr: string): { hours: number; minutes: number } {
  const match = timeStr.match(/(\d+):(\d+)\s*(AM|PM)/i);
  if (!match) return { hours: 12, minutes: 0 };
  let hours = parseInt(match[1]);
  const minutes = parseInt(match[2]);
  const period = match[3].toUpperCase();
  if (period === "PM" && hours !== 12) hours += 12;
  if (period === "AM" && hours === 12) hours = 0;
  return { hours, minutes };
}

/** Get current date/time in a given timezone as a plain JS Date */
function nowInTz(timezone: string): Date {
  return new Date(new Date().toLocaleString("en-US", { timeZone: timezone }));
}

/** Today's date string (YYYY-MM-DD) in the given timezone */
export function todayInTz(timezone: string): string {
  const d = nowInTz(timezone);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** True if it's currently Sunday in the given timezone */
export function isSundayInTz(timezone: string): boolean {
  return nowInTz(timezone).getDay() === 0;
}

/**
 * True if the cutoff has passed for the given orderForDate.
 * Cutoff only applies when orderForDate = today (in the business timezone).
 */
export function isCutoffPassed(
  cutoffTimeStr: string,
  orderForDate: string,
  timezone: string
): boolean {
  const today = todayInTz(timezone);
  if (orderForDate !== today) return false;
  const now = nowInTz(timezone);
  const { hours, minutes } = parseCutoffTime(cutoffTimeStr);
  return now.getHours() > hours || (now.getHours() === hours && now.getMinutes() >= minutes);
}

/** Generate list of YYYY-MM-DD strings between start and end inclusive */
export function dateRange(startDate: string, endDate: string): string[] {
  const dates: string[] = [];
  const start = new Date(startDate + "T12:00:00");
  const end = new Date(endDate + "T12:00:00");
  const cur = new Date(start);
  while (cur <= end) {
    dates.push(cur.toISOString().split("T")[0]);
    cur.setDate(cur.getDate() + 1);
  }
  return dates;
}

/** Format a YYYY-MM-DD date for display, e.g. "Mon 2 Mar" */
export function formatDateShort(dateStr: string): string {
  const d = new Date(dateStr + "T12:00:00");
  return d.toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short" });
}

/** Format a YYYY-MM-DD date for display, e.g. "Monday 2 March" */
export function formatDateLong(dateStr: string): string {
  const d = new Date(dateStr + "T12:00:00");
  return d.toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "long" });
}
