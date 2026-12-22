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

// Fiche du chantier (demande de l'utilisateur, 21/12/2026) : une fois connecté, le chantier se choisit
// dans une liste (chantiers déjà créés + « + Nouveau chantier ») ; la fiche donne le nom, l'adresse
// (rue, code postal, commune) et le département, qui remplace la case « Territoire » (et règle la TVA).
var DEPTS = ["Martinique", "Guadeloupe", "Guyane", "Saint-Martin"], CHSIG = "", CHX = null;
function chEnLigne() { return typeof clientsEnLigne == "function" && clientsEnLigne() && typeof OPS != "undefined" && OPS && !!OPS.ok }
function lesCh() { return (typeof OPS != "undefined" && OPS && OPS.ch) || [] }
function trouverCh(nom) { var k = sansAcc(nom); return k ? lesCh().filter(function (c) { return sansAcc(c.nom) == k })[0] || null : null }
function adrCh(c) { return c ? [c.adresse, ((c.code_postal || "") + " " + (c.commune || "")).trim()].filter(Boolean).join(", ") : "" }
function chAdr() { var a = adrCh(trouverCh($("cha").value)); return a ? "<br>" + esc(a) : "" }
function deptCP(cp) { cp = String(cp || ""); return /^97150/.test(cp) ? 3 : /^971/.test(cp) ? 1 : /^972/.test(cp) ? 0 : /^973/.test(cp) ? 2 : -1 }
function rendreCh() {
  var on = chEnLigne(), nom = $("cha").value.trim(), c = trouverCh(nom);
  $("cha_sw").hidden = !on; $("cha").hidden = on; $("terr_w").hidden = on; $("cha_lb").htmlFor = on ? "cha_s" : "cha";
  if (!on) { $("cha_r").hidden = true; return }
  var sig = lesCh().map(function (x) { return x.id + x.nom + (x.commune || "") }).join("|") + "#" + (!c && nom ? nom : "");
  if (sig != CHSIG) {
    CHSIG = sig;
    $("cha_s").innerHTML = '<option value="">Choisir un chantier…</option>'
      + lesCh().map(function (x) { return '<option value="' + x.id + '">' + esc(x.nom) + (x.commune ? " — " + esc(x.commune) : "") + '</option>' }).join("")
      + (!c && nom ? '<option value="x">' + esc(nom) + ' (sans fiche)</option>' : "")
      + '<option value="new">+ Nouveau chantier</option>';
  }
  var val = c ? c.id : nom ? "x" : "";
  // « + Nouveau chantier » reste choisi le temps d'ouvrir puis remplir la fiche (l'événement input arrive avant change)
  if ($("cha_s").value != val && $("cha_s").value != "new") $("cha_s").value = val;
  var r = $("cha_r");
  if (!$("cha_nf").hidden) r.hidden = true;
  else if (c) { var a = adrCh(c); r.innerHTML = (a ? esc(a) + " · " : "") + (c.territoire ? esc(DEPTS[TERR.indexOf(c.territoire)] || "") + " — " : "") + '<a href="#" data-chm="' + c.id + '">modifier la fiche</a>'; r.hidden = false }
  else if (nom) { r.innerHTML = 'Chantier sans fiche — <a href="#" data-chm="x">créer sa fiche</a>'; r.hidden = false }
  else r.hidden = true;
}
function formCh(c) {
  var d = c && c.territoire ? TERR.indexOf(c.territoire) : $("terr").selectedIndex;
  return '<p class="note">' + (c && c.id ? "Fiche du chantier" : "Nouveau chantier") + '</p>'
    + '<label for="ch_n">Nom du chantier</label><input id="ch_n" maxlength="120" placeholder="Ex. : Villa Durand" value="' + esc((c && c.nom) || "") + '">'
    + '<label for="ch_a">Adresse du chantier</label><input id="ch_a" maxlength="200" placeholder="N° et rue, lieu-dit" value="' + esc((c && c.adresse) || "") + '">'
    + '<div class="row"><div><label for="ch_cp">Code postal</label><input id="ch_cp" inputmode="numeric" maxlength="5" placeholder="97200" value="' + esc((c && c.code_postal) || "") + '"></div>'
    + '<div><label for="ch_v">Commune</label><input id="ch_v" maxlength="80" placeholder="Fort-de-France" value="' + esc((c && c.commune) || "") + '"></div></div>'
    + '<label for="ch_d">Département</label><select id="ch_d">' + DEPTS.map(function (x, i) { return '<option value="' + i + '"' + (i == d ? " selected" : "") + '>' + x + '</option>' }).join("") + '</select>'
    + '<p class="note err" id="ch_m" role="alert" hidden></p>'
    + '<div class="row"><button type="button" class="btn sm" data-chf="ok">Enregistrer</button><button type="button" class="btn o sm" data-chf="annul">Annuler</button></div>';
}
function ouvrirFormCh(c) { CHX = c; $("cha_nf").innerHTML = formCh(c); $("cha_nf").hidden = false; $("ch_n").focus() }
function fermerFormCh() { CHX = null; $("cha_nf").hidden = true; $("cha_nf").innerHTML = ""; $("cha_s").value = ""; rendreCh() }
function choisirCh(c) {
  $("cha").value = c ? c.nom : "";
  if (c && c.territoire && !LK) { $("terr").selectedIndex = TERR.indexOf(c.territoire); $("tva").value = $("terr").value }
  CHSIG = ""; rendreCh(); $("cha").dispatchEvent(new Event("input", { bubbles: true }));
}
async function enregistrerCh() {
  var m = $("ch_m"), nom = $("ch_n").value.trim(), cp = $("ch_cp").value.trim(), dup = trouverCh(nom);
  function err(t, f) { m.textContent = t; m.hidden = false; if (f) $(f).focus() }
  if (!nom) return err("Indiquez le nom du chantier", "ch_n");
  if (cp && !/^\d{5}$/.test(cp)) return err("Le code postal a 5 chiffres", "ch_cp");
  if (dup && (!CHX || dup.id != CHX.id)) return err("Ce chantier existe déjà : choisissez-le dans la liste", "ch_n");
  var o = { nom: nom, adresse: $("ch_a").value.trim() || null, code_postal: cp || null, commune: $("ch_v").value.trim() || null, territoire: TERR[+$("ch_d").value] };
  var b = $("cha_nf").querySelector('[data-chf="ok"]'); b.disabled = true;
  var r;
  if (CHX && CHX.id) r = await SB.from("chantiers").update(o).eq("id", CHX.id).select("id").single();
  else { var cl = typeof CLIENTS != "undefined" && CLIENTS.filter(function (x) { return x.nom == $("cli").value.trim() })[0]; r = await SB.from("chantiers").insert(Object.assign({ entreprise_id: E.id, client_id: cl ? cl.id : null }, o)).select("id").single() }
  b.disabled = false;
  if (r.error) return err("Enregistrement impossible : " + r.error.message);
  var ancien = CHX && CHX.nom;
  var q = await SB.from("chantiers").select("id,nom,adresse,code_postal,commune,territoire,client_id,created_at,clients(nom)").eq("entreprise_id", E.id).order("created_at", { ascending: false });
  if (q.data) OPS.ch = q.data;
  var c = lesCh().filter(function (x) { return x.id == r.data.id })[0];
  fermerFormCh();
  if (!ancien || sansAcc(ancien) == sansAcc($("cha").value) || !$("cha").value.trim()) choisirCh(c);
}
// « input » arrive avant « change » (et avant le redessin de la page) : on réagit au premier des deux
function choixChS() {
  var v = $("cha_s").value, c = lesCh().filter(function (x) { return x.id == v })[0] || null;
  if (v == "new") { if ($("cha_nf").hidden || CHX) ouvrirFormCh(null); return }
  if (v == "x" || (c ? c.nom : "") == $("cha").value.trim() && $("cha_nf").hidden) return;
  if (!$("cha_nf").hidden) { CHX = null; $("cha_nf").hidden = true; $("cha_nf").innerHTML = "" }
  choisirCh(c);
}
$("cha_s").addEventListener("input", choixChS);
$("cha_s").addEventListener("change", choixChS);
$("cha_r").addEventListener("click", function (e) {
  var a = e.target.closest("[data-chm]"); if (!a) return; e.preventDefault();
  var c = a.dataset.chm == "x" ? { nom: $("cha").value.trim() } : lesCh().filter(function (x) { return x.id == a.dataset.chm })[0];
  ouvrirFormCh(c);
});
$("cha_nf").addEventListener("click", function (e) {
  var b = e.target.closest("[data-chf]"); if (!b) return;
  if (b.dataset.chf == "annul") fermerFormCh(); else enregistrerCh();
});
$("cha_nf").addEventListener("input", function (e) { if ($("ch_m")) $("ch_m").hidden = true; if (e.target.id == "ch_cp") { var d = deptCP(e.target.value); if (d > -1 && e.target.value.length == 5) $("ch_d").value = String(d) } e.stopPropagation() });
$("cha_nf").addEventListener("change", function (e) { e.stopPropagation() });
(function () { var m = majDetails; majDetails = function (f) { m(f); try { rendreCh() } catch (x) {} } })();
try { rendreCh() } catch (x) {}
(function () { var d0 = docs; docs = async function () { var r = await d0.apply(this, arguments); try { CHSIG = ""; rendreCh() } catch (x) {} return r } })();
// « Mon entreprise » rangé en sections (22/12/2026, demande de l'utilisateur) : encart « À compléter » en haut
function majEntMq(){var b=$("e_mq");if(!b)return;var m=[["e_siret","SIRET"],["e_forme","forme juridique et capital"],["e_rcs","RCS ou Répertoire des métiers"],["e_adr","adresse"],["e_tel","téléphone"],["e_mail","e-mail"],["e_ass","assurance décennale"],["e_zone","zone couverte"]].filter(function(x){return!$(x[0]).value.trim()}).map(function(x){return x[1]});
 b.hidden=!m.length||!S||(typeof ROLE!="undefined"&&ROLE=="membre");b.innerHTML=m.length?"<b>À compléter :</b> "+esc(m.join(", "))+".":""}
