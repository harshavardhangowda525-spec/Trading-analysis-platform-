import { ArrowUpDown, BarChart3, Database, FileText, House, MessageCircle, NotebookPen, PlayCircle, PlugZap, Settings, ShieldCheck } from "lucide-react";

/** `primary` items get a tab on phones; the rest sit under More. */
export const NAV = [
  { href: "/", label: "Home", icon: House, primary: true },
  { href: "/journal", label: "Journal", icon: NotebookPen, primary: true },
  { href: "/trades", label: "Trades", icon: ArrowUpDown, primary: true },
  { href: "/analytics", label: "Patterns", icon: BarChart3, primary: true },
  { href: "/risk", label: "Limits", icon: ShieldCheck, main: true },
  { href: "/intelligence", label: "Coach", icon: MessageCircle },
  { href: "/replay", label: "Replay", icon: PlayCircle },
  { href: "/reports", label: "Reports", icon: FileText },
  { href: "/broker", label: "Zerodha", icon: PlugZap },
  { href: "/data-quality", label: "Data quality", icon: Database },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

/** Pages whose numbers follow the shared date range picker. */
export const RANGED = ["/trades", "/analytics", "/intelligence"];

/** A single trade belongs to Trades even though its address starts with /journal. */
export const isActive = (path: string, href: string) =>
  href === "/" ? path === "/" : path.startsWith("/journal/trade") ? href === "/trades" : path.startsWith(href);

export const STATUS_META: Record<string, { label: string; tone: "pos" | "neg" | "warn" | "neutral" | "signal" }> = {
  connected: { label: "Connected", tone: "pos" },
  updated: { label: "Updated", tone: "pos" },
  synchronizing: { label: "Synchronizing", tone: "signal" },
  reconnect_required: { label: "Reconnection required", tone: "warn" },
  partial: { label: "Partial data", tone: "warn" },
  sync_failed: { label: "Sync failed", tone: "neg" },
  disconnected: { label: "Not connected", tone: "neutral" },
};
