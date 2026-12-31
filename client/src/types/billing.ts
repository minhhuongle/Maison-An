import type { PaymentRecord } from './maisonan';

export interface BillingBuyer { name?: string; taxId?: string; address?: string; email?: string }
export interface PaymentQuote {
  folioId: string; reference: string; currency: string; balance: number; day: string; method?: PaymentRecord['method'];
}
export interface TaxInvoice {
  folioId: string; folioNumber: string; propertyId: string; currency: string; roomNumbers: string[];
  seller: { property: string; legalName: string; taxId?: string; address: string };
  buyer: Required<BillingBuyer>;
  items: { id: string; description: string; category: string; quantity: number; unit: 'NIGHT' | 'SERVICE'; unitPrice: number;
    base: number; vatRate: number | null; vat: number | null; total: number }[];
  subtotal: number | null; vat: number | null; total: number;
}
export interface Issuance {
  id: string; approvedBy: string; approvedAt: string; invoice: TaxInvoice;
  receipt?: { providerId: string; number: string; series: string; issuedAt: string; taxAuthorityCode?: string };
}
export interface InvoiceReview {
  status: 'READY_FOR_REVIEW' | 'ISSUING' | 'ISSUED'; revision: string; canIssue: boolean;
  blockers: Array<'NO_ISSUER' | 'SELLER' | 'BUYER_ADDRESS' | 'VAT' | 'NO_ITEMS'>;
  invoice: TaxInvoice; issuance?: Issuance;
}
export type IssueResult = { status: 'ISSUED' | 'ISSUING'; issuance: Issuance } | { status: 'REJECTED' };

