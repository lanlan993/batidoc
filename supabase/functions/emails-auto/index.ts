// E-mails automatiques de Kazdom (22/12/2026), depuis contact@kazdom.fr. Appelée seulement par la base (pg_net),
// avec la clé secrète « emails_auto_cle » du coffre (Vault), lue par cle_emails_auto() (service_role seulement).
//  - { type: "signature", id } : le trigger de signatures_devis prévient l'entreprise qu'un devis est signé ou refusé
//    (réglage entreprises.notif_signature, une seule fois : signatures_devis.notifie_le).
//  - { type: "relances" } : chaque matin (pg_cron « relances-auto ») pour les entreprises qui l'ont activé
//    (entreprises.relances_auto, accès actif, formule Pro ou Équipe) : facture émise non payée, client avec e-mail :
//    J+7 après l'échéance « Rappel amical » (aucune relance avant), J+15 « Relance ferme » (une relance, la dernière il y a
//    7 jours ou plus) ; J+30 (deux relances) : e-mail À L'ENTREPRISE pour décider d'une mise en demeure (jamais automatique).
//  - { type: "alertes" } : chaque matin (pg_cron « alertes-marches ») : marchés publiés depuis le dernier envoi
//    (entreprises.alertes_vu_le) qui correspondent aux alertes de l'entreprise (accès actif, entreprises.alertes_email) :
//    formule Équipe = marchés publics et annonces privées ; Essentiel et Pro = annonces privées seulement (23/12/2026).
//    Un seul e-mail récapitulatif par entreprise. « entreprise_id » facultatif : une seule entreprise (essais).
//  - { type: "interet", marche_id, entreprise_id } : trigger de marches_interets : prévient l'auteur de l'annonce
//    (une seule fois : marches_interets.notifie_le) ; les coordonnées restent dans Kazdom (« Mes annonces »).
//  - { type: "message", id } : trigger de messages_annonces : prévient l'autre personne de la conversation, au plus
//    un e-mail par heure et par conversation (marches_interets.notif_auteur_le / notif_entreprise_le). Devis envoyé :
//    lien de signature dans l'e-mail. Le particulier n'est jamais nommé auprès de l'entreprise (« Particulier »).
import { createClient } from "jsr:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6.9.16";

