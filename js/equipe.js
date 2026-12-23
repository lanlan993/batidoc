// Kazdom — équipe : Pro 2 personnes, Équipe 5 (patron compris, choix de l'utilisateur), invitations par lien.
// Pas d'e-mail envoyé par le site : le patron transmet le lien lui-même (WhatsApp, SMS, e-mail).
// Les règles (places, droits, formule active) sont vérifiées dans la base.
function eqMax(){return AB?{pro:2,equipe:5}[FO]||1:1}
// Page de connexion ouverte depuis un lien d'invitation
async function invitationVue(){var b=$("c_inv");if(!b)return;
 $("c_who").hidden=$("c_whol").hidden=!!INV;b.hidden=!INV;
 if(!INV){$("c_nl").textContent=WHO=="p"?"Votre prénom et nom":"Nom de l’entreprise";return}
 $("c_nl").textContent="Votre prénom et nom";$("c_nom").placeholder="Prénom et nom";$("c_nom").setAttribute("autocomplete","name");
 b.textContent="Invitation en cours de vérification…";
 var r=await SB.rpc("infos_invitation",{p_code:INV}),d=r.data;
 b.textContent=!d?"Ce lien d’invitation est inconnu. Demandez un nouveau lien à votre patron.":!d.valide?"Ce lien d’invitation a expiré ou a déjà servi. Demandez un nouveau lien à votre patron.":"Vous êtes invité à rejoindre l’équipe de « "+d.entreprise+" » sur Kazdom. Créez votre compte ci-dessous, ou touchez « Se connecter » si vous en avez déjà un."}
function lienInvitation(c){return location.origin+location.pathname+"?invitation="+encodeURIComponent(c)}
function texteInvitation(c){return"Bonjour, je vous invite à rejoindre l’équipe "+((E&&E.nom)||"")+" sur Kazdom pour nos devis et factures. Créez votre compte avec ce lien (valable 7 jours) : "+lienInvitation(c)}
function dateCourte(d){return new Date(d).toLocaleDateString("fr-FR")}
async function equipeRendu(){var c=$("eq");if(!c)return;if(!E){c.innerHTML="";return}
 if(ROLE=="membre"){c.innerHTML='<h2>Mon équipe</h2><p class="note">Vous faites partie de l’équipe de <b>'+esc(E.nom)+'</b>. Le patron gère l’abonnement, les invitations et la fiche de l’entreprise.</p>';return}
 var EQ_MAX=eqMax();if(EQ_MAX<2){c.innerHTML='<h2>Mon équipe</h2><p class="note">Partagez vos devis, factures et marchés avec votre équipe : 2 personnes avec la formule Pro, 5 avec la formule Équipe (patron compris). Chacun a son propre accès.</p><button class="btn o sm" type="button" data-es-go="abo">Voir l’abonnement</button>';return}
 var r=await Promise.all([SB.rpc("equipe_entreprise",{p_entreprise:E.id}),SB.from("invitations").select("id,code,expire_le").eq("entreprise_id",E.id).is("utilisee_par",null).gt("expire_le",new Date().toISOString()).order("created_at")]);
 var m=r[0].data||[],iv=r[1].data||[],n=m.length+iv.length,h='<h2>Mon équipe</h2><p class="note">'+n+' place'+(n>1?'s':'')+' utilisée'+(n>1?'s':'')+' sur '+EQ_MAX+' (patron compris, invitations en attente comprises).</p>';
 h+=m.map(function(x){return'<div class="item"><span>'+esc(x.nom||x.email)+'<br><small>'+esc(x.email)+' · '+(x.role=="proprietaire"?"Patron":"Employé")+(x.acces===false?" · accès en pause":"")+'</small></span>'+(x.role=="membre"?'<span><button class="chip" type="button" data-rm="'+x.user_id+'" data-nm="'+esc(x.nom||x.email)+'">Retirer</button></span>':'')+'</div>'}).join("");
 h+=iv.map(function(x){return'<div class="item"><span>Invitation en attente<br><small>Lien valable jusqu’au '+dateCourte(x.expire_le)+'</small></span><span><button class="chip" type="button" data-ln="'+esc(x.code)+'">Partager</button> <button class="x" type="button" data-an="'+x.id+'" aria-label="Annuler l’invitation">×</button></span></div>'}).join("");
 h+=n<EQ_MAX?'<button class="btn sm" type="button" data-inv="1" style="margin-top:10px">Inviter un employé</button>':(m.length>EQ_MAX?'<p class="note">Votre formule permet '+EQ_MAX+' personnes : les employés arrivés en dernier sont en pause. Retirez une personne ou passez à la formule Équipe.</p>':'<p class="note">Équipe complète : retirez une personne ou annulez une invitation pour libérer une place'+(EQ_MAX<5?', ou passez à la formule Équipe (5 personnes)':'')+'.</p>');
 h+='<div class="eq-lien" hidden><label>Lien d’invitation (valable 7 jours, pour une seule personne)</label><input class="eq-url" readonly><div class="row"><button class="btn o sm" type="button" data-sh="copier">Copier le lien</button><button class="btn o sm" type="button" data-sh="wa">WhatsApp</button><button class="btn o sm" type="button" data-sh="sms">SMS</button><button class="btn o sm" type="button" data-sh="mail">E-mail</button></div></div><p class="note eq-m" role="status"></p>';
 c.innerHTML=h}
