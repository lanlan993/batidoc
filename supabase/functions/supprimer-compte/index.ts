// Supprime le compte de l'utilisateur connecté (droit à l'effacement, RGPD).
// 1. Client Stripe supprimé : l'abonnement s'arrête tout de suite, plus aucun prélèvement.
// 2. Fichiers des dossiers de réponse et photos des factures de fournisseurs (justificatifs) effacés.
// 3. Données et compte effacés par la fonction SQL supprimer_utilisateur (réservée au serveur).
import { createClient } from "jsr:@supabase/supabase-js@2";

const ORIGINES = ["https://kazdom.fr", "https://www.kazdom.fr", "https://lanlan993.github.io", "http://localhost:8765"];
function reponse(origine: string, corps: unknown, statut = 200) {
  return new Response(JSON.stringify(corps), {
    status: statut,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": ORIGINES.includes(origine) ? origine : ORIGINES[0],
      "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      Vary: "Origin",
    },
  });
}

Deno.serve(async (req) => {
  const origine = req.headers.get("Origin") ?? "";
  if (req.method === "OPTIONS") return reponse(origine, {});
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const utilisateur = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const { data: { user } } = await utilisateur.auth.getUser();
    if (!user) return reponse(origine, { erreur: "non_connecte" }, 401);
    const corps = await req.json().catch(() => ({}));
    if (corps.confirmation !== "SUPPRIMER") return reponse(origine, { erreur: "confirmation_requise" }, 400);
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: ms } = await admin.from("membres").select("entreprise_id").eq("user_id", user.id).eq("role", "proprietaire");
    for (const m of ms ?? []) {
      const eid = m.entreprise_id as string;
      const { data: ab } = await admin.from("abonnements").select("stripe_customer_id").eq("entreprise_id", eid).maybeSingle();
      if (ab?.stripe_customer_id) {
        const cle = Deno.env.get("STRIPE_SECRET_KEY") ?? "";
        if (!cle) return reponse(origine, { erreur: "stripe_non_configure" }, 503);
        const r = await fetch(`https://api.stripe.com/v1/customers/${encodeURIComponent(ab.stripe_customer_id)}`, {
          method: "DELETE", headers: { Authorization: `Bearer ${cle}`, "Stripe-Version": "2024-06-20" },
        });
        // Client déjà supprimé chez Stripe : on continue ; toute autre erreur arrête tout (pas de prélèvement oublié).
        if (!r.ok && r.status !== 404) return reponse(origine, { erreur: "stripe" }, 502);
      }
      const bucket = admin.storage.from("dossiers");
      const { data: dossiers } = await bucket.list(eid, { limit: 1000 });
      for (const d of dossiers ?? []) {
        const { data: fichiers } = await bucket.list(`${eid}/${d.name}`, { limit: 1000 });
        const chemins = (fichiers ?? []).map((f) => `${eid}/${d.name}/${f.name}`);
        if (chemins.length) await bucket.remove(chemins);
      }
      const just = admin.storage.from("justificatifs");
      for (let tour = 0; tour < 50; tour++) {
        const { data: photos } = await just.list(eid, { limit: 1000 });
        const chemins = (photos ?? []).map((f) => `${eid}/${f.name}`);
        if (!chemins.length) break;
        await just.remove(chemins);
      }
    }
    const { error } = await admin.rpc("supprimer_utilisateur", { p_user: user.id });
    if (error) throw error;
    return reponse(origine, { ok: true });
  } catch (e) {
    console.error("supprimer-compte", e);
    return reponse(origine, { erreur: "serveur" }, 500);
  }
});
