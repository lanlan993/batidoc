// Kazdom — abonnement : affichage dans « Mon espace », paiement Stripe, espace client
var ABO=null,FO="",NOMF={essentiel:"Essentiel",pro:"Pro",equipe:"Équipe"},PRIXF={essentiel:"29,99 €",pro:"49,99 €",equipe:"79,99 €"};
function niveauEquipe(){return AB&&FO=="equipe"}
// Ce que contient chaque formule (choix de l'utilisateur, 23/12/2026) : même tableau sur l'accueil et dans « Mon espace »
var COMPF=[["Devis","10 par mois","Illimités","Illimités"],["Factures et avoirs","Illimités","Illimités","Illimités"],["PDF, facture électronique, e-mail, WhatsApp",1,1,1],["Annonces privées, alertes et messagerie",1,1,1],["Signature en ligne","Annonces",1,1],["Relances automatiques",0,1,1],["Dépenses, heures des salariés, marge",0,1,1],["Voir les marchés publics",0,1,1],["Alertes sur les marchés publics",0,0,1],["Dossiers de réponse",0,0,1],["Utilisateurs","1","2","5"]];
function comparatif(){return'<details class="cmp"><summary>Comparer les formules</summary><table><thead><tr><th></th><th>Essentiel</th><th>Pro</th><th>Équipe</th></tr></thead><tbody>'+COMPF.map(function(l){return'<tr><th scope="row">'+l[0]+'</th>'+l.slice(1).map(function(v){return'<td>'+(v===1?'<span role="img" aria-label="Oui">✓</span>':v===0?'<span class="non" role="img" aria-label="Non">–</span>':v)+'</td>'}).join("")+'</tr>'}).join("")+'</tbody></table><p class="note">Signature en ligne en Essentiel : seulement pour un devis envoyé dans la conversation d’une annonce.</p></details>'}
async function chargerAbo(id){
 var r=await Promise.all([SB.from("abonnements").select("formule,statut,essai_fin,periode_fin,stripe_subscription_id").eq("entreprise_id",id).single(),SB.rpc("acces_actif",{eid:id})]);
 ABO=r[0].data||{};FO=ABO.formule||"";AB=!!r[1].data;aboRendu()}
function dateFr(d){return d?new Date(d).toLocaleDateString("fr-FR"):""}
function boutonsFormules(){return'<div class="tabs" style="margin:10px 0 0">'+["essentiel","pro","equipe"].map(function(f){return'<button type="button" class="btn sm'+(f=="pro"?"":" o")+'" data-payer="'+f+'">'+NOMF[f]+' · '+PRIXF[f]+' /mois</button>'}).join("")+'</div>'+comparatif()}
function aboRendu(){var b=$("abo"),a=ABO||{},t="",abonne=a.stripe_subscription_id&&a.statut!="annule",j=a.essai_fin?Math.max(1,Math.ceil((new Date(a.essai_fin)-Date.now())/864e5)):0;
 if(!b)return;
 if(ROLE=="membre"){b.innerHTML="<b>Formule "+(NOMF[a.formule]||"")+"</b><br><small class=\"note\">L’abonnement de "+esc((E&&E.nom)||"l’entreprise")+" est géré par le patron de l’entreprise.</small>";b.hidden=false;ATXT="";accueilEtat();if(typeof bienDemarrer=="function")bienDemarrer();return}
 if(abonne&&a.statut=="actif")t='<b>Formule '+NOMF[a.formule]+'</b><br><small class="note">Prochain prélèvement le '+dateFr(a.periode_fin)+'.</small>';
 else if(abonne&&a.statut=="essai")t='<b>Formule '+NOMF[a.formule]+' choisie</b><br><small class="note">Essai gratuit jusqu’au '+dateFr(a.essai_fin)+', premier prélèvement ensuite.</small>';
 else if(abonne&&a.statut=="impaye")t='<b>Le dernier paiement n’a pas abouti.</b><br><small class="note">Mettez à jour votre carte pour garder l’accès à Kazdom'+(AB?' (accès maintenu jusqu’au '+dateFr(new Date(new Date(a.periode_fin||Date.now()).getTime()+7*864e5))+')':'')+'.</small>';
 else if(AB&&a.statut=="essai")t='<b>Essai gratuit : '+j+' jour'+(j>1?'s':'')+' restant'+(j>1?'s':'')+'</b>, avec accès à toutes les fonctions.<br><small class="note">Choisissez dès maintenant votre formule : le premier prélèvement aura lieu à la fin de l’essai.</small>'+boutonsFormules();
 else t='<b>'+(a.statut=="annule"?"Votre abonnement est terminé.":"Votre essai est terminé.")+'</b><br><small class="note">Choisissez une formule pour continuer à utiliser Kazdom. Sans engagement, résiliable à tout moment.</small>'+boutonsFormules();
 if(abonne)t+='<div style="margin-top:10px"><button type="button" class="btn sm o" data-portail="1">Gérer mon abonnement</button></div><p class="note" style="margin-bottom:0">Changer de formule, mettre à jour la carte, télécharger les factures ou résilier.</p>'+comparatif();
 t+='<p class="note abo-m" role="status" style="margin-bottom:0"></p>';b.innerHTML=t;b.hidden=false;
 ATXT=b.innerText.split("\n")[0];accueilEtat();if(typeof bienDemarrer=="function")bienDemarrer()}
async function payer(formule,btn){var bx=btn&&btn.closest&&btn.closest("#abo"),m=bx&&bx.querySelector(".abo-m"),old=btn&&btn.textContent;
 if(btn){btn.disabled=true;btn.textContent="Ouverture du paiement…"}
 var r=await SB.functions.invoke("stripe-paiement",{body:formule?{action:"checkout",formule:formule}:{action:"portail"}});
 if(r.data&&r.data.url){location.href=r.data.url;return}
 if(btn){btn.disabled=false;btn.textContent=old}
 var code=(r.data&&r.data.erreur)||"";
 if(!code&&r.error&&r.error.context&&r.error.context.json){try{code=(await r.error.context.json()).erreur||""}catch(x){}}
 var t=code=="stripe_non_configure"?"Le paiement en ligne n’est pas encore activé. Réessayez bientôt.":code=="reserve_au_proprietaire"?"Seul le titulaire du compte de l’entreprise peut gérer l’abonnement.":"Le paiement n’a pas pu s’ouvrir. Vérifiez votre connexion et réessayez.";
 if(m)m.textContent=t;else alert(t)}
document.addEventListener("click",function(e){var d=e.target.dataset||{};if(d.payer){e.preventDefault();payer(d.payer,e.target)}else if(d.portail){e.preventDefault();payer(null,e.target)}});
// Retour depuis la page de paiement Stripe (appelé par demarrage.js)
function retourPaiement(){var q=new URLSearchParams(location.search).get("paiement");if(!q)return;
 history.replaceState(null,"",location.pathname+location.hash);
 var ok=q=="ok";dmsg(ok?"Merci ! Votre paiement est en cours de validation…":"Paiement annulé. Vous pouvez choisir une formule quand vous le souhaitez.",ok);
 if(!ok)return;var n=0,t=setInterval(async function(){if(!E)return;n++;await chargerAbo(E.id);
  if((ABO&&ABO.stripe_subscription_id)||n>15){clearInterval(t);dmsg(ABO&&ABO.stripe_subscription_id?"Abonnement activé ✓ Formule "+NOMF[ABO.formule]+".":"Le paiement est reçu, l’activation peut prendre quelques minutes. Rechargez la page un peu plus tard.")}},2000)}
if($("cmp_p"))$("cmp_p").innerHTML=comparatif();
