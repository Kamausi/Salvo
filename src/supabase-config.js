// Supabase project for SALVO cloud saves. See SUPABASE.md.
//
// Fill these in and rebuild (python3 tools/bundle.py) to ship a build that is
// already connected. Leave them empty to have players enter a project under
// Settings -> Cloud save instead; values entered there override these.
//
// Only the project URL and the PUBLISHABLE key (sb_publishable_..., or the
// legacy "anon" key) belong here: both are public by design, and row-level
// security protects each player's save. Never put the secret/service_role key
// in the game.
window.SALVO_SUPABASE = {
  url: "",
  publishableKey: "",
};
