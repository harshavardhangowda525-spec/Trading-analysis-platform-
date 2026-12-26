"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { MoreHorizontal, X } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { isActive, NAV } from "./nav";
import { Logo } from "./Logo";

function useActive() {
  const path = usePathname();
  return (href: string) => isActive(path, href);
}

function useHref() {
  const sp = useSearchParams();
  const range = sp.get("range");
  return (href: string) => (range ? `${href}?range=${range}` : href);
}

export function Sidebar() {
  const active = useActive();
  const withRange = useHref();
  return (
    <aside className="sticky top-0 hidden h-dvh w-[216px] shrink-0 flex-col overflow-y-auto py-6 pl-5 pr-3 lg:flex">
      <Link href="/" className="mb-6 px-2.5">
        <Logo />
      </Link>
      <nav className="flex flex-1 flex-col gap-1" aria-label="Primary">
        {NAV.map((n) => {
          const on = active(n.href);
          return (
            <Link
              key={n.href}
              href={withRange(n.href)}
              aria-current={on ? "page" : undefined}
              className={cn(
                "group relative flex h-11 shrink-0 items-center gap-3 rounded-[13px] px-3 text-base font-medium transition-[color,transform] active:scale-[0.97]",
                n.href === "/intelligence" && "mt-4",
                on ? "text-text" : "text-text-3 hover:text-text"
              )}
            >
              {on && <motion.span layoutId="side-active" className="absolute inset-0 rounded-[13px] bg-surface" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
              <n.icon className={cn("relative size-[20px]", on && "text-text")} aria-hidden />
              <span className="relative">{n.label}</span>
            </Link>
          );
        })}
      </nav>
      <p className="px-3 text-xs leading-relaxed text-text-3">
        Analytics only. TradeOS never places, modifies or cancels orders.
      </p>
    </aside>
  );
}

export function BottomDock() {
  const active = useActive();
  const withRange = useHref();
  const [open, setOpen] = useState(false);
  const primary = NAV.filter((n) => "primary" in n && n.primary);
  const secondary = NAV.filter((n) => !("primary" in n && n.primary));
  const secondaryActive = secondary.some((n) => active(n.href));
  return (
    <>
      <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg px-2 pb-[max(env(safe-area-inset-bottom),7px)] pt-1.5 lg:hidden">
        <div className="mx-auto flex max-w-md items-stretch justify-between">
          {primary.map((n) => {
            const on = active(n.href);
            return (
              <Link key={n.href} href={withRange(n.href)} aria-current={on ? "page" : undefined} className="relative flex min-h-[52px] flex-1 flex-col items-center justify-center gap-1 rounded-2xl text-xs font-semibold">
                {on && <motion.span layoutId="dock-active" className="absolute inset-0 rounded-2xl bg-surface" transition={{ type: "spring", stiffness: 500, damping: 36 }} />}
                <n.icon className={cn("relative size-5", on ? "text-text" : "text-text-3")} aria-hidden />
                <span className={cn("relative", on ? "text-text" : "text-text-3")}>{n.label}</span>
              </Link>
            );
          })}
          <button onClick={() => setOpen(true)} className="relative flex min-h-[52px] flex-1 flex-col items-center justify-center gap-1 rounded-2xl text-xs font-semibold" aria-haspopup="dialog" aria-expanded={open}>
            {secondaryActive && <span className="absolute inset-0 rounded-2xl bg-surface" />}
            <MoreHorizontal className={cn("relative size-5", secondaryActive ? "text-text" : "text-text-3")} aria-hidden />
            <span className={cn("relative", secondaryActive ? "text-text" : "text-text-3")}>More</span>
          </button>
        </div>
      </nav>
      <AnimatePresence>
        {open && (
          <>
            <motion.div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
            <motion.div
              role="dialog"
              aria-label="More sections"
              className="fixed inset-x-0 bottom-0 z-50 rounded-t-[28px] bg-bg px-4 pb-[max(env(safe-area-inset-bottom),20px)] pt-3 lg:hidden"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", stiffness: 380, damping: 38 }}
              drag="y"
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0, bottom: 0.5 }}
              onDragEnd={(_, i) => i.offset.y > 80 && setOpen(false)}
            >
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-ink/20" />
              <div className="mb-3 flex items-center justify-between">
                <p className="text-sm font-semibold">More</p>
                <button onClick={() => setOpen(false)} className="grid size-9 place-items-center rounded-full bg-ink/5" aria-label="Close">
                  <X className="size-4" />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {secondary.map((n) => (
                  <Link key={n.href} href={withRange(n.href)} onClick={() => setOpen(false)} className={cn("flex min-h-[78px] flex-col items-center justify-center gap-2 rounded-2xl bg-surface text-xs font-semibold", active(n.href) && "bg-surface-2")}>
                    <n.icon className="size-5" aria-hidden />
                    {n.label}
                  </Link>
                ))}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
