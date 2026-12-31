// Same-origin cookies and relative API paths on Vite, Pages and Express.
export function apiUrl(path: string) {
  if (!path.startsWith('/api/')) throw new Error('Invalid API path');
  return path;
}

