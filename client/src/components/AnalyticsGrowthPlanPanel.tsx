import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Loader2, Sparkles } from "lucide-react";

type GrowthPlan = {
  summary: string;
  dataNotes: string[];
  recommendations: Array<{
    priority: "high" | "medium" | "low";
    title: string;
    rationale: string;
    experiment: string;
  }>;
};

export default function AnalyticsGrowthPlanPanel({ accountId, plan, isGenerating, onGenerate }: { accountId: number; plan?: GrowthPlan; isGenerating: boolean; onGenerate: () => void }) {
  if (!accountId) return null;
  return <section className="mx-auto mb-8 max-w-5xl"><div className="premium-workspace-card rounded-2xl border p-5"><div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.12em] text-blue-400">AI interpretation</p><h2 className="mt-1 text-lg font-black tracking-[-0.04em] text-slate-100">Generate a focused growth plan</h2><p className="mt-2 max-w-2xl text-xs leading-5 text-slate-400">The analysis uses only the account metrics and publishing history currently available to DropReel. It suggests experiments, not guaranteed reach or virality.</p></div><Button onClick={onGenerate} disabled={isGenerating} className="premium-primary shrink-0 rounded-xl">{isGenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}{plan ? "Regenerate AI plan" : "Generate AI plan"}</Button></div>{plan ? <div className="mt-5"><p className="rounded-xl border border-blue-900 bg-blue-950/40 p-3 text-sm leading-6 text-blue-100">{plan.summary}</p><div className="mt-4 grid gap-3 lg:grid-cols-2">{plan.recommendations.map((item, index) => <div key={`${item.title}-${index}`} className="rounded-xl border border-slate-800 bg-slate-950/60 p-4"><div className="flex items-center justify-between gap-3"><p className="text-sm font-bold text-slate-100">{item.title}</p><span className={cn("rounded-full px-2 py-1 text-[10px] font-bold uppercase", item.priority === "high" ? "bg-rose-950 text-rose-300" : item.priority === "medium" ? "bg-blue-950 text-blue-300" : "bg-slate-800 text-slate-300")}>{item.priority}</span></div><p className="mt-2 text-xs leading-5 text-slate-400">{item.rationale}</p><p className="mt-3 rounded-lg bg-slate-900 p-2.5 text-xs leading-5 text-blue-100"><b>Experiment:</b> {item.experiment}</p></div>)}</div>{plan.dataNotes.length ? <div className="mt-4 flex flex-wrap gap-2">{plan.dataNotes.map((note) => <span key={note} className="rounded-full bg-slate-900 px-2.5 py-1 text-[10px] text-slate-400">{note}</span>)}</div> : null}</div> : null}</div></section>;
}
