// Kazdom — « Mes documents » : télécharger le document en PDF, l'envoyer par e-mail ou par WhatsApp.
// Le PDF est fabriqué dans le navigateur (bibliothèque html2pdf chargée seulement au premier usage).
// E-mail : envoyé par Kazdom (fonction envoyer-email, PDF joint). WhatsApp : sur téléphone, menu de partage
// avec le PDF joint ; sur ordinateur, PDF téléchargé puis WhatsApp s'ouvre avec un message prêt.
// Formules Pro et Équipe (et l'essai gratuit) ; Essentiel : proposition de passer à Pro.
// Facture ou avoir émis : le PDF devient un Factur-X (fichier factur-x.xml intégré, voir js/facturx.js).
var PDFLIB="https://cdn.jsdelivr.net/npm/html2pdf.js@0.10.2/dist/html2pdf.bundle.min.js",ENV=null,PDFB=null,FXM="";
function niveauPro(){return!!AB&&(FO=="pro"||FO=="equipe")}
function pmsg(t){$("dv_msg").textContent=t||""}
function ouvrirLien(u,nouvel){if(nouvel)window.open(u,"_blank","noopener");else location.href=u}
function nomPdf(){var f=DVF||{};return(({facture:"Facture-",avoir:"Avoir-"}[f.type]||"Devis-")+(f.numero||"document")).replace(/[^\w.-]+/g,"_")+".pdf"}
function chargerPdfLib(){if(window.html2pdf)return Promise.resolve();return new Promise(function(ok,ko){var s=document.createElement("script");s.src=PDFLIB;s.onload=ok;s.onerror=function(){ko(new Error("pdf"))};document.head.appendChild(s)})}
async function fabriquerPdf(){if(PDFB&&PDFB.id==DVI)return PDFB.blob;
 await chargerPdfLib();var w=document.createElement("div");w.style.cssText="position:fixed;left:0;top:0;z-index:-1000;width:740px;background:#fff;pointer-events:none";
 w.innerHTML='<div class="pdf-s">'+$("dv_s").innerHTML+"</div>";document.body.appendChild(w);
 try{var b=await html2pdf().set({margin:12,filename:nomPdf(),image:{type:"jpeg",quality:.95},html2canvas:{scale:2,backgroundColor:"#ffffff",scrollX:0,scrollY:0},jsPDF:{unit:"mm",format:"a4",orientation:"portrait"},pagebreak:{mode:["css","legacy"]}}).from(w.firstChild).outputPdf("blob");FXM="";
  var f=DVF||{};if(f.type!="devis"&&f.statut!="brouillon"&&typeof fxDonnees=="function"){var d=fxDonnees(f);
   if(d.xml){try{b=await fxPdf(b,d.xml,f);FXM=" (facture électronique Factur-X incluse)"}catch(e){FXM=" (PDF simple : le format Factur-X n’a pas pu être ajouté, réessayez plus tard)"}}
   else FXM=" (PDF simple. Pour la facture électronique Factur-X, complétez : "+d.manque.join(", ")+")"}
  PDFB={id:DVI,blob:b,fx:FXM};return b}
 finally{w.remove()}}
function telecharger(b){var u=URL.createObjectURL(b),a=document.createElement("a");a.href=u;a.download=nomPdf();document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u)},30000)}
function texteEnvoi(){var f=DVF||{},c=f.clients||{};return"Bonjour"+(c.nom?" "+c.nom:"")+",\n\nVeuillez trouver ci-joint "+({facture:"notre facture",avoir:"notre avoir"}[f.type]||"notre devis")+" n° "+f.numero+" d’un montant de "+eur(+f.total_ttc||0)+" TTC.\n\nCordialement,\n"+((E&&E.nom)||"")}
function sujetEnvoi(){var f=DVF||{};return({facture:"Facture ",avoir:"Avoir "}[f.type]||"Devis ")+f.numero+((E&&E.nom)?" — "+E.nom:"")}
// Numéro pour WhatsApp : indicatif du territoire à partir du numéro national (0596…, 0690…, 06…)
function telWa(t){var d=String(t||"").replace(/\D/g,"");if(d.slice(0,2)=="00")d=d.slice(2);
 if(d.length==10&&d[0]=="0"){var m={"0590":"590","0690":"590","0691":"590","0596":"596","0696":"596","0697":"596","0594":"594","0694":"594","0262":"262","0692":"262","0693":"262","0269":"262","0639":"262"};d=(m[d.slice(0,4)]||"33")+d.slice(1)}
 return d.length>=9?d:""}
