const fetchLocal = globalThis.fetch.bind(globalThis);
globalThis.fetch = (input, options) => {
  const target = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
  if (!['localhost', '127.0.0.1', '[::1]'].includes(target.hostname))
    return Promise.reject(new Error('Audit sandbox blocks outbound requests'));
  return fetchLocal(input, { ...options, redirect: 'error' });
};

