// Kazdom — fenêtre d'envoi d'un e-mail PAR KAZDOM (relances de facture, relance de devis, retenue de garantie ; 22/12/2026).
// composerEmail({doc, to, sujet, texte, titre, pdf, ok, autre}) : À, Objet, Message, « M'envoyer une copie »,
// « Joindre le PDF » (pdf vrai : seulement si le document est celui affiché, DVF), puis fonction serveur envoyer-email
// (objet « relance »). ok(adresse) après un envoi réussi ; autre(adresse, sujet, texte) = « Ou ouvrir ma messagerie ».
function composerEmail(o){var w=document.createElement("div");w.className="chp ce";
 w.innerHTML='<div class="chp-b" role="dialog" aria-modal="true" aria-labelledby="ce_t"><p class="chp-t" id="ce_t">'+esc(o.titre||"Envoyer un e-mail")+'</p>'
  +'<label for="ce_a">À</label><input id="ce_a" type="email" autocomplete="off" placeholder="client@exemple.fr" value="'+esc(o.to||"")+'">'
  +'<label for="ce_s">Objet</label><input id="ce_s" maxlength="200" value="'+esc(o.sujet||"")+'">'
  +'<label for="ce_m">Message</label><textarea id="ce_m" rows="9" maxlength="8000"></textarea>'
  +(o.pdf?'<label class="chk"><input type="checkbox" id="ce_pdf" checked> Joindre le PDF du document</label>':'')
  +'<label class="chk"><input type="checkbox" id="ce_cp"> M’envoyer une copie</label>'
  +'<p class="note">Envoyé depuis contact@kazdom.fr au nom de votre entreprise ; les réponses arrivent sur l’e-mail de « Mon entreprise ».</p>'
  +'<p class="note err" id="ce_msg" role="status"></p>'
  +'<div class="row"><button class="btn sm" id="ce_go" type="button">Envoyer</button><button class="btn o sm chp-x" type="button">Annuler</button></div>'
  +(o.autre?'<p class="note"><button class="lk" id="ce_alt" type="button">Ou ouvrir ma messagerie</button></p>':'')+'</div>';
 var fin=function(){w.remove();document.removeEventListener("keydown",ech)},ech=function(e){if(e.key=="Escape")fin()},msg=function(t){w.querySelector("#ce_msg").textContent=t||""};
 w.querySelector("#ce_m").value=o.texte||"";
 w.onclick=async function(e){if(e.target==w||e.target.closest(".chp-x"))return fin();
  var a=w.querySelector("#ce_a").value.trim(),s=w.querySelector("#ce_s").value.trim(),t=w.querySelector("#ce_m").value;
  if(e.target.id=="ce_alt"){fin();o.autre(a,s,t);return}
  if(e.target.id!="ce_go")return;
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a)){msg("Saisissez une adresse e-mail valide.");w.querySelector("#ce_a").focus();return}
  if(!s||!t.trim()){msg("Écrivez un objet et un message.");return}
  var b=e.target,f0=attente(b,"Envoi…");msg("");
  try{var corps={document_id:o.doc,to:a,subject:s,message:t,copie:w.querySelector("#ce_cp").checked,objet:"relance"},pj=w.querySelector("#ce_pdf");
   if(pj&&pj.checked&&DVF&&DVF.id==o.doc){corps.pdf=await blobB64(await fabriquerPdf());corps.filename=nomPdf()}
   var x=await SB.functions.invoke("envoyer-email",{body:corps}),r=x.data,er="";
   if(x.error){try{er=((await x.error.context.json())||{}).erreur||"smtp"}catch(z){er="smtp"}}
   if(er||!r||!r.ok){msg(ERR_MAIL[er]||ERR_MAIL.smtp);return}
   fin();if(o.ok)await o.ok(a,!!r.copie)}
  catch(z){msg("L’e-mail n’a pas pu partir. Vérifiez votre connexion et réessayez.")}finally{f0()}};
 document.addEventListener("keydown",ech);document.body.appendChild(w);setTimeout(function(){var i=w.querySelector(o.to?"#ce_go":"#ce_a");if(i&&!o.to)i.focus()},50)}
// Garder l'adresse sur la fiche du client
function garderEmailClient(cid,a){if(cid&&a)SB.from("clients").update({email:a}).eq("id",cid).then(function(){})}
