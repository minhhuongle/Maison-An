// Preserve the PMS as the only authority for accounts, revoked sessions and RBAC.
export const problem = (status, error, code = 'PMS_UNAVAILABLE') =>
  Response.json({ error, code }, {status, headers: {'Cache-Control':'no-store'}});

export async function forward({ request, env }) {
  const url = new URL(request.url);
  const origin = request.headers.get('origin');
  const write = !['GET','HEAD'].includes(request.method);
  if ((origin && origin !== url.origin) || (write && !origin))
    return problem(403,'Nguồn yêu cầu không hợp lệ.', 'ORIGIN');
  if (!env.PMS && !env.PMS_ORIGIN)
    return problem(503,'Máy chủ quản trị chưa được kết nối. Bạn có thể dùng bản Demo ngoại tuyến.');
  try {
    const target = new URL(env.PMS_ORIGIN || 'https://pms.internal');
    if (target.protocol !== 'https:' || target.origin === url.origin ||
        target.username || target.password || target.pathname !== '/' || target.search || target.hash)
      return problem(503,'Cấu hình máy chủ quản trị chưa hợp lệ.');
    target.pathname = url.pathname;
    target.search = url.search;
    const headers = new Headers();
    for (const name of ['origin','content-type','accept','x-maisonan-request','sec-fetch-site','last-event-id']) {
      const value = request.headers.get(name);
      if (value) headers.set(name,value);
    }
    const cookies = (request.headers.get('cookie') || '').split(/;\s*/)
      .filter(c => /^(?:__Host-maisonan_session|maisonan_session|aurelia_guest|maisonan_guest)=/.test(c));
    if (cookies.length) headers.set('cookie',cookies.join('; '));
    const upstream = new Request(target, {method:request.method,headers,redirect:'manual',
      ...(url.pathname.startsWith('/api/auth/') ? {signal:AbortSignal.timeout(8000)} : {}),
      ...(write && request.body ? {body:request.body,duplex:'half'} : {})});
    const response = await (env.PMS ? env.PMS.fetch(upstream) : fetch(upstream));
    if (response.status >= 300 && response.status < 400 || response.headers.get('content-type')?.includes('text/html'))
      return problem(502,'Máy chủ quản trị không trả về dữ liệu API.');
    const result = new Response(response.body,response);
    result.headers.set('Cache-Control','private, no-store');
    return result;
  } catch {
    return problem(502,'Không thể kết nối máy chủ quản trị.');
  }
}
