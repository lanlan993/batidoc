// BatiDoc — suivi d'un devis : Brouillon → Envoyé → Accepté (choix de l'utilisateur, 19/12/2026).
// « Envoyé » : automatiquement à l'envoi depuis BatiDoc (e-mail, WhatsApp, lien de signature), ou bouton « Marquer comme envoyé ».
// « Accepté » : signature en ligne, ou bouton « Le client a accepté » avec la date (devis signé sur papier, accord écrit).
// Un devis accepté est verrouillé (devis_signe() en base) ; l'acceptation à la main s'annule tant qu'il n'y a ni facture ni avenant.
// On ne facture qu'un devis accepté (base : devis_non_accepte).
function dFrEt(d){return d?new Date(String(d).slice(0,10)+"T12:00:00").toLocaleDateString("fr-FR"):""}
function etapeDevis(f){if(f.statut=="accepte")return"acc";if(f.statut=="refuse")return"ref";if(f.statut=="envoye"||(typeof lienEnCours=="function"&&lienEnCours(f)))return"env";return"bro"}
async function cadreEtat(f){var b=$("dv_etat");b.hidden=true;b.innerHTML="";if(!f||f.type!="devis")return;
 var e=etapeDevis(f),av=!!f.avenant_de,nom=av?"l’avenant":"le devis",h='<h3>Suivi '+(av?"de l’avenant":"du devis")+'</h3><div class="et-p">'
  +[["bro","Brouillon"],["env","Envoyé"],["acc","Accepté"]].map(function(x,i){var on=x[0]==e,ok=(e=="acc"&&i<2)||(e=="env"&&i<1);return'<span class="'+(on?"on":ok?"ok":"")+'">'+(ok?"✓ ":"")+x[1]+'</span>'}).join('<i aria-hidden="true">→</i>')+'</div>';
 if(e=="acc"){h+='<p class="pay-e ok">✅ '+(f.accepte_manuel?"Accepté par le client le "+dFrEt(f.accepte_le)+" (indiqué à la main)":"Signé en ligne par le client")+'</p><p class="note">'+(av?"L’avenant":"Le devis")+' est verrouillé.'+(av?"":" Il est aussi rangé dans le dossier « Factures » pour le facturer.")+'</p>';
  if(f.accepte_manuel){var q=await SB.from("documents").select("id,statut,facture_auto").or("devis_origine.eq."+f.id+",avenant_de.eq."+f.id);if(DVF!==f)return;
   if(!(q.data||[]).some(function(x){return!(x.facture_auto&&x.statut=="brouillon")}))h+='<button class="btn o sm" type="button" data-et="annul">Annuler l’acceptation</button>'}}
 else{if(e=="ref")h+='<p class="pay-e retard">❌ Refusé par le client.</p>';
  else if(e=="bro")h+='<p class="note">Pas encore envoyé au client. Il passe en « Envoyé » tout seul si vous l’envoyez depuis BatiDoc (E-mail, WhatsApp, signature en ligne).</p><button class="btn o sm" type="button" data-et="env">Marquer comme envoyé</button>';
  else h+='<p class="note">Envoyé au client, en attente de sa réponse.</p>';
  h+='<h3 class="pay-r">Le client a accepté ?</h3><p class="note">Signé sur papier, accord par e-mail ou par courrier : indiquez la date et gardez la preuve. '+(av?"L’avenant":"Le devis")+' sera verrouillé'+(av?".":" et rangé dans « Factures » pour le facturer.")+'</p><label for="et_d">Date d’acceptation</label><input id="et_d" type="date" max="'+aujourdhui()+'" value="'+aujourdhui()+'"><button class="btn o sm" type="button" data-et="ok">Le client a accepté</button>'}
 b.innerHTML=h+'<p class="note" id="et_msg" role="status"></p>';b.hidden=false}
async function rouvrirDoc(id){await docs();var i=DOCS.findIndex(function(d){return d.id==id});if(i>-1)await voirDoc(i)}
// Envoi depuis BatiDoc : un devis en brouillon passe en « Envoyé »
async function marquerEnvoye(){var f=DVF;if(!f||f.type!="devis"||f.statut!="brouillon")return;var r=await SB.from("documents").update({statut:"envoye"}).eq("id",f.id);if(r.error)return;f.statut="envoye";if(DVF===f)cadreEtat(f);docs()}
$("dv_etat").onclick=async function(ev){var k=ev.target.dataset.et,f=DVF;if(!k||!f)return;var m=function(t){var x=$("et_msg");if(x)x.textContent=t};
 if(k=="env"){var r=await SB.from("documents").update({statut:"envoye"}).eq("id",f.id);if(r.error){m("Erreur, réessayez.");return}await rouvrirDoc(f.id);return}
 if(k=="ok"){var d=$("et_d").value||aujourdhui();if(d>aujourdhui()){m("La date ne peut pas être dans le futur.");return}ev.target.disabled=true;
  var r2=await SB.from("documents").update({accepte_manuel:true,accepte_le:d}).eq("id",f.id);ev.target.disabled=false;
  if(r2.error){m(/deja_signe/.test(r2.error.message)?"Ce devis est déjà signé en ligne.":/date_future/.test(r2.error.message)?"La date ne peut pas être dans le futur.":"Erreur, réessayez.");return}
  // Choix de l'utilisateur : le devis accepté se transforme en facture (préparée par la base) : on l'affiche tout de suite
  await docs();var fa=DOCS.findIndex(function(d){return d.devis_origine==f.id&&d.facture_auto&&d.statut=="brouillon"});
  if(fa>-1){await voirDoc(fa);$("dv_msg").textContent="✅ Devis accepté : il est devenu cette facture, rangée dans « Factures ». Vérifiez-la (« Modifier »), puis émettez-la.";return}
  await rouvrirDoc(f.id);var x=$("et_msg");if(x)x.textContent="Acceptation enregistrée.";return}
 if(k=="annul"){if(!confirm("Annuler l’acceptation de ce devis ? Il redevient modifiable"+(f.avenant_de?"":" et la facture préparée est retirée")+"."))return;var r3=await SB.from("documents").update({accepte_manuel:false,accepte_le:null}).eq("id",f.id);
  if(r3.error){m(/acceptation_utilisee/.test(r3.error.message)?"Ce devis a déjà des factures ou des avenants : l’acceptation ne peut plus être annulée.":"Erreur, réessayez.");return}
  await rouvrirDoc(f.id);return}};
