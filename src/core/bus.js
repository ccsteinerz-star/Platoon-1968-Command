// A tiny event bus. Systems announce what happened ("a man went down") and other systems that care subscribe,
// so the code that causes something does not have to know everything that reacts to it.
// Handlers run in the order they subscribed; a handler that throws does not stop the others (the error is kept in `errors`).
export function makeBus() {
  const handlers = new Map(), errors = [];
  return {
    errors,
    on(kind, fn) { (handlers.get(kind) || handlers.set(kind, []).get(kind)).push(fn); return () => this.off(kind, fn); },
    off(kind, fn) { const l = handlers.get(kind); if (l) { const i = l.indexOf(fn); if (i >= 0) l.splice(i, 1); } },
    emit(kind, payload) { const l = handlers.get(kind); if (!l) return 0; for (const fn of l.slice()) { try { fn(payload); } catch (e) { if (errors.length < 50) errors.push({ kind, message: e.message }); } } return l.length; },
    count(kind) { const l = handlers.get(kind); return l ? l.length : 0; },
  };
}
