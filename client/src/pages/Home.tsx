import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { startLogin } from "@/const";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  Clock3,
  Copy,
  ExternalLink,
  Film,
  Hash,
  ImageIcon,
  Instagram,
  Library,
  Link2,
  Loader2,
  LockKeyhole,
  LogOut,
  Menu,
  Play,
  Plus,
  RefreshCw,
  Rocket,
  Settings2,
  ShieldCheck,
  Sparkles,
  WandSparkles,
  X,
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";

type View = "create" | "library" | "profiles" | "publishing";

const navItems: Array<{ id: View; label: string; icon: typeof Sparkles }> = [
  { id: "create", label: "Create", icon: Sparkles },
  { id: "library", label: "Library", icon: Library },
  { id: "profiles", label: "AI profiles", icon: Settings2 },
  { id: "publishing", label: "Publishing", icon: Rocket },
];

const tones = ["Professional", "Casual", "Funny", "Educational", "Inspirational", "Luxury", "Storytelling", "Promotional", "Minimal"];
const lengths = ["Short", "Medium", "Long"];
const languages = ["English", "Hindi", "Hinglish", "Spanish", "French"];
const hashtagStrategies = ["Minimal", "Balanced", "Broad", "Niche-focused"];

function metric(value: number | null | undefined, fallback = "—") {
  return value === null || value === undefined ? fallback : String(value);
}

