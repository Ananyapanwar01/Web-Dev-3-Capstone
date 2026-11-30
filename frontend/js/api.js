// Tiny fetch wrapper: adds the JWT, refreshes it once on 401, unwraps the API's JSON format.
(function () {
  const BASE = (window.APP_CONFIG && window.APP_CONFIG.API_BASE) || '';
  const ls = window.localStorage;

  const tokens = {
    get access() { return ls.getItem('accessToken'); },
    get refresh() { return ls.getItem('refreshToken'); },
    set(access, refresh) { ls.setItem('accessToken', access); ls.setItem('refreshToken', refresh); },
    clear() { ls.removeItem('accessToken'); ls.removeItem('refreshToken'); },
  };

  class ApiError extends Error {
    constructor(message, status, errors) { super(message); this.status = status; this.errors = errors; }
  }

  // Refresh tokens are single-use (rotation), so concurrent refreshes must share ONE request.
  let refreshing = null;
  function refreshSession() {
    if (!refreshing) {
      refreshing = fetch(`${BASE}/api/auth/refresh`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: tokens.refresh }),
      }).then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new ApiError(json.message || 'Session expired', res.status);
        tokens.set(json.data.accessToken, json.data.refreshToken);
      }).finally(() => { refreshing = null; });
    }
    return refreshing;
  }

  async function request(method, path, { body, query } = {}, retried = false) {
    let url = `${BASE}/api${path}`;
    if (query) {
      const qs = new URLSearchParams();
      Object.entries(query).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') qs.append(k, v); });
      if ([...qs].length) url += `?${qs}`;
    }
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (tokens.access) headers.Authorization = `Bearer ${tokens.access}`;

    let res;
    try {
      res = await fetch(url, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
    } catch (err) {
      throw new ApiError('Cannot reach the server. Is the backend running?', 0);
    }
    const json = await res.json().catch(() => ({}));

    const isAuthCall = path === '/auth/login' || path === '/auth/refresh';
    if (res.status === 401 && !retried && !isAuthCall && tokens.refresh) {
      try { await refreshSession(); } catch (e) {
        tokens.clear();
        window.dispatchEvent(new Event('session-expired'));
        throw new ApiError('Session expired. Please log in again.', 401);
      }
      return request(method, path, { body, query }, true);
    }
    if (!res.ok) throw new ApiError(json.message || res.statusText, res.status, json.errors);
    return json; // { success, message, data, meta? }
  }

  window.Api = {
    base: BASE, tokens, refreshSession,
    get: (path, query) => request('GET', path, { query }),
    post: (path, body) => request('POST', path, { body }),
    patch: (path, body) => request('PATCH', path, { body }),
    del: (path) => request('DELETE', path),
    errorText(e) {
      const details = (e.errors || []).map((x) => x.message || JSON.stringify(x)).join('; ');
      return details ? `${e.message}: ${details}` : e.message;
    },
  };
})();
