import { workspaceAttribute } from '../../dataAccess/prisma/workspaceStore';
import type { BillingBuyer, FolioItem, PaymentRecord } from '../../domain/entities/hospitality';

export interface TaxInvoice {
  folioId: string;
  folioNumber: string;
  propertyId: string;
  currency: string;
  roomNumbers: string[];
  seller: { property: string; legalName: string; address: string; taxId?: string };
  buyer: Required<BillingBuyer>;
  items: { id: string; description: string; category: FolioItem['category']; quantity: number; unit: string;
    unitPrice: number; base: number; vatRate: number | null; vat: number | null; total: number }[];
  subtotal: number | null;
  vat: number | null;
  total: number;
}
export interface Issuance {
  id: string;
  approvedAt: string;
  approvedBy: string;
  invoice: TaxInvoice;
  receipt?: { providerId: string; number: string; series: string; issuedAt: string; taxAuthorityCode?: string; pdfUrl?: string };
}
export interface PaymentQuote {
  folioId: string; reference: string; balance: number; currency: string; day: string;
  method?: PaymentRecord['method'];
}
export interface StoredQuote extends PaymentQuote {
  revision: string;
}
export const billingState = () => workspaceAttribute('billing', () => ({
  buyers: new Map<string, Pick<BillingBuyer, 'name' | 'taxId'>>(),
  customerBuyers: new Map<string, BillingBuyer>(),
  issuances: new Map<string, Issuance>(),
  quotes: new Map<string, StoredQuote>(),
  paymentSequences: new Map<string, number>(),
}));

export const issuanceFor = (folioId: string) => billingState().issuances.get(folioId);

