import { Copy, ExternalLink } from "lucide-react";
import { toast } from "sonner";

const callbackUrl = "https://reelflow-6reowvbq.manus.space/?provider_connected=instagram";

export default function ProviderCallbackNotice() {
  const copy = async () => {
    await navigator.clipboard.writeText(callbackUrl);
    toast.success("Upload-Post callback URL copied.");
  };
  return <div className="mt-3 rounded-xl border border-amber-700/60 bg-amber-950/25 p-3 text-xs text-amber-100"><p className="font-bold">Before connecting: allowlist the DropReel callback</p><p className="mt-1 leading-5">If Upload-Post reports an invalid <code>redirect_uri</code>, add this exact URL to the redirect allowlist for your provider API project:</p><div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-slate-950/70 px-2.5 py-2"><code className="min-w-0 break-all text-[10px] text-amber-200">{callbackUrl}</code><button type="button" onClick={copy} className="shrink-0 text-amber-300" title="Copy callback URL"><Copy className="h-3.5 w-3.5" /></button></div><p className="mt-2 flex items-center gap-1.5 text-[11px] text-amber-200/80"><ExternalLink className="h-3 w-3" />Then select Continue securely and return here to sync the account.</p></div>;
}
