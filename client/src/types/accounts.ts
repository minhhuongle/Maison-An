export type AccountStatus = 'ACTIVE' | 'PENDING' | 'SUSPENDED';
export type AccountScope = 'GROUP' | 'BRAND' | 'PROPERTY';
export type AccountAction = 'update' | 'approve' | 'reject' | 'suspend' | 'delete' | 'reactivate';

export interface Account {
  id: string;
  fullName: string;
  email: string;
  title: string;
  department: string;
  status: AccountStatus;
  requestedRoleCode: string | null;
  createdAt: string;
  assignment: { roleCode: string; scopeLevel: AccountScope; brandId: string | null; propertyId: string | null };
}
export interface AccountsData {
  accounts: Account[];
  roles: Array<{ code: string; name: string; defaultScope: AccountScope }>;
  brands: Array<{ id: string; name: string }>;
  properties: Array<{ id: string; code: string; name: string; brandId: string }>;
}
export interface AccountDraft {
  fullName: string;
  email: string;
  title: string;
  department: string;
  roleCode: string;
  scopeLevel: AccountScope;
  brandId: string;
  propertyId: string;
}

