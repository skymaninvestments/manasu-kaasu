import { IconCalendarDollar, IconChartBar, IconHome, IconMessageQuestion } from "@tabler/icons-react";
import type { ReactNode } from "react";
import type { Snapshot } from "@/lib/store";

/** The four main places, with the mic always in the middle. */
export function Dock({ at, snap, children }: { at: "home" | "requests" | "plan" | "report"; snap: Snapshot; /** The mic. */ children: ReactNode }) {
  const waiting = snap.requests.filter((r) => r.status === "waiting").length;
  const tab = (to: typeof at, name: string, icon: ReactNode, more = "") => (
    <a href={to === "home" ? "#" : `#${to}`} aria-current={at === to ? "page" : undefined} aria-label={more ? `${name}, ${more}` : undefined}>
      <span className="tab-icon">{icon}{more && <span className="badge" aria-hidden="true">{waiting}</span>}</span>{name}
    </a>
  );
  return (
    <nav className="dock" aria-label="Main">
      <div>
        {tab("home", "Home", <IconHome size={24} stroke={1.75} aria-hidden />)}
        {tab("requests", "Requests", <IconMessageQuestion size={24} stroke={1.75} aria-hidden />, waiting ? `${waiting} waiting` : "")}
        <span className="dock-mic">{children}</span>
        {tab("plan", "Plan", <IconCalendarDollar size={24} stroke={1.75} aria-hidden />)}
        {tab("report", "Reports", <IconChartBar size={24} stroke={1.75} aria-hidden />)}
      </div>
    </nav>
  );
}
