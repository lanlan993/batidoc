// Kazdom — « Mon compte et mes données » : copie de mes données et suppression du compte (RGPD).
// Carte dans « Mon entreprise » (entreprises, #cpt_e) et dans « Mes annonces » (particuliers, #cpt_p).
// La suppression passe par la fonction serveur « supprimer-compte » (abonnement Stripe arrêté, fichiers et données effacés).
function carteCompte(){return'<h2>Mon compte et mes données</h2><p class="note">Compte : <b class="cp-mail"></b></p>'
 +'<div class="row"><button class="btn o sm" data-cp="export" type="button">Télécharger mes données</button><button class="btn o sm" data-cp="ouvrir" type="button">Supprimer mon compte</button></div>'
 +'<div class="cp-sup" hidden><p class="mq cp-txt"></p><label>Votre mot de passe</label><div class="pw"><input type="password" class="cp-pw" autocomplete="current-password"><button type="button" class="pw-v" aria-label="Voir le mot de passe" aria-pressed="false"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/><path class="pw-b" d="M4 4l16 16"/></svg></button></div><label>Pour confirmer, écrivez SUPPRIMER</label><input class="cp-ok" autocomplete="off" autocapitalize="characters">'
 +'<div class="row"><button class="btn sm cp-rouge" data-cp="go" type="button">Supprimer définitivement</button><button class="btn o sm" data-cp="annuler" type="button">Annuler</button></div></div>'
 +'<p class="note cp-msg" role="status"></p><p class="note"><a href="legal.html#confidentialite" target="_blank" rel="noopener">Politique de confidentialité</a> · <a href="legal.html#conditions" target="_blank" rel="noopener">Conditions d’utilisation</a></p>'}
function majCompte(){var p=estPart();$("cpt_p").hidden=!S||!p;$("cpt_e").classList.toggle("cp-cache",!S||p);
 document.querySelectorAll(".cpt").forEach(function(c){var m=c.querySelector(".cp-mail");if(m)m.textContent=(S&&S.user&&S.user.email)||"";
  c.querySelector(".cp-txt").textContent=ROLE=="retire"?"La suppression est définitive : votre compte est effacé.":ROLE=="membre"?"La suppression est définitive : votre compte est effacé et vous quittez l’équipe de "+((E&&E.nom)||"l’entreprise")+". Les devis et factures de l’entreprise restent.":p?"La suppression est définitive : vos annonces et les coordonnées des entreprises intéressées seront effacées.":"La suppression est définitive : votre entreprise, vos devis, factures, avoirs, clients, chantiers, dossiers de réponse et annonces seront effacés, et vos employés perdront leur accès. La loi vous oblige à conserver vos factures 10 ans : téléchargez vos données et le PDF de vos factures avant. Votre abonnement est arrêté immédiatement, sans remboursement de la période en cours."})}
async function exporterDonnees(){var u=S&&S.user;if(!u)return;
 var o={exporte_le:new Date().toISOString(),compte:{email:u.email,cree_le:u.created_at,type:estPart()?"particulier":"entreprise"}};
 async function q(k,p){try{var r=await p;if(!r.error&&r.data!=null)o[k]=r.data}catch(e){}}
 var t=[q("mes_annonces",SB.from("marches").select("*").eq("publie_par",u.id)),q("messages_des_conversations",SB.from("messages_annonces").select("marche_id,entreprise_id,de,texte,devis_numero,devis_ttc,created_at").order("created_at").limit(5000))];
 if(estPart())t.push(q("entreprises_interessees_par_mes_annonces",SB.rpc("interets_mes_annonces")));
 if(E){var id=E.id;t.push(q("entreprise",SB.from("entreprises").select("*").eq("id",id).single()),q("abonnement",SB.from("abonnements").select("formule,statut,essai_fin,periode_fin,created_at").eq("entreprise_id",id).single()),
  q("clients",SB.from("clients").select("*").eq("entreprise_id",id)),q("chantiers",SB.from("chantiers").select("*").eq("entreprise_id",id)),q("depenses_chantiers",SB.from("depenses").select("*").eq("entreprise_id",id)),q("salaries",SB.from("salaries").select("*").eq("entreprise_id",id)),q("modeles_de_devis",SB.from("modeles_devis").select("*").eq("entreprise_id",id)),
  q("documents",SB.from("documents").select("*,lignes_document(*),signatures_devis(statut,created_at,signe_le,signataire,empreinte,motif_refus),paiements(montant,date_paiement,mode,objet,created_at),relances(niveau,canal,created_at)").eq("entreprise_id",id)),q("catalogue",SB.from("catalogue_entreprise").select("*").eq("entreprise_id",id)),
  q("dossiers_de_reponse",SB.from("dossiers").select("*,dossier_pieces(*)").eq("entreprise_id",id)),q("alertes",SB.from("alertes_marches").select("*").eq("entreprise_id",id)),
  q("marches_suivis",SB.from("marches_suivis").select("*").eq("entreprise_id",id)),q("interets_envoyes",SB.from("marches_interets").select("*").eq("entreprise_id",id)))}
 await Promise.all(t);
 var b=new Blob([JSON.stringify(o,null,2)],{type:"application/json"}),a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="kazdom-mes-donnees-"+new Date().toISOString().slice(0,10)+".json";document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(a.href)},30000)}
async function supprimerCompte(c,msg){
 if(c.querySelector(".cp-ok").value.trim().toUpperCase()!="SUPPRIMER"){msg("Écrivez SUPPRIMER pour confirmer.");return}
 var a=await SB.auth.signInWithPassword({email:S.user.email,password:c.querySelector(".cp-pw").value});if(a.error){msg("Mot de passe incorrect.");return}
 msg("Suppression en cours…");
 var r=await SB.functions.invoke("supprimer-compte",{body:{confirmation:"SUPPRIMER"}});
 if(r.error||!r.data||!r.data.ok){msg("La suppression n’a pas abouti. Réessayez dans quelques minutes.");return}
 try{localStorage.removeItem("bd_p");localStorage.removeItem("bd_d")}catch(e){}
 await SB.auth.signOut({scope:"local"}).catch(function(){});
 location.hash="#accueil";setTimeout(function(){alert("Votre compte et vos données ont été supprimés.")},50)}
document.querySelectorAll(".cpt").forEach(function(c){c.innerHTML=carteCompte();
 var msg=function(t){c.querySelector(".cp-msg").textContent=t};
 c.addEventListener("click",async function(e){var k=e.target.dataset&&e.target.dataset.cp;if(!k)return;msg("");
  if(k=="export"){e.target.disabled=true;try{await exporterDonnees();msg("Fichier téléchargé.")}finally{e.target.disabled=false}}
  if(k=="ouvrir"){c.querySelector(".cp-sup").hidden=false;c.querySelector(".cp-pw").focus()}
  if(k=="annuler"){c.querySelector(".cp-sup").hidden=true;c.querySelector(".cp-pw").value="";c.querySelector(".cp-ok").value=""}
  if(k=="go"){e.target.disabled=true;try{await supprimerCompte(c,msg)}finally{e.target.disabled=false}}})});
var _routeAvantCompte=route;route=function(){var r=_routeAvantCompte.apply(this,arguments);majCompte();return r};
