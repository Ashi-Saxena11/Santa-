const KEY = 'ss.session';

export const session = {
  get() { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; } },
  set(v) { sessionStorage.setItem(KEY, JSON.stringify(v)); },
  clear() { sessionStorage.removeItem(KEY); },
};

export async function api(path, { method = 'GET', body } = {}) {
  const s = session.get();
  const res = await fetch(path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(s ? { Authorization: `Bearer ${s.token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== '/api/login') {
    session.clear();
    location.replace('/');
    throw new Error(data.message || 'Signed out');
  }
  if (!res.ok) throw Object.assign(new Error(data.message || 'Something went wrong.'), { status: res.status });
  return data;
}

export async function logout() {
  try { await api('/api/logout', { method: 'POST' }); } catch {}
  session.clear();
  location.replace('/');
}

// Futuristic "decode" text effect. Resolves letters left to right.
export function decodeText(el, text, { duration = 1400, reduced = false } = {}) {
  if (reduced) { el.textContent = text; return Promise.resolve(); }
  const glyphs = '#%&*+=<>/\\[]{}01ΔΣΞΨ✶';
  const start = performance.now();
  return new Promise((resolve) => {
    function step(now) {
      const p = Math.min(1, (now - start) / duration);
      const settled = Math.floor(text.length * p);
      let out = text.slice(0, settled);
      for (let i = settled; i < text.length; i++) out += text[i] === ' ' ? ' ' : glyphs[(Math.random() * glyphs.length) | 0];
      el.textContent = out;
      if (p < 1) requestAnimationFrame(step); else resolve();
    }
    requestAnimationFrame(step);
  });
}
