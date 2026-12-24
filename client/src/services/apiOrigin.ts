const configured = import.meta.env.VITE_API_URL?.trim();

export const apiOrigin = (configured || (import.meta.env.DEV ? 'http://localhost:3001' : '')).replace(/\/+$/, '');
export const apiUrl = (path: string) => apiOrigin + path;

