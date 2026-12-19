export type ReadinessInput = {
  purchaseOrderRequired: boolean;
  purchaseOrderNumber: string | null;
  acceptanceRequired: boolean;
  acceptedOn: string | null;
};

export type ReadinessResult = { ready: boolean; blockers: string[] };

export function getReadiness(input: ReadinessInput): ReadinessResult {
  const blockers: string[] = [];

  if (input.purchaseOrderRequired && !input.purchaseOrderNumber?.trim()) {
    blockers.push("Bon de commande manquant");
  }

  if (input.acceptanceRequired && !input.acceptedOn) {
    blockers.push("Validation de la prestation manquante");
  }

  return { ready: blockers.length === 0, blockers };
}

export type InvoiceStatus = "preparing" | "invoice_sent" | "paid";

export function canTransitionStatus(
  current: InvoiceStatus,
  next: InvoiceStatus,
  readiness: ReadinessResult,
): boolean {
  if (current === "preparing" && next === "invoice_sent") return readiness.ready;
  if (current === "invoice_sent" && next === "paid") return true;
  return false;
}

export function formatEUR(cents: number): string {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

export function isISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}
