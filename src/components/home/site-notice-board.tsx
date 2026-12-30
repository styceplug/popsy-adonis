"use client";

import { useState } from "react";
import Link from "next/link";
import { Megaphone, X } from "lucide-react";

const DISMISS_COOKIE = "pa_notice_dismissed";

export function SiteNoticeBoard({
  version,
  title,
  message,
  linkLabel,
  linkUrl,
}: {
  version: number;
  title: string;
  message: string;
  linkLabel: string | null;
  linkUrl: string | null;
}) {
  const [isOpen, setIsOpen] = useState(true);

  function dismiss() {
    // Remember on this device which version was closed, for a year.
    document.cookie = `${DISMISS_COOKIE}=${version}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
    setIsOpen(false);
  }

  if (!isOpen) return null;

  const isExternal = linkUrl ? /^https?:\/\//.test(linkUrl) : false;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-ink/70 p-4 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="site-notice-title"
      onClick={dismiss}
    >
      <div
        className="relative flex max-h-[88vh] w-full max-w-lg flex-col rounded-ui border border-gold/40 bg-[#101010] shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={dismiss}
          aria-label="Close notice"
          className="focus-ring absolute right-3 top-3 z-10 grid size-9 place-items-center rounded-full text-paper/60 transition hover:bg-white/10 hover:text-paper"
        >
          <X size={18} />
        </button>
        <div className="overflow-y-auto overscroll-contain p-6 pb-4">
        <p className="inline-flex items-center gap-2 text-xs font-black uppercase text-gold">
          <Megaphone size={14} />
          Notice
        </p>
        {title ? (
          <h2 id="site-notice-title" className="mt-3 pr-8 font-display text-2xl font-black uppercase leading-tight text-paper">
            {title}
          </h2>
        ) : null}
        {message ? (
          <p className="mt-3 whitespace-pre-line text-sm leading-6 text-paper/72">{message}</p>
        ) : null}
        </div>
        <div className="flex flex-wrap gap-3 border-t border-white/10 p-4 px-6">
          {linkUrl && linkLabel ? (
            isExternal ? (
              <a
                href={linkUrl}
                target="_blank"
                rel="noreferrer"
                onClick={dismiss}
                className="focus-ring inline-flex h-11 items-center rounded-ui bg-gold px-5 text-sm font-black uppercase text-ink transition hover:bg-paper"
              >
                {linkLabel}
              </a>
            ) : (
              <Link
                href={linkUrl}
                onClick={dismiss}
                className="focus-ring inline-flex h-11 items-center rounded-ui bg-gold px-5 text-sm font-black uppercase text-ink transition hover:bg-paper"
              >
                {linkLabel}
              </Link>
            )
          ) : null}
          <button
            type="button"
            onClick={dismiss}
            className="focus-ring inline-flex h-11 items-center rounded-ui border border-white/15 px-5 text-sm font-black text-paper/72 transition hover:border-paper hover:text-paper"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
