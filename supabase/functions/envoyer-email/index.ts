// Envoi d'un devis, d'une facture ou d'une relance par e-mail, depuis contact@kazdom.fr (OVH Zimbra, smtp.mail.ovh.net:465).
// Expéditeur « <Entreprise> via Kazdom », réponse (Reply-To) vers l'e-mail de l'entreprise. PDF joint facultatif.
// Appelée par le site avec la session de l'utilisateur (JWT requis) : membre de l'entreprise du document,
// accès actif, formule Pro ou Équipe (essai compris). 40 e-mails par jour et par entreprise au plus.
// Chaque envoi (réussi ou non) est noté dans la table emails_envoyes. Mot de passe : secret SMTP_PASSWORD.
import { createClient } from "jsr:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6.9.16";

const ORIGINES = ["https://kazdom.fr", "https://www.kazdom.fr", "https://lanlan993.github.io", "http://localhost:8765"];
const EXPEDITEUR = "contact@kazdom.fr";
const LIMITE_JOUR = 40;
const RX_MAIL = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/;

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
const uneLigne = (t: unknown, n: number) => String(t ?? "").replace(/[\r\n\t]+/g, " ").trim().slice(0, n);
const echap = (t: string) => t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

Deno.serve(async (req) => {
  const origine = req.headers.get("Origin") ?? "";
  if (req.method === "OPTIONS") return reponse(origine, "ok");
  if (req.method !== "POST") return reponse(origine, { erreur: "methode" }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const utilisateur = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const { data: { user } } = await utilisateur.auth.getUser();
    if (!user) return reponse(origine, { erreur: "connexion" }, 401);
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const b = await req.json();
    const objet = ["document", "relance"].includes(b.objet) ? b.objet : "document";
    const a = uneLigne(b.to, 254).toLowerCase();
    if (!RX_MAIL.test(a)) return reponse(origine, { erreur: "adresse" }, 400);
    const sujet = uneLigne(b.subject, 200);
    const message = String(b.message ?? "").slice(0, 8000).trim();
    if (!sujet || !message) return reponse(origine, { erreur: "contenu" }, 400);

    // Le document doit être lisible par l'utilisateur (RLS : membre de l'entreprise)
    const doc = await utilisateur.from("documents").select("id,entreprise_id,statut,type").eq("id", b.document_id ?? "").maybeSingle();
    if (!doc.data) return reponse(origine, { erreur: "document" }, 404);
    if (doc.data.type !== "devis" && doc.data.statut === "brouillon") return reponse(origine, { erreur: "brouillon" }, 400);
    const eid = doc.data.entreprise_id;
    const [acc, abo, ent] = await Promise.all([
      utilisateur.rpc("acces_actif", { eid }),
      admin.from("abonnements").select("formule").eq("entreprise_id", eid).maybeSingle(),
      admin.from("entreprises").select("nom,email").eq("id", eid).single(),
    ]);
    if (!acc.data) return reponse(origine, { erreur: "abonnement" }, 403);
    if (!["pro", "equipe"].includes(abo.data?.formule ?? "")) return reponse(origine, { erreur: "formule" }, 403);
    const depuis = new Date(Date.now() - 864e5).toISOString();
    const nb = await admin.from("emails_envoyes").select("id", { count: "exact", head: true }).eq("entreprise_id", eid).eq("statut", "envoye").gte("created_at", depuis);
    if ((nb.count ?? 0) >= LIMITE_JOUR) return reponse(origine, { erreur: "limite" }, 429);

    // Pièce jointe : un seul PDF, 6 Mo au plus
    const pj: { filename: string; content: string; encoding: string; contentType: string }[] = [];
    if (b.pdf) {
      const c = String(b.pdf).replace(/^data:application\/pdf;base64,/, "");
      if (c.length > 8_000_000 || !/^[A-Za-z0-9+/=]+$/.test(c) || !atob(c.slice(0, 8)).startsWith("%PDF")) return reponse(origine, { erreur: "pdf" }, 400);
      pj.push({ filename: uneLigne(b.filename, 80).replace(/[^\w.-]+/g, "_") || "document.pdf", content: c, encoding: "base64", contentType: "application/pdf" });
    }
    const nomEnt = uneLigne(ent.data?.nom, 80).replace(/["\\]/g, "") || "Votre artisan";
    const repondre = RX_MAIL.test(ent.data?.email ?? "") ? ent.data!.email : (RX_MAIL.test(user.email ?? "") ? user.email! : undefined);
    const copie = b.copie && repondre ? repondre : undefined;
    const pied = "Ce message vous est envoyé par " + nomEnt + " avec Kazdom. Pour répondre, utilisez simplement « Répondre ».";
    const html = '<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#2a2a26">' + echap(message).replace(/\n/g, "<br>") +
      '<hr style="border:0;border-top:1px solid #e8dfd0;margin:24px 0 12px"><p style="font-size:12px;color:#7a7468">' + echap(pied) + "</p></div>";

    const mdp = (Deno.env.get("SMTP_PASSWORD") ?? Deno.env.get("SMPT_PASSWORD") ?? "").replace(/^[\s\u00a0]+|[\s\u00a0]+$/g, "");
    if (!mdp) return reponse(origine, { erreur: "smtp_non_configure" }, 500);
    // Boîte OVH Zimbra : smtp.mail.ovh.net ; ancienne offre MX Plan : ssl0.ovh.net (essayé si le premier refuse)
    const mail = { from: { name: nomEnt + " via Kazdom", address: EXPEDITEUR }, to: a, bcc: copie, replyTo: repondre, subject: sujet, text: message + "\n\n--\n" + pied, html, attachments: pj };
    let erreur = "";
    for (const host of ["smtp.mail.ovh.net", "ssl0.ovh.net"]) {
      try {
        await nodemailer.createTransport({ host, port: 465, secure: true, auth: { user: EXPEDITEUR, pass: mdp } }).sendMail(mail);
        erreur = ""; break;
      } catch (e) { erreur = host + " : " + String((e as Error)?.message ?? e).slice(0, 400); console.error("smtp", erreur); }
    }
    await admin.from("emails_envoyes").insert({ entreprise_id: eid, document_id: doc.data.id, user_id: user.id, destinataire: a, sujet, objet, statut: erreur ? "erreur" : "envoye", erreur: erreur || null });
    if (erreur) { console.error("smtp", erreur); return reponse(origine, { erreur: /auth|535|credentials/i.test(erreur) ? "smtp_mot_de_passe" : "smtp" }, 502); }
    return reponse(origine, { ok: true, copie: !!copie, reponse: repondre ?? null });
  } catch (e) {
    console.error(e);
    return reponse(origine, { erreur: "serveur" }, 500);
  }
});
