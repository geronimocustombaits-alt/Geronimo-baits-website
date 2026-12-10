"use client";

import { useState } from "react";
import { trackEvent } from "./Tracker";

// "Share the hunt" buttons. Each shared link carries a small tag (?s=share-wa etc.)
// so visits from shared links show up under "Shared link" on the Stats page.
export default function ShareButtons({
  path = "/",
  text = "Check out Geronimo Baits: hand-poured soft plastics, made in SA 🎣",
  className = "",
}: {
  path?: string;
  text?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const url = (tag: string) => `https://geronimobaits.co.za${path}${path.includes("?") ? "&" : "?"}s=${tag}`;

  async function nativeShare() {
    if (!("share" in navigator)) return copy();
    trackEvent("share_native");
    try {
      await navigator.share({ title: "Geronimo Baits", text, url: url("share") });
    } catch {
      /* closed the share menu */
    }
  }

  async function copy() {
    trackEvent("share_copy");
    try {
      await navigator.clipboard.writeText(url("share-link"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this link:", url("share-link"));
    }
  }

  const btn =
    "rounded-2xl border-2 border-green-500 px-5 py-3 font-condensed text-lg font-bold uppercase tracking-wider text-green-400 transition hover:bg-green-500 hover:text-black";

  return (
    <div className={`flex flex-wrap justify-center gap-3 ${className}`}>
      <button type="button" onClick={nativeShare} className={`${btn} sm:hidden`}>
        Share
      </button>
      <a
        href={`https://wa.me/?text=${encodeURIComponent(`${text} ${url("share-wa")}`)}`}
        target="_blank"
        rel="noopener noreferrer"
        data-track="share_whatsapp"
        className={btn}
      >
        WhatsApp
      </a>
      <a
        href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url("share-fb"))}`}
        target="_blank"
        rel="noopener noreferrer"
        data-track="share_facebook"
        className={btn}
      >
        Facebook
      </a>
      <button type="button" onClick={copy} className={btn}>
        {copied ? "Copied ✓" : "Copy link"}
      </button>
    </div>
  );
}
