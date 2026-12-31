// This list is also used to generate static entry points for direct loads on Pages.
// App.tsx still checks each workspace destination against the authenticated user's RBAC.
export const workspacePaths = [
  '/app', '/dashboard', '/organization', '/reservations', '/front-desk', '/rooms',
  '/housekeeping', '/services', '/experiences', '/touchpoints', '/guests', '/pulse',
  '/billing', '/inventory', '/finance', '/workforce', '/reports', '/automation',
  '/intelligence', '/channels', '/accounts', '/audit', '/profile',
];
const screens = ['/welcome', '/login', '/register', '/setup'];
export const staffPaths = ['/maisonan', '/luxora', '/maison_an', ...screens, ...workspacePaths];

export function enterStaff(path: string) {
  const route = path.replace(/\/$/, '');
  if (!staffPaths.includes(route)) return false;
  if (route !== '/maisonan') {
    const url = new URL(location.href);
    url.pathname = '/maisonan/';
    if (workspacePaths.includes(route)) url.searchParams.set('next', route);
    if (screens.includes(route)) url.searchParams.set('screen', route);
    history.replaceState(history.state, '', url);
  }
  return true;
}

export function authPath() {
  const path = location.pathname.replace(/\/+$/, '') || '/';
  const screen = new URLSearchParams(location.search).get('screen') ?? '';
  return path === '/maisonan' && screens.includes(screen) ? screen : path;
}
