import { workspaceAttribute } from '../../dataAccess/prisma/workspaceStore';

export const aureliaInvoiceRequests = () => workspaceAttribute('aurelia/invoice-requests', () => new Map<string, {
  name?: string; taxId?: string; address?: string; email?: string; requestedAt: string;
}>());

