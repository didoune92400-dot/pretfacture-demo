"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleAlert,
  Clock3,
  FileCheck2,
  FilePlus2,
  Filter,
  LayoutDashboard,
  LogOut,
  Plus,
  Search,
  Settings2,
  Users2,
  X,
} from "lucide-react";
import { logoutAction } from "@/app/actions/auth";
import {
  createClientAction,
  createDossierAction,
  updateDossierPrerequisitesAction,
  updateDossierStatusAction,
} from "@/app/actions/dossiers";
import { canTransitionStatus, formatEUR, getReadiness, type InvoiceStatus } from "@/lib/logic";
import type { ActionResult, Client, Dossier, WorkspaceData } from "@/lib/types";

type Panel = "overview" | "dossiers" | "clients" | "settings";
type FilterKey = "all" | "blocked" | "ready" | "invoice_sent" | "paid";

export function Dashboard({
  initialData,
  demo,
  email,
  userName = "Sophie",
  publicDemo = false,
}: {
  initialData: WorkspaceData;
  demo: boolean;
  email?: string;
  userName?: string;
  publicDemo?: boolean;
}) {
  const [data, setData] = useState(initialData);
  const [panel, setPanel] = useState<Panel>("overview");
  const [filter, setFilter] = useState<FilterKey>("all");
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState<"dossier" | "client" | null>(null);
  const [editingDossier, setEditingDossier] = useState<Dossier | null>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const dossierView = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("fr-FR");
    return data.dossiers.filter((dossier) => {
      const readiness = getReadiness({
        purchaseOrderRequired: dossier.client.purchaseOrderRequired,
        purchaseOrderNumber: dossier.purchaseOrderNumber,
        acceptanceRequired: dossier.client.acceptanceRequired,
        acceptedOn: dossier.acceptedOn,
      });
      const matchesFilter =
        filter === "all" ||
        (filter === "blocked" && dossier.invoiceStatus === "preparing" && !readiness.ready) ||
        (filter === "ready" && dossier.invoiceStatus === "preparing" && readiness.ready) ||
        dossier.invoiceStatus === filter;
      const matchesSearch =
        !term ||
        dossier.projectName.toLocaleLowerCase("fr-FR").includes(term) ||
        dossier.clientName.toLocaleLowerCase("fr-FR").includes(term);
      return matchesFilter && matchesSearch;
    });
  }, [data.dossiers, filter, search]);

  const openAmount = data.dossiers
    .filter((dossier) => dossier.invoiceStatus !== "paid")
    .reduce((sum, dossier) => sum + dossier.amountCents, 0);
  const blockedCount = data.dossiers.filter((dossier) => {
    if (dossier.invoiceStatus !== "preparing") return false;
    return !getReadiness({
      purchaseOrderRequired: dossier.client.purchaseOrderRequired,
      purchaseOrderNumber: dossier.purchaseOrderNumber,
      acceptanceRequired: dossier.client.acceptanceRequired,
      acceptedOn: dossier.acceptedOn,
    }).ready;
  }).length;
  const readyCount = data.dossiers.filter((dossier) => {
    if (dossier.invoiceStatus !== "preparing") return false;
    return getReadiness({
      purchaseOrderRequired: dossier.client.purchaseOrderRequired,
      purchaseOrderNumber: dossier.purchaseOrderNumber,
      acceptanceRequired: dossier.client.acceptanceRequired,
      acceptedOn: dossier.acceptedOn,
    }).ready;
  }).length;

  const todayLabel = new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date());
  const todayLabelCapitalized = todayLabel.charAt(0).toUpperCase() + todayLabel.slice(1);
  const demoBadge = publicDemo ? "DÉMO PUBLIQUE" : "DÉMO LOCALE";

  async function transition(dossier: Dossier, next: InvoiceStatus) {
    setError("");
    const readiness = getReadiness({
      purchaseOrderRequired: dossier.client.purchaseOrderRequired,
      purchaseOrderNumber: dossier.purchaseOrderNumber,
      acceptanceRequired: dossier.client.acceptanceRequired,
      acceptedOn: dossier.acceptedOn,
    });
    if (!canTransitionStatus(dossier.invoiceStatus, next, readiness)) {
      setError(readiness.blockers.length ? readiness.blockers.join(" · ") : "Transition non autorisée.");
      return;
    }

    setBusy(true);
    if (demo) {
      setData((current) => ({
        ...current,
        dossiers: current.dossiers.map((item) =>
          item.id === dossier.id ? { ...item, invoiceStatus: next } : item,
        ),
      }));
      setNotice("La démo a été mise à jour localement. Rien n’est enregistré.");
      setBusy(false);
      return;
    }

    const result = await updateDossierStatusAction(dossier.id, next);
    if (!result.ok) setError(result.error);
    else {
      setData((current) => ({
        ...current,
        dossiers: current.dossiers.map((item) =>
          item.id === dossier.id ? { ...item, invoiceStatus: next } : item,
        ),
      }));
      setNotice("Statut du dossier mis à jour.");
    }
    setBusy(false);
  }

  async function saveClient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const input = {
      name: String(form.get("name") ?? ""),
      contactName: String(form.get("contactName") ?? ""),
      billingEmail: String(form.get("billingEmail") ?? ""),
      purchaseOrderRequired: form.get("purchaseOrderRequired") === "on",
      acceptanceRequired: form.get("acceptanceRequired") === "on",
    };

    let created: Client;
    if (demo) {
      created = { ...input, id: crypto.randomUUID() };
    } else {
      const result: ActionResult<Client> = await createClientAction(input);
      if (!result.ok) {
        setError(result.error);
        setBusy(false);
        return;
      }
      created = result.data;
    }

    setData((current) => ({ ...current, clients: [...current.clients, created] }));
    setNotice(demo ? "Client ajouté à cette démo locale." : "Client ajouté à votre espace.");
    setModal(null);
    setBusy(false);
  }

  async function saveDossier(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    if (editingDossier) {
      const prerequisites = {
        purchaseOrderNumber: String(form.get("purchaseOrderNumber") ?? "").trim() || null,
        acceptedOn: String(form.get("acceptedOn") ?? "") || null,
      };
      setBusy(true);
      if (demo) {
        setData((current) => ({
          ...current,
          dossiers: current.dossiers.map((item) =>
            item.id === editingDossier.id ? { ...item, ...prerequisites } : item,
          ),
        }));
      } else {
        const result = await updateDossierPrerequisitesAction(editingDossier.id, prerequisites);
        if (!result.ok) {
          setError(result.error);
          setBusy(false);
          return;
        }
        setData((current) => ({
          ...current,
          dossiers: current.dossiers.map((item) =>
            item.id === editingDossier.id ? { ...item, ...prerequisites } : item,
          ),
        }));
      }
      setNotice(demo ? "Prérequis mis à jour dans cette démo locale." : "Prérequis du dossier mis à jour.");
      setModal(null);
      setEditingDossier(null);
      setBusy(false);
      return;
    }

    const client = data.clients.find((item) => item.id === String(form.get("clientId")));
    const amount = Number(String(form.get("amount") ?? "").replace(",", "."));
    if (!client) {
      setError("Choisissez un client.");
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Saisissez un montant positif.");
      return;
    }

    const input = {
      clientId: client.id,
      projectName: String(form.get("projectName") ?? ""),
      amountCents: Math.round(amount * 100),
      expectedInvoiceDate: String(form.get("expectedInvoiceDate") ?? ""),
      purchaseOrderNumber: String(form.get("purchaseOrderNumber") ?? "").trim() || null,
      acceptedOn: String(form.get("acceptedOn") ?? "") || null,
    };

    setBusy(true);
    let created: Dossier;
    if (demo) {
      created = {
        id: crypto.randomUUID(),
        clientId: client.id,
        clientName: client.name,
        projectName: input.projectName,
        amountCents: input.amountCents,
        expectedInvoiceDate: input.expectedInvoiceDate,
        purchaseOrderNumber: input.purchaseOrderNumber,
        acceptedOn: input.acceptedOn,
        invoiceStatus: "preparing",
        createdAt: new Date().toISOString().slice(0, 10),
        client: {
          purchaseOrderRequired: client.purchaseOrderRequired,
          acceptanceRequired: client.acceptanceRequired,
        },
      };
    } else {
      const result: ActionResult<Dossier> = await createDossierAction(input);
      if (!result.ok) {
        setError(result.error);
        setBusy(false);
        return;
      }
      created = result.data;
    }

    setData((current) => ({ ...current, dossiers: [created, ...current.dossiers] }));
    setNotice(demo ? "Dossier ajouté à cette démo locale." : "Dossier ajouté à votre espace.");
    setModal(null);
    setBusy(false);
  }

  const navItems = [
    { id: "overview" as const, label: "Vue d’ensemble", icon: LayoutDashboard },
    { id: "dossiers" as const, label: "Dossiers", icon: FileCheck2, badge: String(data.dossiers.length) },
    { id: "clients" as const, label: "Clients", icon: Users2 },
  ];

  return (
    <main className="min-h-screen bg-[#f6f7f4] text-slate-900">
      <div className="flex min-h-screen">
        <aside className="hidden w-[248px] shrink-0 flex-col border-r border-slate-200/80 bg-white px-4 py-5 lg:flex">
          <div className="flex items-center gap-3 px-3 pb-8 pt-1">
            <BrandMark />
            <div><div className="text-[15px] font-bold tracking-tight text-[#173d36]">PrêtFacture</div><div className="mt-0.5 text-[10px] font-semibold uppercase tracking-[.14em] text-slate-400">Studio edition</div></div>
          </div>
          <div className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[.16em] text-slate-400">Espace de travail</div>
          <div className="mb-7 flex items-center gap-3 rounded-xl border border-slate-100 bg-[#fafbf9] px-3 py-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#dcebe5] text-xs font-bold text-[#315f54]">{data.organizationName.slice(0, 2).toUpperCase()}</div>
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-slate-800">{data.organizationName}</p><p className="mt-0.5 text-xs text-slate-400">Espace principal</p></div>
            <ChevronDown size={15} className="text-slate-400" />
          </div>
          <nav aria-label="Navigation principale" className="space-y-1">
            {navItems.map(({ id, label, icon: Icon, badge }) => (
              <button key={id} onClick={() => setPanel(id)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium transition ${panel === id ? "bg-[#eaf2ee] text-[#174b40]" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"}`}>
                <Icon size={17} strokeWidth={1.9} />{label}{badge && <span className="ml-auto rounded-md bg-white px-2 py-0.5 text-[11px] text-slate-500">{badge}</span>}
              </button>
            ))}
            <button onClick={() => setPanel("settings")} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium transition ${panel === "settings" ? "bg-[#eaf2ee] text-[#174b40]" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"}`}><Settings2 size={17} />Paramètres</button>
          </nav>
          <div className="mt-auto rounded-2xl bg-[#f3f7f3] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#315f54]"><CheckCircle2 size={15} />Votre routine du jour</div>
            <p className="mt-2 text-xs leading-5 text-slate-500">Vérifiez les éléments manquants avant votre prochaine facture.</p>
            <button onClick={() => { setPanel("dossiers"); setFilter("blocked"); }} className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#315f54] hover:underline">Voir {blockedCount} blocage{blockedCount === 1 ? "" : "s"}<ArrowRight size={13} /></button>
          </div>
        </aside>

        <section className="min-w-0 flex-1">
          <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between border-b border-slate-200/80 bg-[#f6f7f4]/90 px-4 backdrop-blur-md sm:px-7 lg:px-10">
            <div className="flex items-center gap-3 lg:hidden"><BrandMark /><span className="text-sm font-bold text-[#173d36]">PrêtFacture</span></div>
            <div className="hidden text-xs text-slate-500 sm:block"><span className="font-medium text-slate-700">{data.organizationName}</span><span className="mx-2 text-slate-300">/</span>{panel === "overview" ? "Vue d’ensemble" : panel === "dossiers" ? "Dossiers" : panel === "clients" ? "Clients" : "Paramètres"}</div>
            <div className="ml-auto flex items-center gap-2 sm:gap-4">
              {demo ? <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-semibold text-amber-800 sm:text-[11px]">{demoBadge}</span> : <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-800 sm:text-[11px]">ESPACE SÉCURISÉ</span>}
              <div className="hidden h-8 w-px bg-slate-200 sm:block" />
              <div className="flex items-center gap-2"><div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#d9e9e2] text-[11px] font-bold text-[#2a5b4d]">{email ? email.slice(0, 1).toUpperCase() : "SC"}</div><span className="hidden max-w-[160px] truncate text-xs font-medium text-slate-600 md:block">{email ?? "Sophie C."}</span></div>
              {!demo && <form action={logoutAction}><button aria-label="Se déconnecter" title="Se déconnecter" className="rounded-lg p-2 text-slate-400 hover:bg-white hover:text-slate-700"><LogOut size={16} /></button></form>}
            </div>
          </header>

          <div className="border-b border-slate-200/80 bg-white px-4 py-2.5 lg:hidden">
            <nav aria-label="Navigation mobile" className="flex gap-2 overflow-x-auto">
              {navItems.map(({ id, label, icon: Icon }) => <button key={id} onClick={() => setPanel(id)} className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium ${panel === id ? "bg-[#eaf2ee] text-[#174b40]" : "text-slate-500"}`}><Icon size={15} />{label}</button>)}
              <button onClick={() => setPanel("settings")} className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium ${panel === "settings" ? "bg-[#eaf2ee] text-[#174b40]" : "text-slate-500"}`}><Settings2 size={15} />Paramètres</button>
            </nav>
          </div>

          <div className="mx-auto max-w-[1440px] px-4 py-7 sm:px-7 lg:px-10 lg:py-9">
            {demo && <div role="status" className="mb-6 flex items-start gap-2.5 rounded-xl border border-amber-200/80 bg-amber-50/80 px-4 py-3 text-xs leading-5 text-amber-900"><CircleAlert size={16} className="mt-0.5 shrink-0" /><span><strong>{publicDemo ? "Mode démonstration publique." : "Mode démonstration."}</strong> Les noms, montants et dossiers affichés sont fictifs. Les modifications restent uniquement dans cette session navigateur et ne sont pas enregistrées.</span></div>}
            {notice && <div role="status" className="mb-5 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><span className="flex items-center gap-2"><Check size={16} />{notice}</span><button aria-label="Fermer la notification" onClick={() => setNotice("")}><X size={15} /></button></div>}
            {error && <div role="alert" className="mb-5 flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"><span>{error}</span><button aria-label="Fermer l’erreur" onClick={() => setError("")}><X size={15} /></button></div>}

            {panel === "overview" && <>
              <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div><p className="text-xs font-medium text-slate-400">{todayLabelCapitalized}</p><h1 className="mt-1 text-[26px] font-semibold tracking-tight text-slate-950 sm:text-[30px]">Bonjour, {userName} <span aria-hidden="true">✳</span></h1><p className="mt-1.5 text-sm text-slate-500">Voici ce qui mérite votre attention aujourd’hui.</p></div>
                <button onClick={() => { setError(""); setEditingDossier(null); setModal("dossier"); }} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#153b35] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1d5149]"><Plus size={17} />Nouveau dossier</button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <MetricCard label="À facturer ou en attente" value={formatEUR(openAmount)} icon={ArrowDownRight} note="Montant non encore encaissé" tone="green" />
                <MetricCard label="Prêts à facturer" value={String(readyCount).padStart(2, "0")} icon={FileCheck2} note="Tous les prérequis sont réunis" tone="blue" />
                <MetricCard label="À débloquer" value={String(blockedCount).padStart(2, "0")} icon={CircleAlert} note="Un élément manque avant facturation" tone="amber" />
                <MetricCard label="Clients suivis" value={String(data.clients.length).padStart(2, "0")} icon={Users2} note="Dans votre espace de travail" tone="violet" />
              </div>

              <div className="mt-7 grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(280px,.8fr)]">
                <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_8px_28px_-24px_rgba(15,23,42,.24)]">
                  <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                    <div><h2 className="text-sm font-semibold text-slate-900">Dossiers récents</h2><p className="mt-1 text-xs text-slate-400">La prochaine étape, visible en un coup d’œil</p></div>
                    <button onClick={() => setPanel("dossiers")} className="inline-flex items-center gap-1 self-start text-xs font-semibold text-[#35665b] hover:underline sm:self-auto">Tous les dossiers<ArrowRight size={14} /></button>
                  </div>
                  <DossierTable dossiers={dossierView.slice(0, 5)} busy={busy} onTransition={transition} onEdit={(dossier) => { setEditingDossier(dossier); setError(""); setModal("dossier"); }} />
                </section>

                <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_28px_-24px_rgba(15,23,42,.24)] sm:p-6">
                  <div className="flex items-start justify-between"><div><h2 className="text-sm font-semibold text-slate-900">À traiter en priorité</h2><p className="mt-1 text-xs text-slate-400">Évitez les retours et les délais inutiles.</p></div><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#fff3e7] text-[#bd7538]"><Clock3 size={16} /></span></div>
                  <div className="mt-5 space-y-3">
                    {data.dossiers.filter((d) => d.invoiceStatus === "preparing" && !getReadiness({ purchaseOrderRequired: d.client.purchaseOrderRequired, purchaseOrderNumber: d.purchaseOrderNumber, acceptanceRequired: d.client.acceptanceRequired, acceptedOn: d.acceptedOn }).ready).slice(0, 3).map((dossier) => {
                      const readiness = getReadiness({ purchaseOrderRequired: dossier.client.purchaseOrderRequired, purchaseOrderNumber: dossier.purchaseOrderNumber, acceptanceRequired: dossier.client.acceptanceRequired, acceptedOn: dossier.acceptedOn });
                      return <div key={dossier.id} className="rounded-xl border border-slate-100 bg-[#fcfcfb] p-3.5"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="truncate text-xs font-semibold text-slate-800">{dossier.clientName}</p><p className="mt-1 truncate text-[11px] text-slate-400">{dossier.projectName}</p></div><span className="shrink-0 rounded-full bg-[#fff1e4] px-2 py-1 text-[10px] font-semibold text-[#a65c22]">À compléter</span></div><div className="mt-3 flex flex-wrap gap-1.5">{readiness.blockers.map((blocker) => <span key={blocker} className="rounded-md bg-white px-2 py-1 text-[10px] text-slate-500 ring-1 ring-slate-200">{blocker}</span>)}</div></div>;
                    })}
                    {blockedCount === 0 && <div className="rounded-xl bg-[#f4f8f5] p-4 text-sm text-[#315f54]">Aucun blocage prioritaire. Vos dossiers sont à jour.</div>}
                  </div>
                  <button onClick={() => { setPanel("dossiers"); setFilter("blocked"); }} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50">Voir les éléments manquants<ArrowRight size={14} /></button>
                </section>
              </div>

              <div className="mt-5 flex items-center gap-3 rounded-2xl border border-[#dfeae4] bg-[#f1f7f3] px-4 py-4 sm:px-5"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#477b68]"><FilePlus2 size={17} /></div><div className="min-w-0 flex-1"><p className="text-xs font-semibold text-[#31584d]">Un dossier complet, c’est une facture qui part au bon endroit.</p><p className="mt-1 text-xs leading-5 text-[#658074]">Ajoutez les règles de facturation de chaque client pour repérer les oublis avant l’envoi.</p></div><button onClick={() => setPanel("clients")} className="hidden shrink-0 items-center gap-1 text-xs font-semibold text-[#35665b] hover:underline sm:inline-flex">Configurer mes clients<ArrowRight size={14} /></button></div>
            </>}

            {panel === "dossiers" && <>
              <PageHeading eyebrow="Suivi opérationnel" title="Dossiers de facturation" description="Préparez vos factures et repérez les pièces ou validations manquantes." action={<button onClick={() => { setError(""); setEditingDossier(null); setModal("dossier"); }} className="inline-flex items-center gap-2 rounded-xl bg-[#153b35] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1d5149]"><Plus size={17} />Nouveau dossier</button>} />
              <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
                <div className="relative w-full sm:max-w-sm"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input aria-label="Rechercher un dossier ou client" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher un client ou une mission…" className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-xs outline-none focus:border-[#7ea99d]" /></div>
                <div className="flex items-center gap-2 overflow-x-auto"><Filter size={15} className="shrink-0 text-slate-400" />{(["all", "blocked", "ready", "invoice_sent", "paid"] as FilterKey[]).map((key) => <button key={key} onClick={() => setFilter(key)} className={`shrink-0 rounded-lg px-3 py-2 text-[11px] font-medium ${filter === key ? "bg-[#eaf2ee] text-[#174b40]" : "text-slate-500 hover:bg-slate-50"}`}>{key === "all" ? "Tout" : key === "blocked" ? "À débloquer" : key === "ready" ? "Prêts" : key === "invoice_sent" ? "Envoyés" : "Payés"}</button>)}</div>
              </div>
              <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white"><DossierTable dossiers={dossierView} busy={busy} onTransition={transition} onEdit={(dossier) => { setEditingDossier(dossier); setError(""); setModal("dossier"); }} /></section>
            </>}

            {panel === "clients" && <>
              <PageHeading eyebrow="Carnet professionnel" title="Vos clients" description="Conservez les règles de réception et de validation propres à chacun." action={<button onClick={() => { setError(""); setModal("client"); }} className="inline-flex items-center gap-2 rounded-xl bg-[#153b35] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1d5149]"><Plus size={17} />Ajouter un client</button>} />
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {data.clients.map((client) => {
                  const related = data.dossiers.filter((dossier) => dossier.clientId === client.id).length;
                  return <article key={client.id} className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_28px_-24px_rgba(15,23,42,.24)]"><div className="flex items-start justify-between"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#eaf2ee] text-sm font-bold text-[#315f54]">{client.name.slice(0, 2).toUpperCase()}</div><span className="rounded-full bg-slate-50 px-2.5 py-1 text-[10px] font-medium text-slate-500">{related} dossier{related === 1 ? "" : "s"}</span></div><h2 className="mt-4 text-base font-semibold text-slate-900">{client.name}</h2><p className="mt-1 text-xs text-slate-500">{client.contactName || "Contact non renseigné"}</p><a className="mt-3 block truncate text-xs font-medium text-[#477b68] hover:underline" href={`mailto:${client.billingEmail}`}>{client.billingEmail}</a><div className="mt-4 flex flex-wrap gap-1.5 border-t border-slate-100 pt-4">{client.purchaseOrderRequired && <span className="rounded-md bg-[#fff6ed] px-2 py-1 text-[10px] text-[#a65c22]">Bon de commande requis</span>}{client.acceptanceRequired && <span className="rounded-md bg-[#f2f5ff] px-2 py-1 text-[10px] text-[#596aab]">Validation requise</span>}{!client.purchaseOrderRequired && !client.acceptanceRequired && <span className="rounded-md bg-[#f2f7f3] px-2 py-1 text-[10px] text-[#527762]">Aucun prérequis défini</span>}</div></article>;
                })}
                {data.clients.length === 0 && <EmptyState title="Aucun client pour le moment" text="Ajoutez votre premier client et ses règles de facturation." action={<button onClick={() => setModal("client")} className="rounded-xl bg-[#153b35] px-4 py-2.5 text-sm font-semibold text-white">Ajouter un client</button>} />}
              </div>
            </>}

            {panel === "settings" && <>
              <PageHeading eyebrow="Configuration" title="Paramètres de l’espace" description="Les réglages essentiels de votre espace de travail." />
              <div className="max-w-2xl rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-7"><div className="flex items-center gap-3 border-b border-slate-100 pb-5"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#eaf2ee] text-[#315f54]"><Settings2 size={19} /></div><div><h2 className="text-sm font-semibold">Espace de travail</h2><p className="mt-1 text-xs text-slate-500">Une organisation isolée des autres clients de l’application.</p></div></div><dl className="grid gap-4 py-5 sm:grid-cols-2"><div><dt className="text-xs text-slate-400">Nom</dt><dd className="mt-1 text-sm font-medium">{data.organizationName}</dd></div><div><dt className="text-xs text-slate-400">Mode</dt><dd className="mt-1 text-sm font-medium">{demo ? (publicDemo ? "Démonstration publique" : "Démonstration locale") : "Espace authentifié"}</dd></div><div><dt className="text-xs text-slate-400">Compte</dt><dd className="mt-1 truncate text-sm font-medium">{email ?? "Données d’exemple uniquement"}</dd></div><div><dt className="text-xs text-slate-400">Isolation des données</dt><dd className="mt-1 text-sm font-medium">{demo ? "Sans persistance" : "Supabase RLS"}</dd></div></dl><div className="rounded-xl bg-[#f7f8f6] p-4 text-xs leading-5 text-slate-500">Les invitations d’équipe, les intégrations comptables et la facturation électronique ne font pas partie du MVP initial. Elles seront envisagées après validation auprès de clients pilotes.</div></div>
            </>}
          </div>
        </section>
      </div>

      {modal && <Modal title={modal === "dossier" ? (editingDossier ? "Compléter les prérequis" : "Nouveau dossier") : "Ajouter un client"} subtitle={modal === "dossier" ? (editingDossier ? "Renseignez les éléments qui bloquent l’envoi de la facture." : "Préparez les informations de facturation dès la mission.") : "Les prérequis serviront à repérer les dossiers incomplets."} onClose={() => { setModal(null); setEditingDossier(null); }}>
        {error && <p role="alert" className="mb-4 rounded-xl bg-rose-50 px-3.5 py-3 text-xs text-rose-700">{error}</p>}
        {modal === "client" ? <form onSubmit={saveClient} className="space-y-4">
          <FormField name="name" label="Entreprise cliente" placeholder="Ex. Atelier Orbe" required />
          <FormField name="contactName" label="Contact principal" placeholder="Nom du contact" />
          <FormField name="billingEmail" label="E-mail de facturation" type="email" placeholder="compta@client.fr" required />
          <div className="space-y-2 rounded-xl bg-[#f7f8f6] p-3.5"><ToggleField name="purchaseOrderRequired" label="Bon de commande demandé" /><ToggleField name="acceptanceRequired" label="Validation de la prestation requise" /></div>
          <ModalButtons onClose={() => setModal(null)} busy={busy} label="Enregistrer le client" />
        </form> : editingDossier ? <form onSubmit={saveDossier} className="space-y-4">
          <div className="rounded-xl bg-[#f7f8f6] px-3.5 py-3"><p className="text-xs font-semibold text-slate-800">{editingDossier.clientName}</p><p className="mt-1 text-xs text-slate-500">{editingDossier.projectName}</p></div>
          <label className="block space-y-1.5 text-xs font-semibold text-slate-700">Numéro de bon de commande<input name="purchaseOrderNumber" defaultValue={editingDossier.purchaseOrderNumber ?? ""} placeholder="À renseigner si requis" className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal outline-none focus:border-[#7ea99d]" /></label>
          <label className="block space-y-1.5 text-xs font-semibold text-slate-700">Date de validation de la prestation<input name="acceptedOn" type="date" defaultValue={editingDossier.acceptedOn ?? ""} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal outline-none focus:border-[#7ea99d]" /></label>
          <p className="text-[11px] leading-5 text-slate-400">Ces informations servent à lever les blocages avant la facturation.</p>
          <ModalButtons onClose={() => { setModal(null); setEditingDossier(null); }} busy={busy} label="Enregistrer les prérequis" />
        </form> : <form onSubmit={saveDossier} className="space-y-4">
          {data.clients.length === 0 ? <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Ajoutez d’abord un client pour créer un dossier.</div> : <label className="block space-y-1.5 text-xs font-semibold text-slate-700">Client<select name="clientId" required className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal outline-none focus:border-[#7ea99d]">{data.clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}</select></label>}
          <FormField name="projectName" label="Mission ou projet" placeholder="Ex. Refonte du site vitrine" required />
          <div className="grid gap-3 sm:grid-cols-2"><FormField name="amount" label="Montant prévu (EUR)" type="number" placeholder="2500" required min="1" step="0.01" /><FormField name="expectedInvoiceDate" label="Date prévue de facture" type="date" required /></div>
          <FormField name="purchaseOrderNumber" label="Numéro de bon de commande" placeholder="À renseigner si requis" />
          <FormField name="acceptedOn" label="Date de validation de la prestation" type="date" />
          <p className="text-[11px] leading-5 text-slate-400">Ces dates et montants sont des suivis opérationnels, pas une facture ni un avis juridique.</p>
          <ModalButtons onClose={() => setModal(null)} busy={busy || data.clients.length === 0} label="Créer le dossier" />
        </form>}
      </Modal>}
    </main>
  );
}

function BrandMark() {
  return <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#153b35] text-white"><FileCheck2 size={18} strokeWidth={2.2} /></span>;
}

function MetricCard({ label, value, icon: Icon, note, tone }: { label: string; value: string; icon: typeof ArrowDownRight; note: string; tone: "green" | "blue" | "amber" | "violet" }) {
  const colors = { green: "bg-[#e9f3ed] text-[#477b68]", blue: "bg-[#edf2fb] text-[#6178a6]", amber: "bg-[#fff3e7] text-[#bd7538]", violet: "bg-[#f2effa] text-[#8772b3]" };
  return <article className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_8px_28px_-24px_rgba(15,23,42,.24)] sm:p-5"><div className="flex items-start justify-between gap-3"><p className="text-xs font-medium leading-5 text-slate-500">{label}</p><span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${colors[tone]}`}><Icon size={16} /></span></div><p className="mt-3 text-[25px] font-semibold tracking-tight text-slate-950">{value}</p><p className="mt-1 text-[10px] leading-4 text-slate-400">{note}</p></article>;
}

function PageHeading({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: React.ReactNode }) {
  return <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-xs font-medium text-[#668479]">{eyebrow}</p><h1 className="mt-1 text-[26px] font-semibold tracking-tight text-slate-950">{title}</h1><p className="mt-1.5 text-sm text-slate-500">{description}</p></div>{action}</div>;
}

function DossierTable({ dossiers, busy, onTransition, onEdit }: { dossiers: Dossier[]; busy: boolean; onTransition: (dossier: Dossier, next: InvoiceStatus) => void; onEdit: (dossier: Dossier) => void }) {
  return <div className="overflow-x-auto">
    <table className="w-full min-w-[720px] text-left">
      <thead><tr className="border-b border-slate-100 bg-[#fcfcfb] text-[10px] font-semibold uppercase tracking-[.08em] text-slate-400"><th className="px-5 py-3 sm:px-6">Client / mission</th><th className="px-4 py-3">Prérequis</th><th className="px-4 py-3">Montant</th><th className="px-4 py-3">Échéance prévue</th><th className="px-4 py-3">État</th><th className="px-5 py-3 text-right sm:px-6">Action</th></tr></thead>
      <tbody className="divide-y divide-slate-100">{dossiers.map((dossier) => {
        const readiness = getReadiness({ purchaseOrderRequired: dossier.client.purchaseOrderRequired, purchaseOrderNumber: dossier.purchaseOrderNumber, acceptanceRequired: dossier.client.acceptanceRequired, acceptedOn: dossier.acceptedOn });
        const state = dossier.invoiceStatus === "paid" ? "Payé" : dossier.invoiceStatus === "invoice_sent" ? "Facture envoyée" : readiness.ready ? "Prêt à facturer" : "À compléter";
        const stateStyle = dossier.invoiceStatus === "paid" ? "bg-[#edf7ef] text-[#467a52]" : dossier.invoiceStatus === "invoice_sent" ? "bg-[#eff3fb] text-[#56709d]" : readiness.ready ? "bg-[#e9f4ef] text-[#39765d]" : "bg-[#fff2e6] text-[#a9642f]";
        return <tr key={dossier.id} className="transition hover:bg-[#fcfdfb]"><td className="px-5 py-3.5 sm:px-6"><p className="text-xs font-semibold text-slate-800">{dossier.clientName}</p><p className="mt-1 max-w-[250px] truncate text-[11px] text-slate-400">{dossier.projectName}</p></td><td className="px-4 py-3.5">{readiness.ready ? <span className="inline-flex items-center gap-1 text-[11px] text-[#4d7e64]"><CheckCircle2 size={14} />Complet</span> : <span className="inline-flex items-center gap-1 text-[11px] text-[#aa682f]"><CircleAlert size={14} />{readiness.blockers.length} élément{readiness.blockers.length > 1 ? "s" : ""}</span>}</td><td className="px-4 py-3.5 text-xs font-semibold tabular-nums text-slate-700">{formatEUR(dossier.amountCents)}</td><td className="px-4 py-3.5 text-xs text-slate-500">{new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short" }).format(new Date(`${dossier.expectedInvoiceDate}T12:00:00`))}</td><td className="px-4 py-3.5"><span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold ${stateStyle}`}>{state}</span></td><td className="px-5 py-3.5 text-right sm:px-6">{dossier.invoiceStatus === "preparing" && readiness.ready ? <button disabled={busy} onClick={() => onTransition(dossier, "invoice_sent")} className="whitespace-nowrap rounded-lg border border-slate-200 px-2.5 py-1.5 text-[10px] font-semibold text-slate-600 hover:border-[#a4c4b7] hover:text-[#315f54] disabled:opacity-50">Marquer envoyée<ArrowUpRight size={12} className="ml-1 inline" /></button> : dossier.invoiceStatus === "invoice_sent" ? <button disabled={busy} onClick={() => onTransition(dossier, "paid")} className="whitespace-nowrap rounded-lg border border-slate-200 px-2.5 py-1.5 text-[10px] font-semibold text-slate-600 hover:border-[#a4c4b7] hover:text-[#315f54] disabled:opacity-50">Marquer payée<Check size={12} className="ml-1 inline" /></button> : dossier.invoiceStatus === "preparing" ? <button disabled={busy} onClick={() => onEdit(dossier)} className="whitespace-nowrap rounded-lg border border-slate-200 px-2.5 py-1.5 text-[10px] font-semibold text-slate-600 hover:border-[#a4c4b7] hover:text-[#315f54] disabled:opacity-50">Compléter les prérequis<ArrowRight size={12} className="ml-1 inline" /></button> : <span className="text-[10px] text-slate-400">—</span>}</td></tr>;
      })}</tbody>
    </table>
    {dossiers.length === 0 && <div className="p-10 text-center"><div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-slate-50 text-slate-400"><Search size={18} /></div><p className="mt-3 text-sm font-medium text-slate-700">Aucun dossier correspondant</p><p className="mt-1 text-xs text-slate-400">Essayez un autre filtre ou créez un nouveau dossier.</p></div>}
  </div>;
}

function Modal({ title, subtitle, onClose, children }: { title: string; subtitle: string; onClose: () => void; children: React.ReactNode }) {
  return <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/35 p-0 backdrop-blur-[2px] sm:items-center sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section role="dialog" aria-modal="true" aria-labelledby="modal-title" className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-7"><div className="mb-5 flex items-start justify-between gap-4"><div><h2 id="modal-title" className="text-lg font-semibold tracking-tight text-slate-900">{title}</h2><p className="mt-1 text-xs leading-5 text-slate-500">{subtitle}</p></div><button onClick={onClose} aria-label="Fermer" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X size={17} /></button></div>{children}</section></div>;
}

function FormField({ name, label, placeholder, type = "text", required = false, min, step }: { name: string; label: string; placeholder?: string; type?: string; required?: boolean; min?: string; step?: string }) {
  return <label className="block space-y-1.5 text-xs font-semibold text-slate-700">{label}<input name={name} type={type} placeholder={placeholder} required={required} min={min} step={step} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal outline-none transition placeholder:text-slate-400 focus:border-[#7ea99d] focus:ring-4 focus:ring-[#7ea99d]/10" /></label>;
}

function ToggleField({ name, label }: { name: string; label: string }) {
  return <label className="flex items-center gap-2.5 text-xs font-medium text-slate-600"><input name={name} type="checkbox" className="h-4 w-4 rounded border-slate-300 accent-[#315f54]" />{label}</label>;
}

function ModalButtons({ onClose, busy, label }: { onClose: () => void; busy: boolean; label: string }) {
  return <div className="flex justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" onClick={onClose} className="rounded-xl px-4 py-2.5 text-xs font-semibold text-slate-500 hover:bg-slate-50">Annuler</button><button disabled={busy} className="rounded-xl bg-[#153b35] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1d5149] disabled:cursor-wait disabled:opacity-60">{busy ? "Enregistrement…" : label}</button></div>;
}

function EmptyState({ title, text, action }: { title: string; text: string; action: React.ReactNode }) {
  return <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center"><p className="text-sm font-semibold text-slate-800">{title}</p><p className="mt-1 text-xs text-slate-500">{text}</p><div className="mt-4">{action}</div></div>;
}
