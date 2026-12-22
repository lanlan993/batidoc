// Kazdom — suivi des paiements et relances des factures émises.
// Vue `suivi_factures` (base) : net à payer (acompte déjà versé, acomptes déduits, retenue de garantie et avoirs enlevés),
// payé, reste, échéance, relances. Paiements partiels possibles (table `paiements`) ; facture « payée » quand le reste est à 0.
// Relances en 3 niveaux (rappel, relance, mise en demeure) envoyées par l'entreprise elle-même (e-mail, WhatsApp, SMS),
// enregistrées dans `relances`. Dossier « À encaisser » dans « Mes documents » (#paie, affiché quand le dossier est ouvert ; choix de l’utilisateur, 21/12/2026).
var MODES={virement:"Virement",cheque:"Chèque",especes:"Espèces",carte:"Carte bancaire",autre:"Autre"},PSV=null,SUIVI={};
function aujourdhui(){return new Date().toLocaleDateString("en-CA")}
function dFr(d){return d?new Date(String(d).slice(0,10)+"T12:00:00").toLocaleDateString("fr-FR"):""}
function joursRetard(s){if(!(s.reste>0.005)||!s.echeance)return 0;var n=Math.floor((new Date(aujourdhui()+"T12:00:00")-new Date(s.echeance+"T12:00:00"))/864e5);return n>0?n:0}
function etatPaiement(s){if(!(s.reste>0.005))return{c:"ok",t:"✅ Payée"};var r=joursRetard(s);return r?{c:"retard",t:"⏰ En retard de "+r+" jour"+(r>1?"s":"")}:{c:"att",t:"À payer avant le "+dFr(s.echeance)}}
function nombres(s){["total_ttc","retenue","net","paye","reste","retenue_reste"].forEach(function(k){s[k]=+s[k]||0});return s}
var NIV={1:"Rappel amical",2:"Relance ferme",3:"Mise en demeure"};
function texteRelance(s,n){var ent=(E&&E.nom)||"",pro=!!s.client_siren,mt=eur(s.reste),ref="la facture n° "+s.numero+" du "+dFr(s.date_emission);
 var deb="Bonjour"+(s.client_nom?" "+s.client_nom:"")+",\n\n",fin="\n\nCordialement,\n"+ent;
 var pen=pro?" Nous vous rappelons que des pénalités de retard au taux de trois fois le taux d’intérêt légal, ainsi qu’une indemnité forfaitaire de 40 € pour frais de recouvrement, sont dues en cas de retard (articles L441-10 et D441-5 du Code de commerce).":"";
 if(n==1)return deb+"Sauf erreur de notre part, "+ref+" reste à régler : "+mt+" (échéance le "+dFr(s.echeance)+"). Pourriez-vous procéder au paiement ? Si c’est déjà fait, merci de ne pas tenir compte de ce message."+fin;
 if(n==2)return deb+"Malgré notre précédent rappel, "+ref+" reste impayée : "+mt+", échue depuis le "+dFr(s.echeance)+". Merci de la régler sous 8 jours."+pen+fin;
 return deb+"Objet : mise en demeure de payer\n\nMalgré nos relances, "+ref+" reste impayée. Par la présente, nous vous mettons en demeure de nous régler la somme de "+mt+" dans un délai de 8 jours à compter de la réception de ce message."+pen+" À défaut de paiement dans ce délai, nous engagerons une procédure de recouvrement."+fin}
