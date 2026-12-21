// « Plus de détails » de l'éditeur (demandes de l'utilisateur, 21/12/2026).
// 1. Durée des travaux d'un devis (choix de l'utilisateur, 21/12/2026 : PAS de date de début, inconnue au moment du devis) :
//    nombre (#trav_n) + unité (#trav_u : jours, semaines, mois, ans). Texte enregistré dans `periode_travaux` (#trav) :
//    « durée 2 mois ». Un ancien texte qui ne se relit pas (dont « début le … ») reste affiché dans #trav (modifiable) ;
//    sur une facture, #trav reste libre (« Date d'exécution des travaux »).
// 2. Déchets de chantier : case « Pas de déchets » (#dch_sans) toujours visible à côté du bouton « ♻️ Remplir ▾ » / « ▴ Replier »
//    (#dch_o) ; « ▴ Replier les déchets » (#dch_x) en bas. `DCHO` : null = ouvert seulement si une case est remplie,
//    vrai / faux = choix à la main (remis à null par « Nouveau document » et chargerDoc).
var DCHO = null;
var TRAV_U = { j: ["jour", "jours"], s: ["semaine", "semaines"], m: ["mois", "mois"], a: ["an", "ans"] };
function texteTravaux() {
  var n = $("trav_n").value.trim(), u = TRAV_U[$("trav_u").value] || TRAV_U.m;
  return n && +n > 0 ? "durée " + n + " " + (+n > 1 ? u[1] : u[0]) : "";
}
function lireTravaux(t) {
  var m = /^(?:durée (\d+) (jours?|semaines?|mois|ans?))?$/i.exec((t || "").trim());
  if (!m) return null;
  var u = /^j/i.test(m[2] || "") ? "j" : /^s/i.test(m[2] || "") ? "s" : /^a/i.test(m[2] || "") ? "a" : "m";
  return { n: m[1] || "", u: u };
}
function majDetails(f) {
  // Début et durée
  var t = $("trav").value, lu = lireTravaux(t);
  if (t.trim() != texteTravaux() && lu) { $("trav_n").value = lu.n; $("trav_u").value = lu.u }
  $("trav_l").htmlFor = f || !lu ? "trav" : "trav_n";
  $("trav_w").hidden = !!f;
  $("trav").hidden = !f && !!lu;
  // Déchets : « Pas de déchets » coché = rien à déplier ; sinon ouvert à la main (DCHO vrai), replié à la main (faux),
  // ou tout seul s'il y a déjà quelque chose d'écrit (DCHO null)
  var sans = $("dch_sans").checked;
  var rempli = ["dch_q", "dch_tri", "dch_col", "dch_cout"].some(function (i) { return $(i).value.trim() !== "" });
  var o = !sans && (DCHO === null ? rempli : DCHO);
  $("dch_in").hidden = !o; $("dch_o").hidden = sans; $("dch_o").setAttribute("aria-expanded", String(o));
  $("dch_o").textContent = o ? "▴ Replier" : "♻️ Remplir ▾";
}
["trav_n", "trav_u"].forEach(function (i) {
  ["input", "change"].forEach(function (n) { $(i).addEventListener(n, function () { $("trav").value = texteTravaux() }) });
});
function basculerDechets(o) { DCHO = o; majDetails(/^Facture/.test($("type").value)); if (o) $("dch_q").focus(); else $("dech_c").scrollIntoView({ block: "nearest" }) }
$("dch_o").onclick = function () { basculerDechets($("dch_in").hidden) };
$("dch_x").onclick = function () { basculerDechets(false) };
try { majDetails(/^Facture/.test($("type").value)) } catch (x) {}

// Chantier : propose les chantiers déjà créés (demande de l'utilisateur, 21/12/2026).
// Un nom nouveau reste possible : le chantier est créé à l'enregistrement.
function sansAcc(t) { return String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim() }
function chantiersConnus() {
  var vus = {}, r = [];
  function aj(nom, cli) { var k = sansAcc(nom); if (!k || vus[k]) return; vus[k] = 1; r.push({ nom: String(nom).trim(), cli: cli || "" }) }
  if (typeof OPS != "undefined" && OPS && OPS.ch && OPS.ch.length) OPS.ch.forEach(function (c) { aj(c.nom, c.clients && c.clients.nom) });
  else if (typeof getD == "function") getD().slice().reverse().forEach(function (d) { aj(d.cha, d.cli) });
  return r;
}
function majChantiersL() {
  var b = $("cha_l"), q = sansAcc($("cha").value), cli = sansAcc($("cli").value), tous = chantiersConnus();
  if (document.activeElement != $("cha") || !tous.length) { b.hidden = true; return }
  var l = tous.filter(function (c) { return !q || q.split(/\s+/).every(function (m) { return sansAcc(c.nom + " " + c.cli).indexOf(m) > -1 }) });
  // Ceux du client choisi d'abord
  l.sort(function (a, c) { return (sansAcc(c.cli) == cli && cli ? 1 : 0) - (sansAcc(a.cli) == cli && cli ? 1 : 0) });
  var exact = tous.some(function (c) { return sansAcc(c.nom) == q });
  if (exact && l.length == 1) { b.hidden = true; return }
  b.innerHTML = '<p class="cha-t">' + (l.length ? "Chantiers déjà créés" : "Nouveau chantier : il sera créé à l’enregistrement") + '</p>'
    + l.slice(0, 8).map(function (c) { return '<button type="button" data-chn="' + esc(c.nom) + '">🏗️ ' + esc(c.nom) + (c.cli ? ' <small>' + esc(c.cli) + '</small>' : '') + '</button>' }).join("");
  b.hidden = false;
}
$("cha").addEventListener("focus", majChantiersL);
$("cha").addEventListener("input", majChantiersL);
$("cha").addEventListener("blur", function () { setTimeout(function () { if (document.activeElement != $("cha")) $("cha_l").hidden = true }, 200) });
$("cha").addEventListener("keydown", function (e) { if (e.key == "Escape") $("cha_l").hidden = true });
$("cha_l").addEventListener("pointerdown", function (e) { e.preventDefault() });
$("cha_l").addEventListener("click", function (e) {
  var x = e.target.closest("[data-chn]"); if (!x) return;
  $("cha").value = x.dataset.chn; $("cha_l").hidden = true; $("cha").blur();
  $("cha").dispatchEvent(new Event("input", { bubbles: true }));
});
