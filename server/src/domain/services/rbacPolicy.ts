import {
  DataScopeLevel,
  Property,
  RoleCode,
  RoleDefinition,
  ScopeFilter,
  UserPersona,
} from '../entities/hospitality';

export const ROLE_DEFINITIONS: Record<RoleCode, RoleDefinition> = {
  GROUP_OWNER: {
    code: 'GROUP_OWNER',
    name: 'Group Owner',
    description: 'Full executive authority across all brands, properties, financials, and security governance.',
    defaultScope: 'GROUP',
    permissions: [
      'dashboard:read',
      'organization:read',
      'organization:write',
      'operations:read',
      'operations:write',
      'intelligence:review',
      'integrations:read',
      'finance:read',
      'finance:audit',
      'intelligence:read',
      'admin:rbac',
      'admin:audit',
    ],
  },
  BRAND_MANAGER: {
    code: 'BRAND_MANAGER',
    name: 'Brand Manager',
    description: 'Portfolio oversight across all properties under an assigned brand.',
    defaultScope: 'BRAND',
    permissions: [
      'integrations:read',
      'dashboard:read',
      'organization:read',
      'operations:read',
      'finance:read',
      'intelligence:read',
    ],
  },
  PROPERTY_GM: {
    code: 'PROPERTY_GM',
    name: 'Property GM',
    description: 'General Manager with complete operational and commercial control for one property.',
    defaultScope: 'PROPERTY',
    permissions: [
      'dashboard:read',
      'organization:read',
      'operations:read',
      'operations:write',
      'intelligence:review',
      'integrations:read',
      'finance:read',
      'intelligence:read',
    ],
  },
  DEPARTMENT_MANAGER: {
    code: 'DEPARTMENT_MANAGER',
    name: 'Department Manager',
    description: 'Leads Front Office, Housekeeping, Engineering, or F&B within an assigned property.',
    defaultScope: 'PROPERTY',
    permissions: [
      'dashboard:read',
      'organization:read',
      'operations:read',
      'operations:write',
      'intelligence:review',
      'intelligence:read',
    ],
  },
  STAFF: {
    code: 'STAFF',
    name: 'Frontline Staff',
    description: 'Day-to-day execution for assigned rooms, check-ins, and housekeeping tasks.',
    defaultScope: 'PROPERTY',
    permissions: ['dashboard:read', 'organization:read', 'operations:read', 'operations:write', 'intelligence:read'],
  },
  FINANCE_AUDITOR: {
    code: 'FINANCE_AUDITOR',
    name: 'Finance & Auditor',
    description: 'Read-only financial reconciliation, folio verification, and audit trail inspection across scope.',
    defaultScope: 'GROUP',
    permissions: [
      'dashboard:read',
      'organization:read',
      'finance:read',
      'finance:audit',
      'admin:audit',
      'intelligence:read',
    ],
  },
};

export interface ResolvedScope {
  user: UserPersona;
  effectiveScopeLevel: DataScopeLevel;
  requested: ScopeFilter;
  allowedPropertyIds: string[];
  allowedBrandIds: string[];
  isClamped: boolean;
}

export function resolveEffectiveScope(
  user: UserPersona,
  requested: ScopeFilter,
  allProperties: Property[]
): ResolvedScope {
  // First determine the ceiling of properties the user can ever see based on their Data Scope
  const userPermittedProperties = allProperties.filter((prop) => {
    if (user.scopeLevel === 'GROUP') {
      return prop.hotelGroupId === user.hotelGroupId;
    }
    if (user.scopeLevel === 'BRAND') {
      return prop.hotelGroupId === user.hotelGroupId && prop.brandId === user.brandId;
    }
    return prop.hotelGroupId === user.hotelGroupId && prop.brandId === user.brandId && prop.id === user.propertyId;
  });

  const permittedPropIds = new Set(userPermittedProperties.map((p) => p.id));
  const permittedBrandIds = new Set(userPermittedProperties.map((p) => p.brandId));

  let filtered = [...userPermittedProperties];
  let isClamped = false;

  if (requested.brandId) {
    if (permittedBrandIds.has(requested.brandId)) {
      filtered = filtered.filter((p) => p.brandId === requested.brandId);
    } else {
      isClamped = true;
    }
  }

  if (requested.propertyId) {
    if (permittedPropIds.has(requested.propertyId)) {
      filtered = filtered.filter((p) => p.id === requested.propertyId);
    } else {
      isClamped = true;
    }
  }

  let effectiveScopeLevel: DataScopeLevel = user.scopeLevel;
  if (filtered.length === 1 && requested.propertyId && permittedPropIds.has(requested.propertyId)) {
    effectiveScopeLevel = 'PROPERTY';
  } else if (requested.brandId && permittedBrandIds.has(requested.brandId) && user.scopeLevel === 'GROUP') {
    effectiveScopeLevel = 'BRAND';
  }

  return {
    user,
    effectiveScopeLevel,
    requested,
    allowedPropertyIds: filtered.map((p) => p.id),
    allowedBrandIds: Array.from(new Set(filtered.map((p) => p.brandId))),
    isClamped,
  };
}

export function hasPermission(user: UserPersona, permission: string): boolean {
  return user.permissions?.includes(permission) ?? false;
}