function formatDuration(value: number | null | undefined) {
  if (!value) return "—";
  return `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
}

function formatDate(value: Date | string | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
}

export default function Home() {
  const { user, loading, isAuthenticated, logout } = useAuth();
  const utils = trpc.useUtils();
  const [view, setView] = useState<View>("create");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sourceUrl, setSourceUrl] = useState("");
  const [topic, setTopic] = useState("");
  const [selectedAssetId, setSelectedAssetId] = useState<number | null>(null);
  const [selectedProfileId, setSelectedProfileId] = useState<number | null>(null);
  const [selectedAccountId, setSelectedAccountId] = useState<number | null>(null);
  const [captionDraft, setCaptionDraft] = useState("");
  const [hookDraft, setHookDraft] = useState("");
  const [hashtagsDraft, setHashtagsDraft] = useState<string[]>([]);
  const [ctaDraft, setCtaDraft] = useState("");
  const [rightsConfirmed, setRightsConfirmed] = useState(false);
  const [scheduleMode, setScheduleMode] = useState<"now" | "later">("now");
  const [scheduleAt, setScheduleAt] = useState("");
  const [connectOpen, setConnectOpen] = useState(false);
  const [providerUserId, setProviderUserId] = useState("");
  const [accountName, setAccountName] = useState("");
  const [instagramHandle, setInstagramHandle] = useState("");
  const [profileName, setProfileName] = useState("");
  const [profileTone, setProfileTone] = useState("Casual");
  const [profileLength, setProfileLength] = useState("Medium");
  const [profileLanguage, setProfileLanguage] = useState("English");
  const [profileEmoji, setProfileEmoji] = useState("Light");
  const [profileStrategy, setProfileStrategy] = useState("Balanced");
  const [profileAudience, setProfileAudience] = useState("");
  const [profileVoice, setProfileVoice] = useState("");
  const [profileCta, setProfileCta] = useState("Follow");
  const [profileAutoSuggest, setProfileAutoSuggest] = useState(true);

  const overviewQuery = trpc.workspace.overview.useQuery(undefined, { enabled: isAuthenticated });
  const selectedAsset = overviewQuery.data?.mediaAssets.find((asset) => asset.id === selectedAssetId) ?? overviewQuery.data?.mediaAssets[0];
  const selectedProfile = overviewQuery.data?.aiProfiles.find((profile) => profile.id === selectedProfileId) ?? overviewQuery.data?.profile;
  const suggestionInput = useMemo(() => ({ mediaAssetId: selectedAsset?.id ?? 0 }), [selectedAsset?.id]);
  const latestSuggestionQuery = trpc.workspace.latestSuggestion.useQuery(suggestionInput, { enabled: Boolean(selectedAsset?.id) });

  const applySuggestion = (suggestion: { caption: string; hook: string; hashtags: string[]; cta: string } | null | undefined) => {
    if (!suggestion) return;
    setCaptionDraft(suggestion.caption);
    setHookDraft(suggestion.hook);
    setHashtagsDraft(suggestion.hashtags);
    setCtaDraft(suggestion.cta);
  };

  useEffect(() => {
    if (overviewQuery.data?.mediaAssets[0] && !selectedAssetId) setSelectedAssetId(overviewQuery.data.mediaAssets[0].id);
    if (overviewQuery.data?.profile && !selectedProfileId) setSelectedProfileId(overviewQuery.data.profile.id);
  }, [overviewQuery.data, selectedAssetId, selectedProfileId]);

  useEffect(() => {
    applySuggestion(latestSuggestionQuery.data);
  }, [latestSuggestionQuery.data]);

  const importMutation = trpc.workspace.importFromLink.useMutation({
    onSuccess: (result) => {
      setSelectedAssetId(result.asset.id);
      applySuggestion(result.suggestion);
      setSourceUrl("");
      setTopic("");
      utils.workspace.overview.invalidate();
      toast.success(result.autoSuggested ? "Reel prepared with AI suggestions." : "Public link prepared for review.");
    },
    onError: (error) => toast.error(error.message),
  });

  const generateMutation = trpc.workspace.generateContent.useMutation({
    onSuccess: (result) => {
      applySuggestion(result);
      utils.workspace.latestSuggestion.invalidate();
      toast.success("Fresh AI suggestions are ready for your review.");
    },
    onError: (error) => toast.error(error.message),
  });

  const createProfileMutation = trpc.workspace.createProfile.useMutation({
    onSuccess: (profile) => {
      setSelectedProfileId(profile.id);
      setProfileName("");
      setProfileAudience("");
      setProfileVoice("");
      utils.workspace.overview.invalidate();
      toast.success("AI profile saved.");
    },
    onError: (error) => toast.error(error.message),
  });

  const connectMutation = trpc.workspace.connectUploadPostAccount.useMutation({
    onSuccess: () => {
      setConnectOpen(false);
      setProviderUserId("");
      setAccountName("");
      setInstagramHandle("");
      utils.workspace.overview.invalidate();
      toast.success("Instagram account is ready for publishing.");
    },
    onError: (error) => toast.error(error.message),
  });

  const publishMutation = trpc.workspace.publish.useMutation({
    onSuccess: () => {
      utils.workspace.overview.invalidate();
      setView("publishing");
      toast.success(scheduleMode === "later" ? "Your Reel is scheduled with the publishing provider." : "Your Reel has been handed to the publishing provider.");
    },
    onError: (error) => toast.error(error.message),
  });

  const refreshStatusMutation = trpc.workspace.refreshPublishingStatus.useMutation({
    onSuccess: () => {
      utils.workspace.overview.invalidate();
      toast.success("Publishing status refreshed.");
    },
    onError: (error) => toast.error(error.message),
  });

  const submitImport = (event: FormEvent) => {
    event.preventDefault();
    if (!isAuthenticated) return startLogin();
    importMutation.mutate({ sourceUrl, topic: topic || undefined, aiProfileId: selectedProfile?.id });
  };

  const saveProfile = (event: FormEvent) => {
    event.preventDefault();
    createProfileMutation.mutate({
      name: profileName,
      tone: profileTone,
      captionLength: profileLength,
      language: profileLanguage,
      emojiUsage: profileEmoji,
      hashtagStrategy: profileStrategy,
      audience: profileAudience || undefined,
      brandVoice: profileVoice || undefined,
      ctaPreference: profileCta,
      autoSuggest: profileAutoSuggest,
    });
  };

  const submitPublish = () => {
    if (!selectedAsset || !connectedAccount) return toast.error("Connect an Upload-Post Instagram account first.");
    if (!rightsConfirmed) return toast.error("Confirm that you have publishing rights before continuing.");
    if (scheduleMode === "later" && !scheduleAt) return toast.error("Choose a future date and time for this Reel.");
    publishMutation.mutate({
      mediaAssetId: selectedAsset.id,
      socialAccountId: connectedAccount.id,
      caption: `${captionDraft}\n\n${hashtagsDraft.join(" ")}`.trim(),
      rightsConfirmed: true,
      scheduledFor: scheduleMode === "later" ? new Date(scheduleAt) : undefined,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    });
  };

  const copyText = async (value: string, label: string) => {
    await navigator.clipboard.writeText(value);
    toast.success(`${label} copied.`);
  };

  const connectedAccounts = overviewQuery.data?.accounts.filter((account) => account.connectionStatus === "connected") ?? [];
  const connectedAccount = connectedAccounts.find((account) => account.id === selectedAccountId) ?? connectedAccounts[0];
  const suggestionReady = Boolean(captionDraft || latestSuggestionQuery.data);

  return (
    <div className="min-h-screen bg-[#f7f7f3] text-[#17251f] selection:bg-[#b9f1dd]">
      <header className="sticky top-0 z-50 border-b border-[#dbe2d6] bg-[#f7f7f3]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <button className="flex items-center gap-2.5" onClick={() => setView("create")} aria-label="Go to DropReel home">
            <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-[#115e59] text-white shadow-[0_6px_18px_rgba(17,94,89,0.18)]"><Film className="h-4 w-4" /></span>
            <span className="text-[17px] font-bold tracking-[-0.04em]">DropReel</span>
          </button>
          <div className="hidden items-center gap-2 md:flex">
            <span className={cn("mr-2 text-xs font-medium", overviewQuery.data?.providerConfigured ? "text-[#17795d]" : "text-[#a65730]")}>{overviewQuery.data?.providerConfigured ? "Publishing provider ready" : "Provider setup needed"}</span>
            {isAuthenticated ? (
              <>
                <Button size="sm" variant="ghost" onClick={logout} className="gap-2 text-[#506157]"><LogOut className="h-3.5 w-3.5" /> Sign out</Button>
                <span className="grid h-8 w-8 place-items-center rounded-full bg-[#d9efe4] text-xs font-bold text-[#115e59]">{user?.name?.slice(0, 1).toUpperCase() ?? "U"}</span>
              </>
            ) : <Button size="sm" onClick={() => startLogin()} className="rounded-full bg-[#115e59] px-5 text-white hover:bg-[#0c504c]">Sign in</Button>}
          </div>
          <Button size="icon" variant="ghost" className="md:hidden" onClick={() => setMobileNavOpen((value) => !value)}>{mobileNavOpen ? <X /> : <Menu />}</Button>
        </div>
      </header>

      {mobileNavOpen && (
        <div className="fixed inset-x-0 top-16 z-40 border-b border-[#dbe2d6] bg-[#f7f7f3] p-4 md:hidden">
          {navItems.map((item) => <button key={item.id} onClick={() => { setView(item.id); setMobileNavOpen(false); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold"><item.icon className="h-4 w-4" />{item.label}</button>)}
        </div>
      )}

      <div className="mx-auto grid max-w-[1440px] lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="hidden border-r border-[#dbe2d6] px-4 py-7 lg:block">
          <nav className="space-y-1">
            {navItems.map((item) => <button key={item.id} onClick={() => setView(item.id)} className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition", view === item.id ? "bg-[#d9efe4] text-[#0f514d]" : "text-[#64756a] hover:bg-[#ecf0e9] hover:text-[#17251f]")}><item.icon className="h-4 w-4" />{item.label}</button>)}
          </nav>
          <div className="mt-10 rounded-2xl border border-[#d6ded1] bg-white p-4">
            <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-[#6d7d72]"><ShieldCheck className="h-3.5 w-3.5 text-[#17795d]" /> Rights-first</div>
            <p className="text-xs leading-5 text-[#66766b]">DropReel retains source attribution. It does not bypass privacy controls or remove watermarks.</p>
          </div>
        </aside>

        <main className="min-w-0 px-4 py-7 sm:px-6 lg:px-10 lg:py-10">
          {view === "create" && <section className="mx-auto max-w-6xl">
            <div className="mb-8 grid gap-7 rounded-[28px] border border-[#dce5d8] bg-white p-6 shadow-[0_18px_55px_rgba(27,55,38,0.06)] lg:grid-cols-[1.08fr_.92fr] lg:p-9">
              <div className="flex flex-col justify-center">
                <div className="mb-4 inline-flex w-fit items-center gap-2 rounded-full bg-[#ebf7f0] px-3 py-1.5 text-xs font-bold text-[#167051]"><Sparkles className="h-3.5 w-3.5" /> Link-first publishing workspace</div>
                <h1 className="max-w-xl text-4xl font-black tracking-[-0.055em] text-[#173126] sm:text-5xl">Paste a public Reel link.<br /><span className="text-[#17795d]">We’ll prepare it for Instagram.</span></h1>
                <p className="mt-4 max-w-xl text-[15px] leading-7 text-[#637268]">Import an existing public Reel or video by link — no manual upload required. Shape the copy with AI, review every suggestion, then publish or schedule through your connected Instagram provider.</p>
              </div>
              <div className="relative min-h-48 overflow-hidden rounded-2xl bg-[#115e59] p-6 text-white">
                <div className="absolute -right-10 -top-14 h-44 w-44 rounded-full bg-[#4ecda3]/30 blur-2xl" />
                <div className="absolute -bottom-12 left-10 h-36 w-36 rounded-full bg-[#f2c165]/20 blur-2xl" />
                <div className="relative">
                  <div className="mb-7 flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-white/15"><Play className="h-4 w-4 fill-current" /></span><div><p className="text-sm font-bold">Your flow, in one line</p><p className="text-xs text-white/65">No file juggling. No lost context.</p></div></div>
                  <div className="flex items-center gap-2 text-[11px] font-bold"><span className="rounded-full bg-white/15 px-2.5 py-1.5">Link</span><ChevronRight className="h-3 w-3 text-white/50" /><span className="rounded-full bg-white/15 px-2.5 py-1.5">AI prep</span><ChevronRight className="h-3 w-3 text-white/50" /><span className="rounded-full bg-white/15 px-2.5 py-1.5">Publish</span></div>
                </div>
              </div>
            </div>

            <form onSubmit={submitImport} className="rounded-[24px] border border-[#dbe5d8] bg-white p-4 shadow-[0_12px_32px_rgba(27,55,38,0.04)] sm:p-5">
              <div className="flex flex-col gap-3 lg:flex-row">
                <div className="relative flex-1"><Link2 className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b7a70]" /><Input value={sourceUrl} onChange={(event) => setSourceUrl(event.target.value)} required type="url" placeholder="Paste a public Reel or video link" className="h-13 rounded-xl border-[#d5dfd0] bg-[#fbfcfa] pl-11 text-[15px] shadow-none focus-visible:ring-[#30a97f]" /></div>
                <Button type="submit" disabled={importMutation.isPending} className="h-13 rounded-xl bg-[#115e59] px-7 text-sm font-bold text-white hover:bg-[#0b4c48]">{importMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ArrowRight className="mr-2 h-4 w-4" />}Import</Button>
              </div>
              <div className="mt-3 flex flex-col gap-2 px-1 text-xs text-[#77867c] sm:flex-row sm:items-center sm:justify-between"><span>No manual upload required. Import an existing public Reel or video by link.</span><span className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-[#21825f]" /> Public Instagram Reels + YouTube videos/Shorts</span></div>
              <Textarea value={topic} onChange={(event) => setTopic(event.target.value)} className="mt-4 min-h-20 resize-none rounded-xl border-[#e1e8dd] bg-[#fcfdfb] text-sm" placeholder="Optional: What's this Reel about? For example: A 30-second Reel showing 5 productivity hacks." />
              {isAuthenticated && overviewQuery.data?.aiProfiles.length ? <div className="mt-4 flex items-center justify-between rounded-xl bg-[#f3f7f2] px-3 py-2.5"><span className="text-xs font-semibold text-[#66766b]">AI profile for this import</span><Select value={String(selectedProfile?.id ?? "")} onValueChange={(value) => setSelectedProfileId(Number(value))}><SelectTrigger className="h-8 w-44 border-0 bg-white text-xs shadow-none"><SelectValue /></SelectTrigger><SelectContent>{overviewQuery.data.aiProfiles.map((profile) => <SelectItem key={profile.id} value={String(profile.id)}>{profile.name}</SelectItem>)}</SelectContent></Select></div> : null}
            </form>

            {!isAuthenticated && <div className="mt-5 flex items-center gap-3 rounded-2xl border border-[#e1e6dc] bg-[#eef4ef] p-4 text-sm text-[#587062]"><LockKeyhole className="h-4 w-4 text-[#17795d]" />Sign in to save your imports, AI profiles, and publishing history.</div>}

            {selectedAsset ? <div className="mt-8 grid gap-6 xl:grid-cols-[minmax(0,1.18fr)_380px]">
              <section className="overflow-hidden rounded-[24px] border border-[#dce5d8] bg-white shadow-[0_12px_32px_rgba(27,55,38,0.04)]">
                <div className="flex items-center justify-between border-b border-[#e7ece3] px-5 py-4"><div><p className="text-sm font-bold">Imported media</p><p className="text-xs text-[#78867e]">Attribution retained · editor ready</p></div><span className="rounded-full bg-[#fff2db] px-2.5 py-1 text-[11px] font-bold text-[#a65e19]">Needs rights confirmation</span></div>
                <div className="grid gap-5 p-5 md:grid-cols-[210px_minmax(0,1fr)]">
                  <div className="relative aspect-[9/14] overflow-hidden rounded-2xl bg-[#173126]">
                    <iframe title={`Imported ${selectedAsset.sourcePlatform} video`} src={selectedAsset.previewUrl ?? selectedAsset.sourceUrl} className="absolute inset-0 h-full w-full bg-[#173126]" allowFullScreen />
                    <div className="absolute bottom-2 left-2 rounded-lg bg-black/55 px-2 py-1 text-[10px] font-bold text-white">SOURCE PREVIEW</div>
                  </div>
                  <div className="min-w-0"><div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-[#17795d]"><span className="grid h-5 w-5 place-items-center rounded-md bg-[#e4f5ec]">{selectedAsset.sourcePlatform === "instagram" ? <Instagram className="h-3 w-3" /> : <Play className="h-3 w-3 fill-current" />}</span>Imported from {selectedAsset.sourcePlatform}</div><h2 className="text-xl font-extrabold tracking-[-0.035em] text-[#20352a]">{selectedAsset.sourceTitle || "Untitled public video"}</h2><p className="mt-1 text-sm text-[#6b7b71]">{selectedAsset.sourceAuthor ? `by ${selectedAsset.sourceAuthor}` : "Source author shown when publicly available"}</p><a className="mt-4 flex max-w-full items-center gap-2 truncate text-xs font-medium text-[#397c68] hover:underline" href={selectedAsset.sourceUrl} target="_blank" rel="noreferrer"><Link2 className="h-3.5 w-3.5 shrink-0" />{selectedAsset.sourceUrl}</a>
                    <div className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-[#e2e9df] bg-[#e2e9df] text-xs sm:grid-cols-4"><InfoMetric label="Duration" value={formatDuration(selectedAsset.durationSeconds)} /><InfoMetric label="Resolution" value={selectedAsset.width && selectedAsset.height ? `${selectedAsset.width} × ${selectedAsset.height}` : "—"} /><InfoMetric label="Ratio" value={selectedAsset.aspectRatio || "—"} /><InfoMetric label="Status" value={selectedAsset.importStatus.replaceAll("_", " ")} /></div>
                    <div className="mt-4 rounded-xl bg-[#f7f9f5] p-3 text-xs leading-5 text-[#68766e]"><CircleAlert className="mr-1.5 inline h-3.5 w-3.5 text-[#bd6d28]" />This source remains attributed. Before publishing, confirm that you have permission to use the media. Watermark removal is not available.</div>
                  </div>
                </div>
              </section>

              <section className="rounded-[24px] border border-[#dce5d8] bg-white p-5 shadow-[0_12px_32px_rgba(27,55,38,0.04)]"><div className="mb-4 flex items-start justify-between"><div><div className="flex items-center gap-2"><span className="grid h-7 w-7 place-items-center rounded-lg bg-[#ede6ff] text-[#6841b4]"><WandSparkles className="h-4 w-4" /></span><h2 className="font-bold">AI Suggestions</h2></div><p className="mt-1 text-xs text-[#75837b]">Based on available metadata and your profile.</p></div><Button size="sm" variant="outline" onClick={() => selectedAsset && generateMutation.mutate({ mediaAssetId: selectedAsset.id, aiProfileId: selectedProfile?.id })} disabled={generateMutation.isPending} className="rounded-lg border-[#d7e1d3] text-xs">{generateMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="mr-1.5 h-3.5 w-3.5" />}Regenerate</Button></div>
                <SuggestionField icon={Sparkles} label="Suggested caption" value={captionDraft} onChange={setCaptionDraft} onCopy={() => copyText(captionDraft, "Caption")} multiline /><SuggestionField icon={Hash} label="Suggested hashtags" value={hashtagsDraft.join(" ")} onChange={(value) => setHashtagsDraft(value.split(/\s+/).filter(Boolean))} onCopy={() => copyText(hashtagsDraft.join(" "), "Hashtags")} /><SuggestionField icon={Film} label="Suggested hook" value={hookDraft} onChange={setHookDraft} onCopy={() => copyText(hookDraft, "Hook")} /><SuggestionField icon={ArrowRight} label="Suggested CTA" value={ctaDraft} onChange={setCtaDraft} onCopy={() => copyText(ctaDraft, "CTA")} />
                <Button onClick={() => selectedAsset && generateMutation.mutate({ mediaAssetId: selectedAsset.id, aiProfileId: selectedProfile?.id })} disabled={generateMutation.isPending} className="mt-4 h-10 w-full rounded-xl bg-[#1e264f] text-sm font-bold text-white hover:bg-[#151c42]"><Sparkles className="mr-2 h-4 w-4" />Optimize with AI</Button>
              </section>
            </div> : <EmptyWorkspace />}

            {selectedAsset && <section className="mt-6 rounded-[24px] border border-[#dce5d8] bg-white p-5 shadow-[0_12px_32px_rgba(27,55,38,0.04)] sm:p-6"><div className="flex flex-col gap-4 border-b border-[#e8eee4] pb-5 lg:flex-row lg:items-center lg:justify-between"><div><p className="text-sm font-bold">Ready to hand off?</p><p className="mt-1 text-sm text-[#6e7c73]">Choose your account, review the final caption, then publish or schedule.</p></div>{connectedAccount ? <div className="flex items-center gap-2 rounded-full bg-[#e9f7ef] px-3 py-2 text-xs font-bold text-[#176e52]"><CheckCircle2 className="h-3.5 w-3.5" />{connectedAccount.displayName} connected</div> : <Button variant="outline" onClick={() => setConnectOpen(true)} className="rounded-xl border-[#bdd7ca] text-[#12614f]"><Instagram className="mr-2 h-4 w-4" />Connect Instagram</Button>}</div>
              {connectOpen && <div className="mt-5 rounded-2xl border border-[#d8e4d6] bg-[#f7faf6] p-4"><div className="flex items-start justify-between"><div><p className="text-sm font-bold">Connect through Upload-Post</p><p className="mt-1 text-xs leading-5 text-[#6c7b71]">First connect your Instagram account in your Upload-Post workspace, then save that provider profile ID here. This keeps social authorization with the provider.</p></div><Button size="icon" variant="ghost" onClick={() => setConnectOpen(false)}><X className="h-4 w-4" /></Button></div><div className="mt-4 grid gap-3 md:grid-cols-3"><Input value={providerUserId} onChange={(event) => setProviderUserId(event.target.value)} placeholder="Provider profile ID" /><Input value={accountName} onChange={(event) => setAccountName(event.target.value)} placeholder="Account display name" /><Input value={instagramHandle} onChange={(event) => setInstagramHandle(event.target.value)} placeholder="@instagram_handle (optional)" /></div><div className="mt-3 flex items-center justify-between"><a href="https://app.upload-post.com" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#167051] hover:underline">Open Upload-Post <ExternalLink className="h-3 w-3" /></a><Button size="sm" disabled={!providerUserId || !accountName || connectMutation.isPending} onClick={() => connectMutation.mutate({ providerUserId, displayName: accountName, instagramHandle: instagramHandle || undefined })} className="rounded-lg bg-[#115e59] text-white">Save connection</Button></div></div>}
              <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_1fr]"><div><Label className="text-xs font-bold uppercase tracking-[0.08em] text-[#6d7d72]">Final caption</Label><Textarea value={`${captionDraft}${hashtagsDraft.length ? `\n\n${hashtagsDraft.join(" ")}` : ""}`} onChange={(event) => { const [caption, ...tags] = event.target.value.split("\n\n"); setCaptionDraft(caption); setHashtagsDraft(tags.join(" ").split(/\s+/).filter(Boolean)); }} className="mt-2 min-h-36 resize-none rounded-xl border-[#d9e3d5] bg-[#fcfdfb] text-sm leading-6" /></div><div><Label className="text-xs font-bold uppercase tracking-[0.08em] text-[#6d7d72]">Instagram account</Label>{connectedAccounts.length ? <Select value={String(connectedAccount?.id ?? "")} onValueChange={(value) => setSelectedAccountId(Number(value))}><SelectTrigger className="mt-2 h-10 rounded-xl border-[#d9e3d5]"><SelectValue /></SelectTrigger><SelectContent>{connectedAccounts.map((account) => <SelectItem key={account.id} value={String(account.id)}>{account.instagramHandle || account.displayName}</SelectItem>)}</SelectContent></Select> : <div className="mt-2 rounded-xl border border-dashed border-[#d8e1d4] px-3 py-3 text-xs text-[#708076]">Connect an account to unlock publishing.</div>}<div className="mt-3 rounded-xl bg-[#18382e] p-3 text-white"><div className="flex items-center gap-2 text-xs font-bold"><Instagram className="h-3.5 w-3.5" />Final Instagram Reel preview</div><p className="mt-1 text-[11px] text-white/70">Posting to {connectedAccount?.instagramHandle || connectedAccount?.displayName || "your selected account"} with the caption shown.</p></div><Label className="mt-4 block text-xs font-bold uppercase tracking-[0.08em] text-[#6d7d72]">Publish timing</Label><div className="mt-2 flex rounded-xl bg-[#edf2ea] p-1"><button onClick={() => setScheduleMode("now")} className={cn("flex-1 rounded-lg px-3 py-2 text-xs font-bold", scheduleMode === "now" ? "bg-white text-[#115e59] shadow-sm" : "text-[#78867d]")}>Publish now</button><button onClick={() => setScheduleMode("later")} className={cn("flex-1 rounded-lg px-3 py-2 text-xs font-bold", scheduleMode === "later" ? "bg-white text-[#115e59] shadow-sm" : "text-[#78867d]")}>Schedule</button></div>{scheduleMode === "later" ? <Input type="datetime-local" value={scheduleAt} onChange={(event) => setScheduleAt(event.target.value)} className="mt-3 h-10 rounded-xl border-[#d9e3d5]" /> : <div className="mt-3 flex items-center gap-2 rounded-xl border border-dashed border-[#d8e1d4] px-3 py-3 text-xs text-[#708076]"><Clock3 className="h-3.5 w-3.5" />Provider processes delivery asynchronously.</div>}<div className="mt-5 flex items-start gap-2.5 rounded-xl bg-[#fff8ea] p-3"><Checkbox id="rights" checked={rightsConfirmed} onCheckedChange={(value) => setRightsConfirmed(value === true)} className="mt-0.5 border-[#c7a266] data-[state=checked]:bg-[#a5661f]" /><Label htmlFor="rights" className="cursor-pointer text-xs leading-5 text-[#765630]">I confirm that I have the right to publish this media to the selected Instagram account and understand that source attribution is retained.</Label></div></div></div>
              <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-center gap-2 text-xs text-[#728177]"><ShieldCheck className="h-4 w-4 text-[#17795d]" />AI copy remains editable. Nothing is posted without your action.</div><Button onClick={submitPublish} disabled={!suggestionReady || publishMutation.isPending || !connectedAccount} className="h-11 rounded-xl bg-[#115e59] px-6 text-sm font-bold text-white hover:bg-[#0b4c48]">{publishMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : scheduleMode === "later" ? <Clock3 className="mr-2 h-4 w-4" /> : <Rocket className="mr-2 h-4 w-4" />}{scheduleMode === "later" ? "Schedule Reel" : "Publish to Instagram"}</Button></div>
            </section>}
          </section>}

          {view === "library" && <section className="mx-auto max-w-5xl"><SectionHeader eyebrow="Your source library" title="Imported public videos" description="Every import retains its original source link and attribution details." /><div className="grid gap-4 md:grid-cols-2">{overviewQuery.data?.mediaAssets.length ? overviewQuery.data.mediaAssets.map((asset) => <button key={asset.id} onClick={() => { setSelectedAssetId(asset.id); setView("create"); }} className="group flex gap-4 rounded-2xl border border-[#dce5d8] bg-white p-4 text-left transition hover:-translate-y-0.5 hover:shadow-lg"><div className="grid h-20 w-14 shrink-0 place-items-center rounded-xl bg-[#d9efe4] text-[#17795d]">{asset.sourcePlatform === "instagram" ? <Instagram className="h-5 w-5" /> : <Play className="h-5 w-5 fill-current" />}</div><div className="min-w-0"><div className="mb-1 flex items-center gap-2"><span className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#17795d]">{asset.sourcePlatform}</span><span className="rounded-full bg-[#f5f2e7] px-2 py-0.5 text-[10px] font-bold text-[#9a7022]">{asset.importStatus.replaceAll("_", " ")}</span></div><p className="truncate text-sm font-bold">{asset.sourceTitle || "Untitled public video"}</p><p className="mt-1 text-xs text-[#7a887f]">Imported {formatDate(asset.importedAt)}</p></div></button>) : <EmptyWorkspace />}</div></section>}

          {view === "profiles" && <section className="mx-auto max-w-5xl"><SectionHeader eyebrow="Personalize every suggestion" title="AI content profiles" description="Save a voice for each audience, brand, or connected social account. Auto-suggest is on by default." /><div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]"><div className="space-y-3">{overviewQuery.data?.aiProfiles.map((profile) => <button key={profile.id} onClick={() => setSelectedProfileId(profile.id)} className={cn("w-full rounded-2xl border p-4 text-left transition", selectedProfile?.id === profile.id ? "border-[#61b897] bg-[#eaf7ef]" : "border-[#dce5d8] bg-white hover:border-[#bdd8c8]")}><div className="flex items-center justify-between"><p className="text-sm font-bold">{profile.name}</p>{profile.isDefault && <span className="rounded-full bg-white px-2 py-1 text-[10px] font-bold text-[#17795d]">DEFAULT</span>}</div><p className="mt-1 text-xs text-[#6d7c73]">{profile.tone} · {profile.language} · {profile.captionLength} captions</p><div className="mt-3 flex items-center gap-1.5 text-[11px] font-bold text-[#5d7468]">{profile.autoSuggest ? <CheckCircle2 className="h-3.5 w-3.5 text-[#238063]" /> : <CircleAlert className="h-3.5 w-3.5" />}Auto-suggest {profile.autoSuggest ? "on" : "off"}</div></button>)}</div><form onSubmit={saveProfile} className="rounded-[24px] border border-[#dce5d8] bg-white p-5 shadow-[0_12px_32px_rgba(27,55,38,0.04)]"><div className="mb-5 flex items-center gap-2"><span className="grid h-8 w-8 place-items-center rounded-lg bg-[#ede6ff] text-[#6841b4]"><Plus className="h-4 w-4" /></span><div><p className="text-sm font-bold">New AI profile</p><p className="text-xs text-[#78867d]">Apply it to your next import.</p></div></div><div className="grid gap-4 sm:grid-cols-2"><Field label="Profile name" className="sm:col-span-2"><Input required value={profileName} onChange={(event) => setProfileName(event.target.value)} placeholder="e.g. Personal Creator" className="rounded-xl" /></Field><SelectField label="Caption tone" value={profileTone} onChange={setProfileTone} options={tones} /><SelectField label="Caption length" value={profileLength} onChange={setProfileLength} options={lengths} /><SelectField label="Language" value={profileLanguage} onChange={setProfileLanguage} options={languages} /><SelectField label="Emoji usage" value={profileEmoji} onChange={setProfileEmoji} options={["None", "Light", "Moderate", "Heavy"]} /><SelectField label="Hashtag strategy" value={profileStrategy} onChange={setProfileStrategy} options={hashtagStrategies} /><SelectField label="CTA preference" value={profileCta} onChange={setProfileCta} options={["No CTA", "Comment", "Follow", "Save", "Share", "Visit website"]} /><Field label="Target audience" className="sm:col-span-2"><Input value={profileAudience} onChange={(event) => setProfileAudience(event.target.value)} placeholder="e.g. Content creators in India" className="rounded-xl" /></Field><Field label="Brand voice" className="sm:col-span-2"><Textarea value={profileVoice} onChange={(event) => setProfileVoice(event.target.value)} placeholder="e.g. Confident, friendly, concise, educational" className="min-h-20 resize-none rounded-xl" /></Field></div><label className="mt-5 flex cursor-pointer items-center gap-3 rounded-xl bg-[#f3f8f2] p-3"><Checkbox checked={profileAutoSuggest} onCheckedChange={(value) => setProfileAutoSuggest(value === true)} /><span className="text-xs leading-5 text-[#53685d]"><b className="text-[#2a4a3a]">Automatically generate AI suggestions after importing.</b><br />You can still edit every suggestion before publishing.</span></label><Button type="submit" disabled={createProfileMutation.isPending} className="mt-5 h-10 w-full rounded-xl bg-[#115e59] text-white">Save AI profile</Button></form></div></section>}

          {view === "publishing" && <section className="mx-auto max-w-5xl"><SectionHeader eyebrow="Delivery status" title="Publishing activity" description="Upload-Post handles asynchronous delivery and reports the request state here." /><div className="overflow-hidden rounded-[24px] border border-[#dce5d8] bg-white shadow-[0_12px_32px_rgba(27,55,38,0.04)]"><div className="grid grid-cols-[1.3fr_.8fr_.7fr] border-b border-[#e6ece1] px-5 py-3 text-[10px] font-bold uppercase tracking-[0.1em] text-[#819086]"><span>Reel</span><span>Status</span><span>Timing</span></div>{overviewQuery.data?.jobs.length ? overviewQuery.data.jobs.map((job) => <div key={job.id} className="grid grid-cols-[1.3fr_.8fr_.7fr] items-center border-b border-[#eef2eb] px-5 py-4 text-sm last:border-0"><div className="min-w-0"><p className="truncate font-bold">{job.caption.slice(0, 54)}{job.caption.length > 54 ? "…" : ""}</p><p className="mt-1 text-xs text-[#7c8981]">Upload-Post request {job.providerRequestId || "pending"}</p></div><div className="flex items-center gap-2"><span className={cn("w-fit rounded-full px-2.5 py-1 text-[11px] font-bold", job.status === "published" ? "bg-[#e9f8ef] text-[#187054]" : job.status === "failed" ? "bg-[#fff0ec] text-[#ad4f3c]" : "bg-[#fff7e6] text-[#a06b16]")}>{job.status}</span>{job.providerRequestId ? <Button size="icon" variant="ghost" onClick={() => refreshStatusMutation.mutate({ jobId: job.id })} disabled={refreshStatusMutation.isPending} className="h-7 w-7 text-[#547065]" title="Refresh provider status"><RefreshCw className={cn("h-3.5 w-3.5", refreshStatusMutation.isPending && "animate-spin")} /></Button> : null}</div><span className="text-xs text-[#697a70]">{job.scheduledFor ? formatDate(job.scheduledFor) : "Now"}</span></div>) : <div className="p-10 text-center text-sm text-[#75837a]"><Rocket className="mx-auto mb-3 h-7 w-7 text-[#a9b7ad]" />No publishing jobs yet. Prepare a Reel in Create to get started.</div>}</div></section>}
        </main>
      </div>
    </div>
  );
}

function InfoMetric({ label, value }: { label: string; value: string }) { return <div className="bg-white px-2.5 py-3"><p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#8a978e]">{label}</p><p className="mt-1 truncate text-xs font-bold capitalize text-[#405147]">{value}</p></div>; }
function SectionHeader({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) { return <div className="mb-6"><p className="text-xs font-bold uppercase tracking-[0.12em] text-[#17795d]">{eyebrow}</p><h1 className="mt-2 text-3xl font-black tracking-[-0.05em] text-[#20352a]">{title}</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-[#718077]">{description}</p></div>; }
function EmptyWorkspace() { return <div className="mt-8 rounded-[24px] border border-dashed border-[#cbd8c7] bg-[#fbfcfa] p-10 text-center"><div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[#e5f5eb] text-[#17795d]"><ImageIcon className="h-5 w-5" /></div><p className="mt-4 text-sm font-bold">Your editor is waiting for a public link.</p><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#748279]">Paste a public Instagram Reel or YouTube link above. DropReel will validate the source and prepare editable publishing suggestions.</p></div>; }
function Field({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) { return <div className={className}><Label className="text-xs font-bold text-[#53665c]">{label}</Label><div className="mt-1.5">{children}</div></div>; }
function SelectField({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: string[] }) { return <Field label={label}><Select value={value} onValueChange={onChange}><SelectTrigger className="h-10 rounded-xl"><SelectValue /></SelectTrigger><SelectContent>{options.map((option) => <SelectItem key={option} value={option}>{option}</SelectItem>)}</SelectContent></Select></Field>; }
function SuggestionField({ icon: Icon, label, value, onChange, onCopy, multiline }: { icon: typeof Sparkles; label: string; value: string; onChange: (value: string) => void; onCopy: () => void; multiline?: boolean }) { return <div className="mt-3"><div className="mb-1.5 flex items-center justify-between"><span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[#66776d]"><Icon className="h-3.5 w-3.5 text-[#6a49bb]" />{label}</span><button type="button" onClick={onCopy} className="inline-flex items-center gap-1 text-[10px] font-bold text-[#5f776a] hover:text-[#115e59]"><Copy className="h-3 w-3" />Copy</button></div>{multiline ? <Textarea value={value} onChange={(event) => onChange(event.target.value)} className="min-h-20 resize-none rounded-xl border-[#e0e7dc] bg-[#fcfdfb] text-xs leading-5" /> : <Input value={value} onChange={(event) => onChange(event.target.value)} className="h-9 rounded-xl border-[#e0e7dc] bg-[#fcfdfb] text-xs" />}</div>; }