function montrerLien(code){var c=$("eq"),z=c.querySelector(".eq-lien");if(!z)return;z.hidden=false;z.dataset.code=code;c.querySelector(".eq-url").value=lienInvitation(code)}
$("eq").addEventListener("click",async function(e){var t=e.target,d=t.dataset,c=$("eq"),m=function(x){var p=c.querySelector(".eq-m");if(p)p.textContent=x};
 if(d.inv){t.disabled=true;var r=await SB.rpc("creer_invitation",{p_entreprise:E.id});
  if(r.error){t.disabled=false;m(/equipe_complete/.test(r.error.message)?"Équipe complète ("+eqMax()+" personnes).":/formule_equipe/.test(r.error.message)?"Réservé aux formules Pro et Équipe.":"L’invitation n’a pas pu être créée. Réessayez.");return}
  await equipeRendu();montrerLien(r.data);m("Lien créé : envoyez-le à votre employé.");return}
 if(d.ln){montrerLien(d.ln);return}
 if(d.an){await SB.rpc("annuler_invitation",{p_id:d.an});await equipeRendu();return}
 if(d.rm){if(!confirm("Retirer "+d.nm+" de l’équipe ? Cette personne n’aura plus accès aux documents de l’entreprise."))return;var x=await SB.rpc("retirer_membre",{p_entreprise:E.id,p_user:d.rm});await equipeRendu();if(x.error)m("Le retrait n’a pas abouti. Réessayez.");else m("Personne retirée de l’équipe.");return}
 if(d.sh){var code=c.querySelector(".eq-lien").dataset.code,txt=texteInvitation(code);
  if(d.sh=="copier"){try{await navigator.clipboard.writeText(lienInvitation(code));m("Lien copié.")}catch(_){c.querySelector(".eq-url").select();m("Sélectionnez le lien et copiez-le.")}}
  if(d.sh=="wa")ouvrirLien("https://wa.me/?text="+encodeURIComponent(txt),true);
  if(d.sh=="sms")ouvrirLien("sms:?&body="+encodeURIComponent(txt));
  if(d.sh=="mail")ouvrirLien("mailto:?subject="+encodeURIComponent("Invitation à rejoindre "+((E&&E.nom)||"l’équipe")+" sur Kazdom")+"&body="+encodeURIComponent(txt))}});
// Employé retiré (ou invitation non valable) : plus aucun accès, seulement son compte
function sansEntreprise(){$("v-espace").querySelector("main").classList.add("es-vide");$("sans_ent").hidden=false}
invitationVue();
