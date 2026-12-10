"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, Menu, ShoppingBag, X } from "lucide-react";
import { brand } from "@/lib/sample-data";

type NavLink = { label: string; href: string };
type NavItem = NavLink | { label: string; children: NavLink[] };

const navItems: NavItem[] = [
  { label: "Home", href: "/" },
  {
    label: "About",
    children: [
      { label: "About us", href: "/about" },
      { label: "Meet the team", href: "/team" },
      { label: "Contact us", href: "/contact" },
    ],
  },
  { label: "Artists", href: "/artists" },
  { label: "Events", href: "/events" },
  { label: "The Mix Room", href: "/the-mix-room" },
  { label: "Vendors", href: "/vendors" },
];

export function SiteHeader() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <header data-site-header className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-ink/80 backdrop-blur-xl">
      <div className="section-shell flex h-16 items-center justify-between">
        <Link href="/" className="font-display text-xl font-black uppercase text-paper" onClick={() => setIsOpen(false)}>
          {brand.siteName}
        </Link>

        <nav className="hidden items-center gap-7 text-sm font-medium text-paper/68 md:flex">
          {navItems.map((item) =>
            "children" in item ? (
              // Opens on hover, and on tap or keyboard focus via focus-within.
              <div key={item.label} className="group relative">
                <button
                  type="button"
                  className="inline-flex items-center gap-1 transition hover:text-paper group-focus-within:text-paper"
                  aria-haspopup="true"
                >
                  {item.label}
                  <ChevronDown size={14} className="transition group-hover:rotate-180 group-focus-within:rotate-180" />
                </button>
                <div className="invisible absolute left-1/2 top-full -translate-x-1/2 pt-3 opacity-0 transition group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
                  <div className="min-w-44 rounded-ui border border-white/10 bg-ink/95 p-2 shadow-2xl backdrop-blur-xl">
                    {item.children.map((child) => (
                      <Link
                        key={child.href}
                        href={child.href}
                        onClick={(event) => event.currentTarget.blur()}
                        className="block rounded-ui px-3 py-2 text-paper/72 transition hover:bg-white/[0.06] hover:text-paper"
                      >
                        {child.label}
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <Link key={item.href} href={item.href} className="transition hover:text-paper">
                {item.label}
              </Link>
            ),
          )}
        </nav>

        <Link
          href="/paflux"
          className="focus-ring hidden h-10 items-center gap-2 rounded-ui bg-paper px-4 text-sm font-black text-ink transition hover:bg-gold md:inline-flex"
          onClick={() => setIsOpen(false)}
        >
          <ShoppingBag size={16} />
          {brand.merchName}
        </Link>

        <button
          type="button"
          aria-label={isOpen ? "Close menu" : "Open menu"}
          aria-expanded={isOpen}
          onClick={() => setIsOpen((value) => !value)}
          className="focus-ring inline-flex h-10 w-10 items-center justify-center rounded-ui border border-white/12 text-paper transition hover:border-gold hover:text-gold md:hidden"
        >
          {isOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {isOpen ? (
        <div className="border-t border-white/10 bg-ink/96 md:hidden">
          <nav className="section-shell grid gap-1 py-4 text-base font-black text-paper">
            {navItems.map((item) =>
              "children" in item ? (
                <div key={item.label} className="py-2">
                  <p className="px-1 py-1 text-xs uppercase tracking-wide text-paper/42">{item.label}</p>
                  {item.children.map((child) => (
                    <Link
                      key={child.href}
                      href={child.href}
                      onClick={() => setIsOpen(false)}
                      className="block rounded-ui py-2.5 pl-4 text-paper/76 transition hover:text-gold"
                    >
                      {child.label}
                    </Link>
                  ))}
                </div>
              ) : (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setIsOpen(false)}
                  className="rounded-ui px-1 py-3 text-paper/76 transition hover:text-gold"
                >
                  {item.label}
                </Link>
              ),
            )}
            <Link
              href="/paflux"
              onClick={() => setIsOpen(false)}
              className="focus-ring mt-3 inline-flex h-12 items-center justify-center gap-2 rounded-ui bg-paper px-5 text-sm font-black text-ink transition hover:bg-gold"
            >
              <ShoppingBag size={16} />
              {brand.merchName}
            </Link>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
