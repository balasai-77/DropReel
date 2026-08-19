type DetailAnalytics = {
  trend: Array<{ label: string; value: number }>;
  contentPatterns: {
    analyzedPosts: number;
    topCaption: string | null;
    topScore: number | null;
    bottomCaption: string | null;
    bottomScore: number | null;
    message: string;
  };
};

export default function AnalyticsDetailPanel({ analytics }: { analytics?: DetailAnalytics }) {
  if (!analytics) return null;
  const max = Math.max(...analytics.trend.map((point) => point.value), 1);
  return <section className="mx-auto mt-4 max-w-5xl"><div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]"><div className="premium-workspace-card rounded-2xl border p-5"><p className="text-xs font-bold uppercase tracking-[0.12em] text-blue-400">Performance movement</p><h3 className="mt-1 text-base font-bold text-slate-100">Provider-returned time series</h3>{analytics.trend.length >= 2 ? <div className="mt-5 flex h-36 items-end gap-1.5 rounded-xl border border-slate-800 bg-slate-950/50 p-3">{analytics.trend.map((point, index) => <div key={`${point.label}-${index}`} className="group flex h-full flex-1 items-end" title={`${new Date(point.label).toLocaleDateString()}: ${new Intl.NumberFormat().format(point.value)}`}><div className="w-full rounded-t bg-gradient-to-t from-blue-700 to-cyan-300 transition group-hover:from-blue-500" style={{ height: `${Math.max(8, (point.value / max) * 100)}%` }} /></div>)}</div> : <p className="mt-5 rounded-xl border border-dashed border-slate-800 px-3 py-6 text-xs leading-5 text-slate-500">No provider time-series points are available yet. When the connected account returns daily performance data, this chart will show the latest movement.</p>}<p className="mt-3 text-[11px] text-slate-500">Trend bars reflect returned provider values; unavailable days are not estimated.</p></div><div className="premium-workspace-card rounded-2xl border p-5"><p className="text-xs font-bold uppercase tracking-[0.12em] text-blue-400">Content patterns</p><h3 className="mt-1 text-base font-bold text-slate-100">Published Reel comparison</h3><p className="mt-3 text-xs leading-5 text-slate-400">{analytics.contentPatterns.message}</p>{analytics.contentPatterns.analyzedPosts ? <div className="mt-4 space-y-3"><div className="rounded-xl border border-emerald-900 bg-emerald-950/25 p-3"><p className="text-[10px] font-bold uppercase tracking-wide text-emerald-300">Strongest returned signal</p><p className="mt-1 line-clamp-2 text-xs font-bold text-slate-100">{analytics.contentPatterns.topCaption}</p><p className="mt-2 text-[11px] text-emerald-200">Composite provider score: {new Intl.NumberFormat().format(analytics.contentPatterns.topScore ?? 0)}</p></div><div className="rounded-xl border border-slate-800 bg-slate-950/50 p-3"><p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Needs a new experiment</p><p className="mt-1 line-clamp-2 text-xs font-bold text-slate-100">{analytics.contentPatterns.bottomCaption}</p><p className="mt-2 text-[11px] text-slate-400">Composite provider score: {new Intl.NumberFormat().format(analytics.contentPatterns.bottomScore ?? 0)}</p></div></div> : <p className="mt-4 rounded-xl border border-dashed border-slate-800 px-3 py-6 text-xs leading-5 text-slate-500">No post-level metrics have been returned for published Reels yet. Refresh after the provider has captured performance data.</p>}</div></div></section>;
}
