// Ouvre la page de paiement Stripe (abonnement) ou l'espace client Stripe.
// Appelée par le site avec la session de l'utilisateur. Seul le propriétaire
// de l'entreprise peut payer. Crée au besoin, chez Stripe, les 3 formules,
// la configuration de l'espace client et l'adresse des notifications.
import { createClient } from "jsr:@supabase/supabase-js@2";
import { CLE, FORMULES, WEBHOOK_URL, cleTarif, stripe } from "./stripe.ts";

const SITE = "https://lanlan993.github.io/batidoc/";
const ORIGINES: Record<string, string> = { "https://kazdom.fr": "https://kazdom.fr/", "https://www.kazdom.fr": "https://www.kazdom.fr/", "https://lanlan993.github.io": SITE, "http://localhost:8765": "http://localhost:8765/" };

function reponse(origine: string, corps: unknown, statut = 200) {
  return new Response(JSON.stringify(corps), {
    status: statut,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": ORIGINES[origine] ? origine : "https://lanlan993.github.io",
      "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      Vary: "Origin",
    },
  });
}

async function assurerTarifs() {
  const cles = Object.keys(FORMULES).map(cleTarif);
  const existants = await stripe("GET", "prices", { lookup_keys: cles, active: true, limit: 10 });
  const ids: Record<string, string> = {};
  const produits: Record<string, string> = {};
  for (const p of existants.data) for (const f of Object.keys(FORMULES)) if (p.lookup_key === cleTarif(f)) { ids[f] = p.id; produits[f] = p.product; }
  for (const [f, d] of Object.entries(FORMULES)) {
    if (ids[f]) continue;
    const prod = await stripe("POST", "products", { name: d.nom, metadata: { batidoc_formule: f } });
    const prix = await stripe("POST", "prices", {
      product: prod.id, currency: "eur", unit_amount: d.montant, recurring: { interval: "month" }, lookup_key: cleTarif(f), nickname: d.nom,
    });
    ids[f] = prix.id; produits[f] = prod.id;
  }
  return { ids, produits };
}

async function assurerWebhook() {
  const liste = await stripe("GET", "webhook_endpoints", { limit: 100 });
  if (liste.data.some((w: { url: string }) => w.url === WEBHOOK_URL)) return;
  await stripe("POST", "webhook_endpoints", {
    url: WEBHOOK_URL, api_version: "2024-06-20", description: "Kazdom : mise à jour des abonnements",
    enabled_events: ["checkout.session.completed", "customer.subscription.created", "customer.subscription.updated", "customer.subscription.deleted", "invoice.paid", "invoice.payment_failed"],
  });
}

async function assurerPortail(t: { ids: Record<string, string>; produits: Record<string, string> }) {
  const liste = await stripe("GET", "billing_portal/configurations", { limit: 100 });
  const c = liste.data.find((x: { metadata?: Record<string, string>; active: boolean }) => x.metadata?.batidoc === "1" && x.active);
  if (c) return c.id;
  const nv = await stripe("POST", "billing_portal/configurations", {
    metadata: { batidoc: "1" },
    business_profile: { headline: "Kazdom : gérer mon abonnement" },
    features: {
      customer_update: { enabled: true, allowed_updates: ["name", "email", "address"] },
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      subscription_cancel: { enabled: true, mode: "at_period_end" },
      subscription_update: {
        enabled: true, default_allowed_updates: ["price"], proration_behavior: "create_prorations",
        products: Object.keys(FORMULES).map((f) => ({ product: t.produits[f], prices: [t.ids[f]] })),
      },
    },
  });
  return nv.id;
}

Deno.serve(async (req) => {
  const origine = req.headers.get("Origin") ?? "";
  if (req.method === "OPTIONS") return reponse(origine, {});
  try {
    if (!CLE) return reponse(origine, { erreur: "stripe_non_configure" }, 503);
    const url = Deno.env.get("SUPABASE_URL")!;
    const utilisateur = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const { data: { user } } = await utilisateur.auth.getUser();
    if (!user) return reponse(origine, { erreur: "non_connecte" }, 401);
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: m } = await admin.from("membres").select("entreprise_id").eq("user_id", user.id).eq("role", "proprietaire").maybeSingle();
    if (!m) return reponse(origine, { erreur: "reserve_au_proprietaire" }, 403);
    const eid = m.entreprise_id as string;
    const { data: ab } = await admin.from("abonnements").select("*").eq("entreprise_id", eid).single();
    const { data: ent } = await admin.from("entreprises").select("nom, siret").eq("id", eid).single();
    const corps = await req.json().catch(() => ({}));
    const retour = ORIGINES[origine] ?? SITE;

    const tarifs = await assurerTarifs();
    await assurerWebhook();

    let client = ab?.stripe_customer_id as string | null;
    if (!client) {
      const c = await stripe("POST", "customers", { name: ent?.nom ?? undefined, email: user.email, preferred_locales: ["fr"], metadata: { entreprise_id: eid, siret: ent?.siret ?? "" } });
      client = c.id as string;
      await admin.from("abonnements").update({ stripe_customer_id: client }).eq("entreprise_id", eid);
    }

    // Déjà abonné (ou demande explicite) : espace client Stripe
    if (corps.action === "portail" || ab?.stripe_subscription_id && ab.statut !== "annule") {
      const configuration = await assurerPortail(tarifs);
      const s = await stripe("POST", "billing_portal/sessions", { customer: client, configuration, return_url: retour + "#espace", locale: "fr" });
      return reponse(origine, { url: s.url });
    }

    const formule = String(corps.formule ?? "");
    if (!FORMULES[formule]) return reponse(origine, { erreur: "formule_inconnue" }, 400);
    const sub: Record<string, unknown> = { metadata: { entreprise_id: eid } };
    // Les jours d'essai restants sont conservés (Stripe exige au moins 48 h)
    const fin = ab?.statut === "essai" && ab.essai_fin ? new Date(ab.essai_fin).getTime() : 0;
    if (fin - Date.now() > 49 * 3600e3) sub.trial_end = Math.floor(fin / 1000);
    const s = await stripe("POST", "checkout/sessions", {
      mode: "subscription", customer: client, client_reference_id: eid, locale: "fr", allow_promotion_codes: true,
      line_items: [{ price: tarifs.ids[formule], quantity: 1 }], subscription_data: sub,
      customer_update: { name: "auto", address: "auto" }, billing_address_collection: "required",
      success_url: retour + "?paiement=ok#espace", cancel_url: retour + "?paiement=annule#espace",
    });
    return reponse(origine, { url: s.url });
  } catch (e) {
    console.error("stripe-paiement", e);
    return reponse(origine, { erreur: "stripe", detail: String((e as Error).message) }, 500);
  }
});