const EXP = "contact@kazdom.fr", SITE = "https://kazdom.fr/#espace", LIMITE_JOUR = 40, MAX_ALERTE = 30;
const RX0 = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/;
// Adresses réservées aux exemples et aux tests (comptes test.batidoc.…@example.com) : jamais d'envoi réel
const RX = { test: (a: string) => RX0.test(a) && !/@example\.(com|org|net)$/i.test(a) };
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const json = (c: unknown, s = 200) => new Response(JSON.stringify(c), { status: s, headers: { "Content-Type": "application/json" } });
const echap = (t: string) => t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const eur = (n: number) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(+n || 0);
const dFr = (d: string) => d ? String(d).slice(0, 10).split("-").reverse().join("/") : "";
const nomPropre = (n: unknown) => String(n ?? "").replace(/[\r\n"\\]+/g, " ").trim().slice(0, 80);
// Date du jour aux Antilles (en avance sur rien : on relance un peu plus tard plutôt que trop tôt)
const aujourdhui = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Martinique" });
const joursEntre = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

async function envoyer(o: { nom: string; to: string; replyTo?: string; sujet: string; texte: string; pied: string }) {
  const mdp = (Deno.env.get("SMTP_PASSWORD") ?? Deno.env.get("SMPT_PASSWORD") ?? "").trim();
  if (!mdp) return "smtp_non_configure";
  const html = '<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#2a2a26">' + echap(o.texte).replace(/\n/g, "<br>") +
    '<hr style="border:0;border-top:1px solid #e8dfd0;margin:24px 0 12px"><p style="font-size:12px;color:#7a7468">' + echap(o.pied) + "</p></div>";
  const mail = { from: { name: o.nom, address: EXP }, to: o.to, replyTo: o.replyTo, subject: o.sujet, text: o.texte + "\n\n--\n" + o.pied, html };
  let err = "";
  for (const host of ["smtp.mail.ovh.net", "ssl0.ovh.net"]) {
    try { await nodemailer.createTransport({ host, port: 465, secure: true, auth: { user: EXP, pass: mdp } }).sendMail(mail); return ""; }
    catch (e) { err = host + " : " + String((e as Error)?.message ?? e).slice(0, 400); console.error("smtp", err); }
  }
  return err;
}
async function noter(eid: string, doc: string | null, a: string, sujet: string, objet: string, err: string) {
  await admin.from("emails_envoyes").insert({ entreprise_id: eid, document_id: doc, destinataire: a.slice(0, 254), sujet: sujet.slice(0, 200), objet, statut: err ? "erreur" : "envoye", erreur: err ? err.slice(0, 500) : null });
}
// Adresse de l'entreprise : e-mail de la fiche, sinon celui du patron
async function adresseEntreprise(eid: string, email: string | null) {
  if (RX.test(email ?? "")) return email!;
  const m = await admin.from("membres").select("user_id").eq("entreprise_id", eid).eq("role", "proprietaire").limit(1).maybeSingle();
  if (!m.data) return "";
  const u = await admin.auth.admin.getUserById(m.data.user_id);
  return RX.test(u.data.user?.email ?? "") ? u.data.user!.email! : "";
}

// Auteur d'une annonce : adresse de son entreprise (toute l'équipe la gère), sinon l'e-mail du compte qui l'a publiée
async function adresseAuteur(m: { publie_par: string | null; entreprise_id: string | null }) {
  if (m.entreprise_id) {
    const e = await admin.from("entreprises").select("email").eq("id", m.entreprise_id).maybeSingle();
    const a = await adresseEntreprise(m.entreprise_id, e.data?.email ?? null);
    if (a) return a;
  }
  if (!m.publie_par) return "";
  const u = await admin.auth.admin.getUserById(m.publie_par);
  return RX.test(u.data.user?.email ?? "") ? u.data.user!.email! : "";
}

async function signature(id: string) {
  const s = await admin.from("signatures_devis").select("id,statut,signataire,motif_refus,signe_le,notifie_le,entreprise_id,document_id").eq("id", id).maybeSingle();
  if (!s.data || s.data.notifie_le || !["signe", "refuse"].includes(s.data.statut)) return { ok: true, rien: true };
  await admin.from("signatures_devis").update({ notifie_le: new Date().toISOString() }).eq("id", id);
  const [ent, doc] = await Promise.all([
    admin.from("entreprises").select("nom,email,notif_signature").eq("id", s.data.entreprise_id).single(),
    admin.from("documents").select("numero,total_ttc,clients(nom),chantiers(nom)").eq("id", s.data.document_id).single(),
  ]);
  if (!ent.data || ent.data.notif_signature === false || !doc.data) return { ok: true, rien: true };
  const a = await adresseEntreprise(s.data.entreprise_id, ent.data.email);
  if (!a) return { ok: true, rien: true };
  const d = doc.data as any, signe = s.data.statut === "signe", qui = s.data.signataire || d.clients?.nom || "Votre client";
  const sujet = (signe ? "✅ Devis " + d.numero + " signé par " : "❌ Devis " + d.numero + " refusé par ") + nomPropre(qui);
  const texte = "Bonjour,\n\n" + (signe
    ? "Bonne nouvelle : " + qui + " vient de signer en ligne le devis n° " + d.numero + " (" + eur(d.total_ttc) + " TTC" + (d.chantiers?.nom ? ", chantier « " + d.chantiers.nom + " »" : "") + ").\n\nLa facture est déjà préparée dans Kazdom : vérifiez-la puis touchez « Émettre » quand les travaux le permettent."
    : qui + " a refusé le devis n° " + d.numero + " (" + eur(d.total_ttc) + " TTC)." + (s.data.motif_refus ? "\n\nMotif indiqué : « " + s.data.motif_refus + " »" : "")) +
    "\n\nOuvrir Kazdom : " + SITE + "\n\nL’équipe Kazdom";
  const err = await envoyer({ nom: "Kazdom", to: a, sujet, texte, pied: "Vous recevez cet e-mail car la signature en ligne est activée. Pour ne plus le recevoir : Kazdom › Mon entreprise › E-mails automatiques." });
  await noter(s.data.entreprise_id, s.data.document_id, a, sujet, "notification", err);
  return { ok: !err };
}

function texteRelance(s: any, n: number, ent: string) {
  const pro = !!s.client_siren, mt = eur(s.reste), ref = "la facture n° " + s.numero + " du " + dFr(s.date_emission);
  const deb = "Bonjour" + (s.client_nom ? " " + s.client_nom : "") + ",\n\n", fin = "\n\nCordialement,\n" + ent;
  const pen = pro ? " Nous vous rappelons que des pénalités de retard au taux de trois fois le taux d’intérêt légal, ainsi qu’une indemnité forfaitaire de 40 € pour frais de recouvrement, sont dues en cas de retard (articles L441-10 et D441-5 du Code de commerce)." : "";
  if (n == 1) return deb + "Sauf erreur de notre part, " + ref + " reste à régler : " + mt + " (échéance le " + dFr(s.echeance) + "). Pourriez-vous procéder au paiement ? Si c’est déjà fait, merci de ne pas tenir compte de ce message." + fin;
  return deb + "Malgré notre précédent rappel, " + ref + " reste impayée : " + mt + ", échue depuis le " + dFr(s.echeance) + ". Merci de la régler sous 8 jours." + pen + fin;
}

async function relances() {
  const auj = aujourdhui(), bilan: Record<string, number> = { relances: 0, alertes: 0, erreurs: 0 };
  const ents = await admin.from("entreprises").select("id,nom,email,abonnements(formule,statut,essai_fin,periode_fin)").eq("relances_auto", true);
  for (const e of (ents.data ?? []) as any[]) {
    const ab = Array.isArray(e.abonnements) ? e.abonnements[0] : e.abonnements;
    const actif = ab && (ab.statut === "actif" || (ab.statut === "essai" && Date.parse(ab.essai_fin) > Date.now()) || (ab.statut === "impaye" && Date.parse(ab.periode_fin ?? new Date().toISOString()) + 7 * 864e5 > Date.now()));
    if (!actif || !["pro", "equipe"].includes(ab.formule)) continue;
    const depuis = new Date(Date.now() - 864e5).toISOString();
    const nb = await admin.from("emails_envoyes").select("id", { count: "exact", head: true }).eq("entreprise_id", e.id).eq("statut", "envoye").gte("created_at", depuis);
    let reste = LIMITE_JOUR - (nb.count ?? 0);
    const fs = await admin.from("suivi_factures").select("*").eq("entreprise_id", e.id).gt("reste", 0.005).lte("echeance", auj);
    const nomEnt = nomPropre(e.nom) || "Votre artisan", repondre = await adresseEntreprise(e.id, e.email);
    for (const s of (fs.data ?? []) as any[]) {
      if (reste <= 0) break;
      const j = joursEntre(s.echeance, auj), nbR = +s.nb_relances || 0, der = s.derniere_relance ? joursEntre(String(s.derniere_relance).slice(0, 10), auj) : 999;
      let n = 0;
      if (j >= 7 && nbR == 0) n = 1; else if (j >= 15 && nbR == 1 && der >= 7) n = 2;
      if (n && RX.test(s.client_email ?? "")) {
        const sujet = (n == 2 ? "Relance — " : "Rappel — ") + "facture " + s.numero + " — " + nomEnt;
        const err = await envoyer({ nom: nomEnt + " via Kazdom", to: s.client_email, replyTo: repondre || undefined, sujet, texte: texteRelance(s, n, nomEnt), pied: "Ce message vous est envoyé par " + nomEnt + " avec Kazdom. Pour répondre, utilisez simplement « Répondre »." });
        await noter(e.id, s.id, s.client_email, sujet, "relance", err);
        if (err) { bilan.erreurs++; continue; }
        await admin.from("relances").insert({ document_id: s.id, entreprise_id: e.id, niveau: n, canal: "mail", auto: true });
        bilan.relances++; reste--; continue;
      }
      // J+30 après deux relances : on prévient l'entreprise une seule fois (mise en demeure : à elle de décider)
      if (j >= 30 && nbR >= 2 && repondre) {
        const deja = await admin.from("emails_envoyes").select("id", { count: "exact", head: true }).eq("document_id", s.id).eq("objet", "notification").eq("statut", "envoye");
        if ((deja.count ?? 0) > 0) continue;
        const sujet = "⚠️ Facture " + s.numero + " impayée depuis " + j + " jours";
        const texte = "Bonjour,\n\nLa facture n° " + s.numero + (s.client_nom ? " de " + s.client_nom : "") + " reste impayée : " + eur(s.reste) + ", échue depuis le " + dFr(s.echeance) + " (" + j + " jours), malgré " + nbR + " relances.\n\nVous pouvez envoyer une mise en demeure depuis Kazdom (facture › cadre « Paiement » › « Mise en demeure ») ; un envoi en lettre recommandée avec accusé de réception est conseillé.\n\nOuvrir Kazdom : " + SITE + "\n\nL’équipe Kazdom";
        const err = await envoyer({ nom: "Kazdom", to: repondre, sujet, texte, pied: "Vous recevez cet e-mail car les relances automatiques sont activées (Kazdom › Mon entreprise › E-mails automatiques)." });
        await noter(e.id, s.id, repondre, sujet, "notification", err);
        if (err) bilan.erreurs++; else { bilan.alertes++; reste--; }
      }
    }
  }
  return { ok: true, ...bilan };
}

// Accès actif (même règle que acces_actif() : impayé = 7 jours de grâce)
function accesActif(ab: any) {
  return !!ab && (ab.statut === "actif" || (ab.statut === "essai" && Date.parse(ab.essai_fin) > Date.now()) || (ab.statut === "impaye" && Date.parse(ab.periode_fin ?? new Date().toISOString()) + 7 * 864e5 > Date.now()));
}
const sansAccent = (t: unknown) => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const TERR: Record<string, string> = { martinique: "Martinique", guadeloupe: "Guadeloupe", guyane: "Guyane", saint_martin: "Saint-Martin" };
function correspond(m: any, a: any) {
  if ((a.territoires ?? []).length && !a.territoires.includes(m.territoire)) return false;
  if ((a.corps_metier ?? []).length && !(m.corps_metier ?? []).some((c: string) => a.corps_metier.includes(c))) return false;
  if (a.type && a.type !== m.type) return false;
  if (a.montant_min != null && m.montant_estime != null && +m.montant_estime < +a.montant_min) return false;
  if (a.montant_max != null && m.montant_estime != null && +m.montant_estime > +a.montant_max) return false;
  const mots = (a.mots_cles ?? []).map(sansAccent).filter(Boolean);
  if (mots.length) { const t = sansAccent([m.titre, m.description, m.acheteur, m.commune].join(" ")); if (!mots.some((k: string) => t.includes(k))) return false; }
  return true;
}

async function alertesMarches(seule?: string) {
  const bilan = { envois: 0, sans_nouveau: 0, erreurs: 0 }, maintenant = new Date().toISOString();
  let qe = admin.from("entreprises").select("id,nom,email,alertes_vu_le,abonnements(formule,statut,essai_fin,periode_fin),alertes_marches(territoires,corps_metier,mots_cles,type,montant_min,montant_max,actif)").eq("alertes_email", true);
  if (seule) qe = qe.eq("id", seule);
  const ents = await qe;
  for (const e of (ents.data ?? []) as any[]) {
    const ab = Array.isArray(e.abonnements) ? e.abonnements[0] : e.abonnements;
    const al = (e.alertes_marches ?? []).filter((a: any) => a.actif !== false);
    if (!al.length || !accesActif(ab)) continue;
    const prives = ab.formule !== "equipe";
    const depuis = e.alertes_vu_le ?? new Date(Date.now() - 864e5).toISOString();
    let qm = admin.from("marches").select("id,type,titre,description,acheteur,territoire,commune,corps_metier,montant_estime,date_limite,entreprise_id").eq("statut", "publie")
      .gt("created_at", depuis).lte("created_at", maintenant).or("date_limite.is.null,date_limite.gt." + maintenant).order("date_limite", { ascending: true, nullsFirst: false }).limit(500);
    if (prives) qm = qm.eq("type", "prive");
    const ms = await qm;
    const trouves = ((ms.data ?? []) as any[]).filter((m) => m.entreprise_id !== e.id && al.some((a: any) => correspond(m, a)));
    if (!trouves.length) { bilan.sans_nouveau++; await admin.from("entreprises").update({ alertes_vu_le: maintenant }).eq("id", e.id); continue; }
    const a = await adresseEntreprise(e.id, e.email);
    if (!a) continue;
    const nb = await admin.from("emails_envoyes").select("id", { count: "exact", head: true }).eq("entreprise_id", e.id).eq("statut", "envoye").gte("created_at", new Date(Date.now() - 864e5).toISOString());
    if ((nb.count ?? 0) >= LIMITE_JOUR) continue;
    const n = trouves.length, liste = trouves.slice(0, MAX_ALERTE).map((m) => "• " + (m.type === "prive" ? "[Annonce privée] " : "") + m.titre +
      "\n   " + [m.acheteur, m.commune || TERR[m.territoire], m.date_limite ? "limite le " + dFr(m.date_limite) : "", m.montant_estime ? (m.type === "prive" ? "budget " : "") + eur(m.montant_estime) : ""].filter(Boolean).join(" · ")).join("\n\n");
    const sujet = prives ? "🔔 " + n + " nouvelle" + (n > 1 ? "s" : "") + " annonce" + (n > 1 ? "s" : "") + " de travaux pour vos alertes"
      : "🔔 " + n + " nouveau" + (n > 1 ? "x" : "") + " marché" + (n > 1 ? "s" : "") + " pour vos alertes";
    const texte = "Bonjour,\n\n" + (prives ? (n > 1 ? "Voici les " + n + " nouvelles annonces" : "Voici la nouvelle annonce") : n > 1 ? "Voici les " + n + " nouveaux marchés" : "Voici le nouveau marché") + " qui correspond" + (n > 1 ? "ent" : "") + " à vos alertes :\n\n" + liste +
      (n > MAX_ALERTE ? "\n\n… et " + (n - MAX_ALERTE) + " autre" + (n - MAX_ALERTE > 1 ? "s" : "") + " dans Kazdom." : "") +
      "\n\nVoir les " + (prives ? "annonces" : "marchés") + " dans Kazdom : https://kazdom.fr/#marches\n\n" +
      (prives ? "Pour répondre, touchez « Je suis intéressé » sur l’annonce." : "Important : consultez toujours l’avis officiel avant de répondre à un marché public.") + "\n\nL’équipe Kazdom";
    const err = await envoyer({ nom: "Kazdom", to: a, sujet, texte, pied: "Vous recevez cet e-mail car vous avez créé des alertes de marchés. Pour ne plus le recevoir : Kazdom › Marchés › Mes alertes." });
    await noter(e.id, null, a, sujet, "alerte", err);
    if (err) { bilan.erreurs++; continue; }
    await admin.from("entreprises").update({ alertes_vu_le: maintenant }).eq("id", e.id);
    bilan.envois++;
  }
  return { ok: true, ...bilan };
}

async function interet(marche: string, ent: string) {
  const i = await admin.from("marches_interets").select("notifie_le").eq("marche_id", marche).eq("entreprise_id", ent).maybeSingle();
  if (!i.data || i.data.notifie_le) return { ok: true, rien: true };
  await admin.from("marches_interets").update({ notifie_le: new Date().toISOString() }).eq("marche_id", marche).eq("entreprise_id", ent);
  const [m, e] = await Promise.all([
    admin.from("marches").select("titre,publie_par,entreprise_id,type").eq("id", marche).maybeSingle(),
    admin.from("entreprises").select("nom").eq("id", ent).maybeSingle(),
  ]);
  if (!m.data || m.data.type !== "prive" || !m.data.publie_par) return { ok: true, rien: true };
  let a = await adresseAuteur(m.data);
  if (!RX.test(a)) return { ok: true, rien: true };
  const qui = nomPropre(e.data?.nom) || "Une entreprise";
  const sujet = "👷 " + qui + " est intéressée par votre annonce";
  const texte = "Bonjour,\n\n" + qui + " est intéressée par votre annonce « " + m.data.titre + " » et vous a laissé ses coordonnées.\n\nPour les voir, ouvrez Kazdom › Mes annonces : https://kazdom.fr/#annonces\n\nVous choisissez librement qui vous rappelez. Kazdom ne transmet jamais vos coordonnées aux entreprises.\n\nL’équipe Kazdom";
  const err = await envoyer({ nom: "Kazdom", to: a, sujet, texte, pied: "Vous recevez cet e-mail car vous avez publié une annonce de travaux sur Kazdom." });
  // Historique seulement pour une annonce d'entreprise (celui d'un particulier n'a pas d'entreprise)
  if (m.data.entreprise_id) await noter(m.data.entreprise_id, null, a, sujet, "notification", err);
  return { ok: !err };
}

async function message(id: string) {
  const g = await admin.from("messages_annonces").select("id,marche_id,entreprise_id,de,texte,devis_code,devis_numero,devis_ttc,facture_numero,facture_net,iban").eq("id", id).maybeSingle();
  if (!g.data) return { ok: true, rien: true };
  const x = g.data as any, cote = x.de === "entreprise" ? "auteur" : "entreprise";
  const [i, m, e] = await Promise.all([
    admin.from("marches_interets").select("notif_auteur_le,notif_entreprise_le").eq("marche_id", x.marche_id).eq("entreprise_id", x.entreprise_id).maybeSingle(),
    admin.from("marches").select("titre,publie_par,entreprise_id").eq("id", x.marche_id).maybeSingle(),
    admin.from("entreprises").select("nom,email").eq("id", x.entreprise_id).maybeSingle(),
  ]);
  if (!i.data || !m.data || !e.data) return { ok: true, rien: true };
  const der = (i.data as any)["notif_" + cote + "_le"];
  if (der && Date.parse(der) > Date.now() - 3600e3 && !x.devis_code && !x.facture_numero) return { ok: true, rien: true, attente: true };
  let a = "";
  if (cote === "auteur") {
    if (!m.data.publie_par) return { ok: true, rien: true };
    a = await adresseAuteur(m.data);
  } else a = await adresseEntreprise(x.entreprise_id, e.data.email);
  await admin.from("marches_interets").update({ ["notif_" + cote + "_le"]: new Date().toISOString() }).eq("marche_id", x.marche_id).eq("entreprise_id", x.entreprise_id);
  if (!a) return { ok: true, rien: true };
  let qui = "l’auteur de l’annonce";
  if (cote === "auteur") qui = nomPropre(e.data.nom) || "Une entreprise";
  else if (m.data.entreprise_id) { const ea = await admin.from("entreprises").select("nom").eq("id", m.data.entreprise_id).maybeSingle(); qui = nomPropre(ea.data?.nom) || qui; }
  const lien = cote === "auteur" ? "https://kazdom.fr/#annonces" : "https://kazdom.fr/#marches";
  const titre = nomPropre(m.data.titre);
  let sujet: string, texte: string;
  if (x.facture_numero) {
    sujet = "🧾 Facture de " + qui + " pour « " + titre + " »";
    texte = "Bonjour,\n\n" + qui + " vous a envoyé la facture n° " + x.facture_numero + " (net à payer : " + eur(x.facture_net) + ") pour votre annonce « " + m.data.titre + " ».\n\n" +
      (x.iban ? "Ses coordonnées pour payer par virement sont dans la conversation." : "Demandez-lui ses coordonnées de paiement dans la conversation.") +
      "\n\nVoir la facture : " + lien + "\n\nL’équipe Kazdom";
  } else if (x.devis_code) {
    sujet = "📄 Devis de " + qui + " pour « " + titre + " »";
    texte = "Bonjour,\n\n" + qui + " vous a envoyé le devis n° " + x.devis_numero + " (" + eur(x.devis_ttc) + " TTC) pour votre annonce « " + m.data.titre + " ».\n\nLire et signer le devis en ligne : https://kazdom.fr/?signer=" + x.devis_code +
      "\n\nVous pouvez aussi lui répondre dans la conversation : " + lien + "\n\nL’équipe Kazdom";
  } else {
    sujet = "💬 Nouveau message " + (cote === "auteur" ? "de " + qui : "au sujet de « " + titre + " »");
    const extrait = String(x.texte ?? "").slice(0, 400);
    texte = "Bonjour,\n\nVous avez un nouveau message " + (cote === "auteur" ? "de " + qui + " " : "") + "au sujet de l’annonce « " + m.data.titre + " » :\n\n« " + extrait + (String(x.texte ?? "").length > 400 ? "…" : "") + " »\n\nRépondre dans Kazdom : " + lien + "\n\nL’équipe Kazdom";
  }
  const err = await envoyer({ nom: "Kazdom", to: a, sujet, texte, pied: "Vous recevez cet e-mail car une conversation est ouverte sur Kazdom. Les e-mails sont envoyés au plus une fois par heure et par conversation." });
  // Historique seulement quand le destinataire est l'entreprise (jamais l'adresse d'un particulier dans l'historique d'une entreprise)
  if (cote === "entreprise") await noter(x.entreprise_id, null, a, sujet, "notification", err);
  return { ok: !err };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ erreur: "methode" }, 405);
  try {
    const cle = await admin.rpc("cle_emails_auto");
    if (!cle.data || req.headers.get("x-cle") !== cle.data) return json({ erreur: "cle" }, 401);
    const b = await req.json();
    if (b.type === "signature" && b.id) return json(await signature(String(b.id)));
    if (b.type === "relances") return json(await relances());
    if (b.type === "alertes") return json(await alertesMarches(b.entreprise_id ? String(b.entreprise_id) : undefined));
    if (b.type === "message" && b.id) return json(await message(String(b.id)));
    if (b.type === "interet" && b.marche_id && b.entreprise_id) return json(await interet(String(b.marche_id), String(b.entreprise_id)));
    return json({ erreur: "type" }, 400);
  } catch (e) { console.error(e); return json({ erreur: "serveur" }, 500); }
});