document.addEventListener("input",function(e){if(e.target.closest&&e.target.closest(".ent"))majEntMq()});
(function(){var o=new MutationObserver(function(){if(!document.querySelector('.ent').classList.contains("es-off"))majEntMq()});var c=document.querySelector(".ent");if(c)o.observe(c,{attributes:true,attributeFilter:["class"]})})();
setTimeout(majEntMq,0);
// IBAN et BIC de « Mon entreprise » : message si la saisie n'est pas valable (elle n'est alors pas enregistrée)
(function(){function majRib(){var m=$("e_iban_m");if(!m)return;var i=$("e_iban").value,b=$("e_bic").value,t=[];
 if(ibanNorm(i)&&!ibanOk(i))t.push("IBAN incomplet ou erroné : vérifiez-le (il n’est pas enregistré tant qu’il n’est pas valable).");
 if(ibanNorm(b)&&!bicOk(b))t.push("BIC erroné : 8 ou 11 lettres et chiffres.");m.textContent=t.join(" ");m.classList.toggle("err",!!t.length)}
 ["e_iban","e_bic"].forEach(function(k){var x=$(k);if(x){x.addEventListener("input",majRib);x.addEventListener("blur",function(){if(k=="e_iban"&&ibanOk(x.value))x.value=ibanJoli(x.value);majRib()})}})})();
