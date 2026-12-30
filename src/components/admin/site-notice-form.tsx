"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Notice = {
  enabled: boolean;
  title: string;
  message: string;
  linkLabel: string;
  linkUrl: string;
};

const inputClass = "h-11 w-full rounded-ui border border-white/10 bg-ink px-3 text-sm text-paper";

export function SiteNoticeForm({ notice }: { notice: Notice }) {
  const router = useRouter();
  const [form, setForm] = useState(notice);
  const [showAgain, setShowAgain] = useState(false);
  const [status, setStatus] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  function update<K extends keyof Notice>(key: K, value: Notice[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function save(nextEnabled = form.enabled) {
    setIsSaving(true);
    setStatus("");
    const response = await fetch("/api/admin/notice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, enabled: nextEnabled, showAgain }),
    }).catch(() => null);
    const payload = await response?.json().catch(() => null);
    setIsSaving(false);
    if (!response?.ok) {
      setStatus(payload?.message ?? "Unable to save.");
      return;
    }
    setForm((current) => ({ ...current, enabled: nextEnabled }));
    setShowAgain(false);
    setStatus(
      !nextEnabled
        ? "Saved. The notice is off."
        : payload?.resetForEveryone
          ? "Saved. Everyone will see it on their next homepage visit, even if they closed the old one."
          : "Saved. It is live on the homepage.",
    );
    router.refresh();
  }

  return (
    <div className="grid gap-4 rounded-ui border border-white/10 bg-white/[0.035] p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span
          className={`rounded-full border px-3 py-1 text-xs font-black uppercase ${
            form.enabled ? "border-gold/40 bg-gold/10 text-gold" : "border-white/12 text-paper/50"
          }`}
        >
          {form.enabled ? "Showing on homepage" : "Off"}
        </span>
        <button
          type="button"
          disabled={isSaving}
          onClick={() => save(!form.enabled)}
          className="focus-ring h-9 rounded-ui border border-white/15 px-4 text-xs font-black text-paper transition hover:border-paper disabled:opacity-50"
        >
          {form.enabled ? "Turn off" : "Turn on"}
        </button>
      </div>

      <label className="grid gap-1.5 text-xs font-black uppercase text-paper/50">
        Title
        <input value={form.title} onChange={(e) => update("title", e.target.value)} maxLength={200} className={inputClass} placeholder="Change in venue" />
      </label>
      <label className="grid gap-1.5 text-xs font-black uppercase text-paper/50">
        Message
        <textarea
          value={form.message}
          onChange={(e) => update("message", e.target.value)}
          maxLength={10000}
          className="min-h-64 w-full rounded-ui border border-white/10 bg-ink p-3 text-sm normal-case leading-6 text-paper"
          placeholder="What do you want people to know?"
        />
        <span className="text-right text-[11px] font-bold normal-case text-paper/35">{form.message.length.toLocaleString()} / 10,000</span>
      </label>
      <div className="grid gap-4 md:grid-cols-2">
        <label className="grid gap-1.5 text-xs font-black uppercase text-paper/50">
          Button text (optional)
          <input value={form.linkLabel} onChange={(e) => update("linkLabel", e.target.value)} maxLength={60} className={inputClass} placeholder="Get tickets" />
        </label>
        <label className="grid gap-1.5 text-xs font-black uppercase text-paper/50">
          Button link (optional)
          <input value={form.linkUrl} onChange={(e) => update("linkUrl", e.target.value)} maxLength={500} className={inputClass} placeholder="/events/fluxhouseparty or https://..." />
        </label>
      </div>
      <label className="flex cursor-pointer items-center gap-2 text-xs text-paper/62">
        <input type="checkbox" checked={showAgain} onChange={(e) => setShowAgain(e.target.checked)} className="size-3.5 accent-gold" />
        Show it again to people who already closed it (happens automatically when the text changes)
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={isSaving}
          onClick={() => save()}
          className="focus-ring h-11 rounded-ui bg-gold px-5 text-sm font-black text-ink transition hover:bg-paper disabled:opacity-50"
        >
          {isSaving ? "Saving..." : "Save notice"}
        </button>
        {status ? <p className="text-xs font-bold text-paper/55">{status}</p> : null}
      </div>
    </div>
  );
}
