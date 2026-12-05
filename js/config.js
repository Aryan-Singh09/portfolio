/* ============================================================
   SERVICE SETTINGS
   Leave the Supabase values empty and the site still works:
   the enquiry form falls back to email and the dashboard runs
   in demo mode with sample data.
   ============================================================ */
window.CONFIG = {
  /* Supabase → Project Settings → API */
  supabaseUrl: "https://mfajpamytpruqipnygnv.supabase.co",
  supabaseAnonKey: "sb_publishable_iS4l4ESGGboOkMIyMK6T1Q_X_oJi2wf",   // the publishable (or legacy "anon public") key. It is meant to be public; row-level security in schema.sql protects the data.

  /* optional: a Formspree form id (formspree.io) to also get each enquiry by email, e.g. "xyzabcde" */
  formspreeId: "",

  /* currency symbol for the cost estimator */
  currency: "₹"
};
