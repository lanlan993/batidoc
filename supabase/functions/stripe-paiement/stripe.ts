// Petit client pour l'API Stripe (sans bibliothèque). La clé secrète vient du
// secret Supabase STRIPE_SECRET_KEY : elle n'est jamais envoyée au navigateur.
export const CLE = Deno.env.get("STRIPE_SECRET_KEY") ?? "";
export const WEBHOOK_URL = `${Deno.env.get("SUPABASE_URL")}/functions/v1/stripe-webhook`;
export const FORMULES: Record<string, { nom: string; montant: number }> = {
  essentiel: { nom: "BatiDoc Essentiel", montant: 2999 },
  pro: { nom: "BatiDoc Pro", montant: 4999 },
  equipe: { nom: "BatiDoc Équipe", montant: 7999 },
};
export const cleTarif = (f: string) => `batidoc_${f}_mensuel`;

function aplatir(o: Record<string, unknown>, prefixe = "", res: Record<string, string> = {}) {
  for (const [k, v] of Object.entries(o)) {
    if (v === undefined || v === null) continue;
    const cle = prefixe ? `${prefixe}[${k}]` : k;
    if (Array.isArray(v)) v.forEach((x, i) => (typeof x === "object" ? aplatir(x as Record<string, unknown>, `${cle}[${i}]`, res) : (res[`${cle}[${i}]`] = String(x))));
    else if (typeof v === "object") aplatir(v as Record<string, unknown>, cle, res);
    else res[cle] = String(v);
  }
  return res;
}

// deno-lint-ignore no-explicit-any
export async function stripe(methode: "GET" | "POST", chemin: string, params?: Record<string, unknown>): Promise<any> {
  const corps = params ? new URLSearchParams(aplatir(params)).toString() : "";
  const url = `https://api.stripe.com/v1/${chemin}${methode === "GET" && corps ? "?" + corps : ""}`;
  const r = await fetch(url, {
    method: methode,
    headers: { Authorization: `Bearer ${CLE}`, "Content-Type": "application/x-www-form-urlencoded", "Stripe-Version": "2024-06-20" },
    body: methode === "POST" ? corps : undefined,
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j?.error?.message ?? `Stripe ${r.status}`);
  return j;
}
