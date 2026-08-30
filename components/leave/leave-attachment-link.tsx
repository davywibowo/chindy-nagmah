"use client";

import { useState } from "react";
import { Loader2, Paperclip, ExternalLink } from "lucide-react";
import { getLeaveAttachmentSignedUrl } from "@/services/leave";

/**
 * Root cause of "works on laptop, stuck loading on mobile": the previous
 * version called `window.open(url)` AFTER awaiting the signed-URL server
 * action. Once a click handler awaits anything, the browser no longer
 * treats what follows as part of the original user gesture — desktop
 * browsers are lenient about this, but mobile Safari (and most mobile
 * Chrome) silently blocks a `window.open()` call in that situation, so the
 * button just sat there loading forever with no visible error.
 *
 * Fixed by splitting this into two real steps instead: fetch the signed
 * URL first, then render a genuine `<a target="_blank">` for the user to
 * tap. A native anchor click is a real browser navigation, not a
 * JS-triggered popup, so it works identically on desktop, Android, and
 * iPhone Safari — and gives an explicit "Buka Lampiran" affordance if
 * mobile can't preview the file type inline, exactly as a fallback should.
 */
export function LeaveAttachmentLink({ requestId, hasAttachment }: { requestId: string; hasAttachment: boolean }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);

  if (!hasAttachment) {
    return <p className="text-sm text-ink-300">Tidak ada lampiran</p>;
  }

  async function handleFetchUrl() {
    setLoading(true);
    setError(null);
    try {
      const result = await getLeaveAttachmentSignedUrl(requestId);
      if (!result.success || !result.url) {
        setError(result.error ?? "Gagal membuka lampiran");
        return;
      }
      setSignedUrl(result.url);
    } finally {
      setLoading(false);
    }
  }

  if (signedUrl) {
    return (
      <a
        href={signedUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="btn-secondary !py-1.5 text-xs"
        // The signed URL is short-lived — once tapped, clear it so a stale
        // link is never left sitting in the UI past its expiry.
        onClick={() => setTimeout(() => setSignedUrl(null), 0)}
      >
        <ExternalLink className="h-3.5 w-3.5" />
        Buka Lampiran
      </a>
    );
  }

  return (
    <div>
      <button type="button" onClick={handleFetchUrl} disabled={loading} className="btn-secondary !py-1.5 text-xs">
        {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Paperclip className="h-3.5 w-3.5" />}
        Lihat Lampiran
      </button>
      {error && <p className="mt-1 text-xs text-status-danger">{error}</p>}
    </div>
  );
}
