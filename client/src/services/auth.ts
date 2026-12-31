import { apiUrl } from './apiOrigin';
import { RoleDefinition, UserPersona } from '../types/maisonan';

export type AuthenticatedUser = UserPersona & {
  permissions: string[];
  roleName: string;
  roleDescription: string;
  roleDefaultScope: RoleDefinition['defaultScope'];
  hasCompletedTour: boolean;
  loginCount: number;
  preferredLanguage?: import('../i18n/locales').Language;
};

export class AuthError extends Error {
  constructor(public status: number, message: string, public code?: string) { super(message); }
}
export const sessionExpired = 'maisonan-session-expired';
export interface SetupDetails {
  groupName: string; brandName: string; propertyName: string; city: string;
  propertyType: 'CITY_HOTEL' | 'RESORT' | 'BOUTIQUE'; roomCount: number;
}

async function request<T>(path: string, input?: object): Promise<T> {
  let response: Response;
  try {
    response = await fetch(apiUrl('/api/auth' + path), {
      credentials: 'include', cache: 'no-store', signal: AbortSignal.timeout(9000),
      ...(input ? { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-maisonan-request': '1' }, body: JSON.stringify(input) } : {}),
    });
  } catch {
    throw new AuthError(0, 'Không thể kết nối dịch vụ xác thực.', 'API_CONNECTION_ERROR');
  }
  const body = await response.json().catch(() => null);
  if (!body || typeof body !== 'object' ||
      (response.ok && ['/me','/login'].includes(path) && !body.user?.id)) {
    throw new AuthError(503, 'Dịch vụ xác thực chưa sẵn sàng.', 'API_CONNECTION_ERROR');
  }
  if (!response.ok) throw new AuthError(response.status, body.error ?? 'Không thể kết nối dịch vụ xác thực.', body.code);
  return body as T;
}
export const authApi = {
  saveLanguage: (language: import('../i18n/locales').Language) => request<{ language: typeof language }>('/language', { language }),
  me: () => request<{ user: AuthenticatedUser }>('/me'),
  login: (input: { email: string; password: string; remember: boolean }) => request<{ user: AuthenticatedUser }>('/login', input),
  status: () => request<{ requiresSetup: boolean; requiresSetupCode: boolean }>('/status', {}),
  setup: (input: { fullName: string; email: string; password: string; setupCode: string; setup: SetupDetails }) =>
    request<{ user: AuthenticatedUser }>('/register', input),
  completeTour: () => request<{ hasCompletedTour: true }>('/tour', {}).catch((error: unknown) => {
    if (error instanceof AuthError && error.status === 401) window.dispatchEvent(new Event(sessionExpired));
    throw error;
  }),
  register: (input: { fullName: string; email: string; password: string; propertyId: string; department: string; requestedRoleCode: string; enrollmentCode: string }) =>
    request<{ message: string }>('/register', input),
  logout: () => request<{ success: true }>('/logout', {}),
  catalog: () => request<{ properties: Array<{ id: string; code: string; name: string }>; departments: string[]; roles: Array<{ id: string; name: string; department: string }>; requiresCode: boolean }>('/properties'),
};

