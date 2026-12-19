import type { ActionResult, Client, Dossier } from "@/lib/types";
import type { InvoiceStatus } from "@/lib/logic";

function unavailable(): never {
  throw new Error("Démo statique : la persistance est désactivée.");
}

export async function createClientAction(_input: unknown): Promise<ActionResult<Client>> {
  unavailable();
}

export async function createDossierAction(_input: unknown): Promise<ActionResult<Dossier>> {
  unavailable();
}

export async function updateDossierPrerequisitesAction(
  _dossierId: string,
  _input: { purchaseOrderNumber: string | null; acceptedOn: string | null },
): Promise<ActionResult<{ id: string }>> {
  unavailable();
}

export async function updateDossierStatusAction(
  _dossierId: string,
  _nextStatus: InvoiceStatus,
): Promise<ActionResult<{ id: string; invoiceStatus: InvoiceStatus }>> {
  unavailable();
}