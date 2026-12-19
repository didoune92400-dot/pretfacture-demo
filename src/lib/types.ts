import type { ReadinessInput } from "@/lib/logic";

export type Client = {
  id: string;
  name: string;
  contactName: string;
  billingEmail: string;
  purchaseOrderRequired: boolean;
  acceptanceRequired: boolean;
};

export type Dossier = {
  id: string;
  clientId: string;
  clientName: string;
  projectName: string;
  amountCents: number;
  expectedInvoiceDate: string;
  purchaseOrderNumber: string | null;
  acceptedOn: string | null;
  invoiceStatus: "preparing" | "invoice_sent" | "paid";
  createdAt: string;
  client: Pick<Client, "purchaseOrderRequired" | "acceptanceRequired">;
};

export type DossierReadiness = ReadinessInput;

export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export type WorkspaceData = {
  organizationName: string;
  clients: Client[];
  dossiers: Dossier[];
};
