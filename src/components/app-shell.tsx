"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  FolderTree,
  UtensilsCrossed,
  Layers,
  ListPlus,
  Send,
  History,
  Settings,
  Menu,
  X,
} from "lucide-react";
import type { ApiSettingsPublic } from "@/lib/types";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

const MAIN_NAV: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/categories", label: "Menu Categories", icon: FolderTree },
  { href: "/items", label: "Food Items", icon: UtensilsCrossed },
  { href: "/addon-categories", label: "Addon Categories", icon: Layers },
  { href: "/addons", label: "Addon Options", icon: ListPlus },
  { href: "/publish", label: "Publish Menu Items", icon: Send },
];

const SYSTEM_NAV: NavItem[] = [
  { href: "/history", label: "Import History", icon: History },
  { href: "/settings", label: "API Settings", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [settings, setSettings] = useState<ApiSettingsPublic | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/settings")
      .then((r) => r.json())
      .then((data: ApiSettingsPublic) => {
        if (active) setSettings(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pathname]);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const renderNavGroup = (items: NavItem[]) => (
    <div className="flex flex-col gap-1">
      {items.map((item) => {
        const Icon = item.icon;
        const active = isActive(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setMobileOpen(false)}
            className={`group flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[14px] transition-colors duration-150 ${
              active
                ? "bg-[#f4f4f5] text-[#171717] font-medium shadow-[inset_0_0_0_1px_rgba(23,23,23,0.06)]"
                : "text-[#525252] hover:bg-[#f4f4f5]/70 hover:text-[#171717]"
            }`}
          >
            <Icon
              strokeWidth={1.5}
              className={`h-4 w-4 shrink-0 ${
                active ? "text-[#171717]" : "text-[#737373] group-hover:text-[#525252]"
              }`}
            />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </div>
  );

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#ffffff] border-r border-black/[0.08]">
      <div className="flex h-14 items-center justify-between px-4 border-b border-black/[0.08]">
        <Link
          href="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5 text-[#171717]"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#171717] text-[12px] font-medium text-white font-mono">
            EM
          </span>
          <span className="text-[15px] font-semibold tracking-tight">
            Menu Manager
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-md p-1 text-[#737373] hover:bg-[#f4f4f5] hover:text-[#171717] lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" strokeWidth={1.5} />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4">
        <p className="px-2.5 pb-2 text-[12px] text-[#737373]">Menu API</p>
        {renderNavGroup(MAIN_NAV)}

        <p className="px-2.5 pt-6 pb-2 text-[12px] text-[#737373]">System</p>
        {renderNavGroup(SYSTEM_NAV)}
      </nav>

      <div className="border-t border-black/[0.08] p-3">
        <Link
          href="/settings"
          onClick={() => setMobileOpen(false)}
          className="flex items-start gap-2.5 rounded-lg p-2 transition-colors duration-150 hover:bg-[#f4f4f5]"
        >
          <span
            className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
              !settings?.hasToken
                ? "bg-[#b45309]"
                : settings.tokenIsExpired
                  ? "bg-[#dc2626]"
                  : settings.tokenDaysRemaining != null &&
                      settings.tokenDaysRemaining <= 7
                    ? "bg-[#b45309]"
                    : "bg-[#16a34a]"
            }`}
          />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-medium text-[#171717]">
              {!settings?.hasToken
                ? "Token not set"
                : settings.tokenIsExpired
                  ? "Token expired"
                  : `${settings.environment} configured`}
            </div>
            <div className="truncate font-mono text-[11px] text-[#737373]">
              {settings?.hasToken && settings.tokenDaysRemaining != null
                ? settings.tokenIsExpired
                  ? `Expired ${new Date(settings.tokenExpiresAt!).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`
                  : `${settings.tokenDaysRemaining}d left · exp ${new Date(settings.tokenExpiresAt!).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`
                : settings?.baseUrl
                  ? settings.baseUrl.replace(/^https?:\/\//, "")
                  : "api-test.everestmaya.com"}
            </div>
          </div>
        </Link>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full bg-[#fafafa]">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/25 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[85vw]">{sidebarContent}</div>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center gap-3 border-b border-black/[0.08] bg-[#ffffff] px-4 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-md p-1.5 text-[#525252] hover:bg-[#f4f4f5] hover:text-[#171717]"
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" strokeWidth={1.5} />
          </button>
          <span className="text-[15px] font-semibold text-[#171717]">
            Menu Manager
          </span>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