function preparerPartage(){var ok=niveauPro(),a=ABO||{};ENV=null;PDFB=null;$("dv_env").hidden=true;pmsg("");var f=DVF||{},br=f.type!="devis"&&f.statut=="brouillon";$("dv_p").hidden=!ok||br;$("dv_pro").hidden=ok&&!br;
 if(ok&&br)$("dv_pro").textContent="Brouillon : touchez « Émettre » pour lui donner son numéro définitif avant de l’envoyer.";
 else if(!ok)$("dv_pro").innerHTML="Le PDF et l’envoi par e-mail ou WhatsApp sont inclus dans les formules Pro et Équipe. "+(a.stripe_subscription_id&&a.statut!="annule"?'<button class="btn o sm" type="button" data-portail="1">Changer de formule</button>':'<button class="btn o sm" type="button" data-payer="pro">Passer à Pro</button>')}
function attente(b,t){var o=b.innerHTML;b.disabled=true;b.textContent=t;return function(){b.disabled=false;b.innerHTML=o}}
$("dv_pdf").onclick=async function(){var fin=attente(this,"Préparation du PDF…");pmsg("");
 try{telecharger(await fabriquerPdf());pmsg("PDF téléchargé : "+nomPdf()+((PDFB&&PDFB.fx)||""))}catch(e){pmsg("Le PDF n’a pas pu être créé. Vérifiez votre connexion et réessayez.")}finally{fin()}};
async function envoyer(mode,b){var fin=attente(b,"Préparation du PDF…");pmsg("");
 try{var blob=await fabriquerPdf(),file=new File([blob],nomPdf(),{type:"application/pdf"});
  // Téléphone : menu de partage avec le PDF joint (choisir Mail, Gmail ou WhatsApp)
  if(mode!="mail"&&navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],title:sujetEnvoi(),text:texteEnvoi()});if(typeof marquerEnvoye=="function")marquerEnvoye()}catch(e){if(e&&e.name!="AbortError")pmsg("L’envoi n’a pas abouti.")}return}
  // Ordinateur : demander le destinataire, puis télécharger le PDF et ouvrir le message
  var c=(DVF&&DVF.clients)||{};ENV=mode;$("dv_mx").hidden=mode!="mail";$("dv_mlt_w").hidden=mode!="mail";if(mode=="mail"){$("dv_suj").value=sujetEnvoi();$("dv_txt").value=texteEnvoi()}$("dv_env_l").textContent=mode=="mail"?"Adresse e-mail du client":"Numéro WhatsApp du client (facultatif)";
  $("dv_dest").type=mode=="mail"?"email":"tel";$("dv_dest").value=(mode=="mail"?c.email:c.telephone)||"";$("dv_dest").placeholder=mode=="mail"?"client@exemple.fr":"0696 12 34 56";$("dv_env").hidden=false;$("dv_dest").focus()}
 catch(e){pmsg("Le PDF n’a pas pu être créé. Vérifiez votre connexion et réessayez.")}finally{fin()}}