async function paiementFacture(f){var b=$("dv_pay");PSV=null;b.hidden=true;b.innerHTML="";if(!f||f.type!="facture"||f.statut=="brouillon")return;
 var q=await Promise.all([SB.from("suivi_factures").select("*").eq("id",f.id).single(),SB.from("paiements").select("id,montant,date_paiement,mode").eq("document_id",f.id).eq("objet","facture").order("date_paiement"),SB.from("relances").select("niveau,canal,created_at,auto").eq("document_id",f.id).order("created_at")]);
 if(DVF!==f||!q[0].data)return;var s=nombres(q[0].data),ps=q[1].data||[],rs=q[2].data||[],et=etatPaiement(s),n=Math.min(3,s.nb_relances+1);PSV=s;
 var h='<h3>Paiement</h3><p class="pay-e '+et.c+'">'+et.t+'</p><div class="sv-l"><div><span>Net à payer</span><b>'+eur(s.net)+'</b></div><div><span>Déjà payé</span><b>'+eur(s.paye)+'</b></div><div><span>Reste à payer</span><b>'+eur(Math.max(0,s.reste))+'</b></div></div>';
 if(s.retenue)h+='<p class="note">Retenue de garantie de '+eur(s.retenue)+(s.retenue_reste>0.005?' : à réclamer '+(s.liberation?'à partir du '+dFr(s.liberation):'un an après la réception des travaux')+', depuis le devis (cadre « Retenue de garantie »).':' : reçue ✅')+'</p>';
 if(ps.length)h+='<ul class="sv-f">'+ps.map(function(p){return'<li>'+dFr(p.date_paiement)+' · '+esc(MODES[p.mode]||p.mode)+' · <b>'+eur(+p.montant)+'</b> <button class="x" type="button" data-pd="'+p.id+'" aria-label="Supprimer ce paiement">×</button></li>'}).join("")+'</ul>';
 if(s.reste>0.005){h+='<div class="row pay-f"><div><label for="py_m">Montant reçu (€)</label><input id="py_m" type="number" min="0.01" step="0.01" value="'+s.reste.toFixed(2)+'"></div><div><label for="py_d">Date</label><input id="py_d" type="date" value="'+aujourdhui()+'"></div><div><label for="py_mo">Moyen</label><select id="py_mo">'+Object.keys(MODES).map(function(k){return'<option value="'+k+'">'+MODES[k]+'</option>'}).join("")+'</select></div></div><button class="btn sm" type="button" data-py="ok">Enregistrer le paiement</button>';
  h+='<h3 class="pay-r">Relancer le client</h3><p class="note">'+(rs.length?"Relances déjà faites : "+rs.length+" (dernière le "+dFr(rs[rs.length-1].created_at)+(rs[rs.length-1].auto?", envoyée automatiquement":"")+").":"Aucune relance pour l’instant.")+(E&&E.relances_auto?" Relances automatiques activées : rappel à J+7, relance à J+15"+(s.client_email?".":" — ajoutez l’e-mail du client pour qu’elles partent."):"")+'</p>'
   +'<label for="py_n">Type de relance</label><select id="py_n">'+[1,2,3].map(function(k){return'<option value="'+k+'"'+(k==n?" selected":"")+'>'+NIV[k]+'</option>'}).join("")+'</select>'
   +'<div class="row sg-b"><button class="btn o sm" type="button" data-py="mail">E-mail</button><button class="btn o sm" type="button" data-py="wa">WhatsApp</button><button class="btn o sm" type="button" data-py="sms">SMS</button><button class="btn o sm" type="button" data-py="copie">Copier le texte</button></div>'
   +'<p class="note" id="py_n3"'+(n==3?'':' hidden')+'>Pour une mise en demeure, un envoi en lettre recommandée avec accusé de réception est conseillé : copiez le texte pour l’imprimer.</p>'}
 b.innerHTML=h+'<p class="note" id="py_msg" role="status"></p>';b.hidden=false}
