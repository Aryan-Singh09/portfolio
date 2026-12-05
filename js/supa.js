/* Shared Supabase client for the site and the dashboard. */
(() => {
  const c = window.CONFIG || {};
  const lib = window.supabase;
  const configured = Boolean(c.supabaseUrl && c.supabaseAnonKey && lib && typeof lib.createClient === 'function');
  let client = null;
  if (configured) {
    try { client = lib.createClient(c.supabaseUrl, c.supabaseAnonKey); }
    catch (e) { console.error('Supabase client could not start:', e); }
  }
  window.SB = { configured: Boolean(client), client };
})();