$("dv_mail").onclick=function(){envoyer("mail",this)};
$("dv_wa").onclick=function(){envoyer("wa",this)};
$("dv_ann").onclick=function(){ENV=null;$("dv_env").hidden=true};
// E-mail envoyé PAR KAZDOM (fonction serveur envoyer-email, depuis contact@kazdom.fr, PDF joint ; 22/12/2026)
function blobB64(b){return new Promise(function(ok,ko){var r=new FileReader();r.onload=function(){ok(String(r.result).split(",")[1]||"")};r.onerror=ko;r.readAsDataURL(b)})}
var ERR_MAIL={adresse:"Cette adresse e-mail n’est pas valide.",contenu:"Écrivez un objet et un message.",document:"Document introuvable.",brouillon:"Émettez d’abord ce document.",abonnement:"Abonnement requis pour envoyer un e-mail.",formule:"L’envoi par e-mail est inclus dans les formules Pro et Équipe.",limite:"Limite de 40 e-mails par jour atteinte. Réessayez demain, ou utilisez « Ou ouvrir ma messagerie ».",pdf:"Le PDF est trop lourd pour être envoyé.",smtp_mot_de_passe:"Le service d’envoi de Kazdom est momentanément indisponible. Utilisez « Ou ouvrir ma messagerie ».",smtp:"L’e-mail n’a pas pu partir. Réessayez dans un instant, ou utilisez « Ou ouvrir ma messagerie »."};
async function envoyerParKazdom(v,f){var b=$("dv_go"),fin=attente(b,"Envoi…");pmsg("");
 try{var pdf=await blobB64(PDFB&&PDFB.id==DVI?PDFB.blob:await fabriquerPdf());
  var x=await SB.functions.invoke("envoyer-email",{body:{document_id:f.id,to:v,subject:$("dv_suj").value.trim(),message:$("dv_txt").value,pdf:pdf,filename:nomPdf(),copie:$("dv_cp").checked}}),r=x.data,er="";
  if(x.error){try{er=((await x.error.context.json())||{}).erreur||"smtp"}catch(e){er="smtp"}}
  if(er||!r||!r.ok){pmsg(ERR_MAIL[er]||ERR_MAIL.smtp);return}
  if(f.client_id){SB.from("clients").update({email:v}).eq("id",f.client_id).then(function(){});f.clients=Object.assign({},f.clients,{email:v})}
  $("dv_env").hidden=true;ENV=null;pmsg("✅ E-mail envoyé à "+v+" avec le PDF"+((PDFB&&PDFB.fx)||"")+(r.copie?". Une copie vous a été envoyée.":"."));if(typeof marquerEnvoye=="function")marquerEnvoye()}
 catch(e){pmsg("L’e-mail n’a pas pu partir. Vérifiez votre connexion et réessayez.")}finally{fin()}}
$("dv_mlt").onclick=function(){var v=$("dv_dest").value.trim();if(!PDFB)return;telecharger(PDFB.blob);ouvrirLien("mailto:"+encodeURIComponent(v)+"?subject="+encodeURIComponent($("dv_suj").value)+"&body="+encodeURIComponent($("dv_txt").value),false);$("dv_env").hidden=true;pmsg("Le PDF est téléchargé. Ajoutez-le en pièce jointe dans le message qui vient de s’ouvrir.");ENV=null;if(typeof marquerEnvoye=="function")marquerEnvoye()};
$("dv_go").onclick=async function(){var v=$("dv_dest").value.trim(),f=DVF;if(!f||!ENV)return;
 if(ENV=="mail"&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)){pmsg("Saisissez une adresse e-mail valide.");return}
 if(ENV=="wa"&&v&&!telWa(v)){pmsg("Ce numéro de téléphone n’est pas reconnu.");return}
 if(ENV=="mail"){await envoyerParKazdom(v,f);return}
 // On garde l'adresse ou le numéro sur la fiche du client pour la prochaine fois
 if(f.client_id&&v){var o=ENV=="mail"?{email:v}:{telephone:v};SB.from("clients").update(o).eq("id",f.client_id).then(function(){});f.clients=Object.assign({},f.clients,o)}
 telecharger(PDFB.blob);
 if(ENV=="mail")ouvrirLien("mailto:"+encodeURIComponent(v)+"?subject="+encodeURIComponent(sujetEnvoi())+"&body="+encodeURIComponent(texteEnvoi()),false);
 else ouvrirLien("https://wa.me/"+telWa(v)+"?text="+encodeURIComponent(texteEnvoi()),true);
 $("dv_env").hidden=true;pmsg("Le PDF est téléchargé. Ajoutez-le en pièce jointe dans le message qui vient de s’ouvrir.");ENV=null;if(typeof marquerEnvoye=="function")marquerEnvoye()};