$("dv_pay").onchange=function(e){if(e.target.id=="py_n")$("py_n3").hidden=e.target.value!="3"};
$("dv_pay").onclick=async function(e){var k=e.target.dataset.py,pd=e.target.dataset.pd,f=DVF,s=PSV;if(!f||!s)return;var m=function(t){$("py_msg").textContent=t};
 if(pd){if(!confirm("Supprimer ce paiement ?"))return;await SB.from("paiements").delete().eq("id",pd);await apresPaiement(f);return}
 if(k=="ok"){var mt=Math.round((+$("py_m").value||0)*100)/100;if(!(mt>0)){m("Indiquez le montant reçu.");return}
  e.target.disabled=true;var r=await SB.from("paiements").insert({document_id:f.id,entreprise_id:f.entreprise_id,montant:mt,date_paiement:$("py_d").value||aujourdhui(),mode:$("py_mo").value});
  if(r.error){e.target.disabled=false;m(/paiement_trop_eleve/.test(r.error.message)?"Ce montant dépasse le reste à payer ("+eur(s.reste)+").":/abonnement|policy/.test(r.error.message)?"Abonnement requis.":"Le paiement n’a pas pu être enregistré.");return}
  await apresPaiement(f);$("py_msg").textContent="Paiement enregistré.";return}
 if(!k)return;var n=+$("py_n").value||1,t=texteRelance(s,n),sujet=(n==3?"Mise en demeure — ":n==2?"Relance — ":"Rappel — ")+"facture "+s.numero+((E&&E.nom)?" — "+E.nom:"");
 // E-mail : envoyé par Kazdom (fenêtre composerEmail, facture PDF jointe), la relance est notée après l'envoi
 if(k=="mail"){var noter=async function(){var r3=await SB.from("relances").insert({document_id:f.id,entreprise_id:f.entreprise_id,niveau:n,canal:"mail"});await paiementFacture(f);return!r3.error};
  composerEmail({doc:f.id,to:s.client_email||"",sujet:sujet,texte:t,titre:NIV[n]+" par e-mail",pdf:true,
   ok:async function(a,cp){garderEmailClient(f.client_id,a);var ok=await noter();$("py_msg").textContent="✅ "+NIV[n]+" envoyé à "+a+(cp?" (copie envoyée)":"")+"."+(ok?" Relance enregistrée.":"")},
   autre:async function(a,s2,t2){ouvrirLien("mailto:"+encodeURIComponent(a)+"?subject="+encodeURIComponent(s2)+"&body="+encodeURIComponent(t2),false);await noter();$("py_msg").textContent="Message prêt. Relance enregistrée."}});return}
 var r2=await SB.from("relances").insert({document_id:f.id,entreprise_id:f.entreprise_id,niveau:n,canal:k});if(r2.error){m("La relance n’a pas pu être enregistrée.");return}
 if(k=="wa")ouvrirLien("https://wa.me/"+telWa(s.client_tel)+"?text="+encodeURIComponent(t),true);
 if(k=="sms")ouvrirLien("sms:"+String(s.client_tel||"").replace(/\s/g,"")+"?body="+encodeURIComponent(t),false);
 if(k=="copie"){try{await navigator.clipboard.writeText(t)}catch(x){prompt("Copiez ce texte :",t)}}
 await paiementFacture(f);$("py_msg").textContent=k=="copie"?"Texte copié. Relance enregistrée.":"Message prêt. Relance enregistrée."};
