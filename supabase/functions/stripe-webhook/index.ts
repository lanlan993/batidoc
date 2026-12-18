// Reçoit les notifications de Stripe et met à jour la table abonnements.
// Sécurité : on ne fait pas confiance au contenu reçu. On relit l'événement
// et l'abonnement directement chez Stripe avec la clé secrète avant d'écrire.
import { createClient } from "jsr:@supabase/supabase-js@2";
import { CLE, FORMULES, cleTarif, stripe } from "./stripe.ts";

const STATUTS: Record<string, string> = { trialing: "essai", active: "actif", past_due: "impaye", unpaid: "impaye", canceled: "annule", incomplete_expired: "annule" };
const date = (s?: number | null) => (s ? new Date(s * 1000).toISOString() : null);
const ok = () => new Response("ok");

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Méthode non autorisée", { status: 405 });
  if (!CLE) return new Response("Stripe non configuré", { status: 503 });
  const recu = await req.json().catch(() => null);
  if (!recu?.id || typeof recu.id !== "string") return new Response("Requête invalide", { status: 400 });
  let ev;
  try { ev = await stripe("GET", "events/" + encodeURIComponent(recu.id)); } catch { return new Response("Événement inconnu", { status: 400 }); }

  const o = ev.data.object;
  const idAbonnement = ev.type === "checkout.session.completed" ? o.subscription
    : ev.type.startsWith("customer.subscription.") ? o.id
    : ev.type.startsWith("invoice.") ? o.subscription : null;
  if (!idAbonnement) return ok();

  try {
    const sub = await stripe("GET", "subscriptions/" + encodeURIComponent(idAbonnement));
    const eid = sub.metadata?.entreprise_id;
    if (!eid) return ok();
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: ab } = await admin.from("abonnements").select("stripe_subscription_id").eq("entreprise_id", eid).maybeSingle();
    if (!ab) return ok();
    const statut = STATUTS[sub.status];
    // Un ancien abonnement résilié ne doit pas écraser un abonnement plus récent
    if (ab.stripe_subscription_id && ab.stripe_subscription_id !== sub.id && statut === "annule") return ok();
    const cle = sub.items?.data?.[0]?.price?.lookup_key as string | undefined;
    const formule = Object.keys(FORMULES).find((f) => cleTarif(f) === cle);
    const maj: Record<string, unknown> = {
      stripe_customer_id: sub.customer, stripe_subscription_id: sub.id,
      periode_fin: date(sub.current_period_end ?? sub.items?.data?.[0]?.current_period_end),
    };
    if (formule) maj.formule = formule;
    if (statut) maj.statut = statut;
    if (sub.status === "trialing") maj.essai_fin = date(sub.trial_end);
    const { error } = await admin.from("abonnements").update(maj).eq("entreprise_id", eid);
    if (error) throw error;
    console.log("abonnement mis à jour", eid, ev.type, sub.status, formule);
    return ok();
  } catch (e) {
    console.error("stripe-webhook", e);
    return new Response("Erreur", { status: 500 });
  }
});