async function apresPaiement(f){await paiementFacture(f);await docs();document.querySelectorAll("#dl .item").forEach(function(x){var d=DOCS[+x.dataset.i];x.classList.toggle("sel",!!d&&d.id==f.id)})}
// Carte « À encaisser » et pastilles dans la liste des documents (rangée en dossiers : data-i = place dans DOCS)
function pastillesPaiement(){document.querySelectorAll("#dl .item").forEach(function(x){var d=DOCS[+x.dataset.i],s=d&&SUIVI[d.id],sm=x.querySelector("small"),old=x.querySelector(".pay-t");if(old)old.remove();if(!s||!sm)return;var et=etatPaiement(s);sm.insertAdjacentHTML("beforeend",' <span class="pay-t '+et.c+'">'+(et.c=="ok"?"payée":et.c=="retard"?"en retard":"à payer")+'</span>')})}
async function resumePaiements(){var c=$("paie");if(!E||!c)return;var r=await SB.from("suivi_factures").select("id,numero,reste,echeance,client_nom,type_facture,situation_numero,retenue_reste,liberation,devis_origine").eq("entreprise_id",E.id).order("echeance");
 var l=(r.data||[]).map(nombres);SUIVI={};l.forEach(function(s){SUIVI[s.id]=s});
 pastillesPaiement();
 if(!l.length){PAIE={n:0,tot:0,ret:0,lib:0,vide:true};c.innerHTML='<p class="note">Aucune facture émise pour l’instant.</p>';majDossierPaie();return}
 var RT={};l.forEach(function(s){if(s.retenue_reste>0.005&&s.devis_origine){var g=RT[s.devis_origine]||(RT[s.devis_origine]={id:s.devis_origine,m:0,lib:s.liberation,cli:s.client_nom});g.m=rd(g.m+s.retenue_reste)}});
 var rts=Object.keys(RT).map(function(k){return RT[k]}),totRT=rts.reduce(function(a,g){return rd(a+g.m)},0),libs=rts.filter(function(g){return g.lib&&g.lib<=aujourdhui()});
 var hRT=rts.length?'<div class="sv-l rgl-t"><div><span>Retenues de garantie à récupérer ('+rts.length+' chantier'+(rts.length>1?"s":"")+')</span><b>'+eur(totRT)+'</b></div></div>'
  +libs.map(function(g){var d=DOCS.find(function(x){return x.id==g.id});return'<div class="item"><span>🔔 Retenue libérable'+(d?' · devis '+esc(d.numero):'')+'<br><small>'+esc(g.cli||"Sans client")+' · '+eur(g.m)+' · depuis le '+dFr(g.lib)+'</small></span><button class="chip" type="button" data-pv="'+g.id+'">Voir</button></div>'}).join(""):'';
 var ap=l.filter(function(s){return s.reste>0.005}),tot=ap.reduce(function(a,s){return rd(a+s.reste)},0),ret=ap.filter(function(s){return joursRetard(s)}),totR=ret.reduce(function(a,s){return rd(a+s.reste)},0);
 PAIE={n:ap.length,tot:tot,ret:ret.length,lib:libs.length};
 c.innerHTML=(ap.length?'<div class="sv-l"><div><span>Reste à encaisser ('+ap.length+' facture'+(ap.length>1?"s":"")+')</span><b>'+eur(tot)+'</b></div>'+(ret.length?'<div class="retard"><span>Dont en retard ('+ret.length+')</span><b>'+eur(totR)+'</b></div>':'')+'</div>'
  +'<div id="paie_l">'+ap.map(function(s){var et=etatPaiement(s);return'<div class="item"><span>'+esc(nomDoc(Object.assign({type:"facture"},s)))+'<br><small>'+esc(s.client_nom||"Sans client")+' · '+eur(s.reste)+'<br><span class="pay-t '+et.c+'">'+esc(et.t.replace(/^⏰ |^✅ /,""))+'</span></small></span><button class="chip" type="button" data-pv="'+s.id+'">Voir</button></div>'}).join("")+'</div>':'<p class="note">✅ Toutes vos factures émises sont payées.</p>')+hRT;
 majDossierPaie();boutonsPaie()}
// « Voir » ouvre la facture, « Fermer » la referme (comme dans les autres dossiers)
$("paie").onclick=async function(e){var b=e.target.closest("[data-pv]");if(!b)return;var id=b.dataset.pv;if(DVI==id&&!$("dv").hidden){fermerDoc();return}var i=DOCS.findIndex(function(d){return d.id==id});if(i>-1){await voirDoc(i);boutonsPaie()}};
function boutonsPaie(){document.querySelectorAll("#paie [data-pv]").forEach(function(b){var on=b.dataset.pv==DVI&&!$("dv").hidden;b.textContent=on?"Fermer":"Voir";b.setAttribute("aria-expanded",String(on))})}
// Dossier « À encaisser » : sous le titre, le nombre de factures, le total, les retards
var PAIE=null;
function sousPaie(){if(!PAIE)return"…";if(PAIE.vide)return"aucune facture";var t=PAIE.n?PAIE.n+" facture"+(PAIE.n>1?"s":"")+" · "+eur(PAIE.tot):"tout est payé ✅";
 if(PAIE.ret)t+='<em class="dos-al">⚠️ '+PAIE.ret+" en retard</em>";if(PAIE.lib)t+='<em class="dos-al">🔔 retenue libérable</em>';return t}
function majDossierPaie(){var x=document.querySelector('#dl_f [data-dlf="encaisser"] small');if(x)x.innerHTML=sousPaie()}
CLASSEURS_EXT.encaisser={titre:"À encaisser",u:" facture",ordre:1,nb:function(){return PAIE?PAIE.n:null},sous:sousPaie,rendu:function(){return""}};
