// Kazdom — signature du devis en ligne (signature électronique simple).
// Entreprise : dans un devis affiché, « Faire signer en ligne » crée un lien secret (?signer=CODE) à envoyer au client
// (copier, WhatsApp, SMS, e-mail). Le devis présenté au client est une copie figée de l'aperçu (empreinte SHA-256).
// Client, sans compte : il lit le devis (cadre isolé, sans script), écrit son nom, coche « bon pour accord », signe au doigt.
// La base garde la date, le nom, la signature, l'adresse IP et le navigateur ; le devis signé est verrouillé.
// Devis modifié avant la signature : le lien est annulé par la base (il faut en créer un nouveau).
var SIGL=null,SIGCODE=(function(){try{var c=new URLSearchParams(location.search).get("signer");return c&&/^[0-9a-f]{36}$/.test(c)?c:""}catch(e){return""}})();
function lienSignature(c){return location.origin+location.pathname+"?signer="+c}
function dateHeure(d){d=new Date(d);return d.toLocaleDateString("fr-FR")+" à "+d.toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"})}
// Bloc imprimé à la place de « Bon pour accord » quand le devis est signé
function blocSigne(s){return'<div class="sig-ok"><b>Bon pour accord, signé électroniquement</b> le '+esc(dateHeure(s.signe_le))+' par '+esc(s.signataire||"")+(s.signature_image&&/^data:image\/png;base64,/.test(s.signature_image)?'<br><img alt="Signature du client" src="'+esc(s.signature_image)+'">':'')+'<br><small>Signature électronique simple via Kazdom. Empreinte du devis signé (SHA-256) : '+esc(s.empreinte||"")+'</small></div>'}
function texteSignature(){var f=DVF||{},c=f.clients||{};return"Bonjour"+(c.nom?" "+c.nom:"")+",\n\nVoici notre devis n° "+f.numero+" ("+eur(+f.total_ttc||0)+" TTC). Vous pouvez le lire et le signer en ligne ici :\n"+lienSignature(SIGL.code)+"\n\nCordialement,\n"+((E&&E.nom)||"")}
async function signatureDevis(f){var b=$("dv_sig");SIGL=null;b.hidden=true;b.innerHTML="";if(!f||f.type!="devis"||f.accepte_manuel)return;
 var r=await SB.from("signatures_devis").select("id,code,statut,created_at,expire_le,signe_le,signataire,signature_image,motif_refus,particulier,empreinte").eq("document_id",f.id).order("created_at",{ascending:false}).limit(1);
 if(DVF!==f)return;var s=(r.data||[])[0]||null,h='<h3>Signature en ligne</h3>';SIGL=s;
 var dd=DOCS.filter(function(x){return x.id==f.id})[0],st=s&&{signe:"accepte",refuse:"refuse"}[s.statut];if(dd&&st&&dd.statut!=st)docs().then(function(){document.querySelectorAll("#dl .item").forEach(function(x){var d=DOCS[+x.dataset.i];x.classList.toggle("sel",!!d&&d.id==f.id)})});
 if(s&&s.statut=="signe"){$("dv_mod").hidden=true;$("dv_lk").hidden=false;$("dv_lk").textContent="Signé : non modifiable";
  h+='<p>✅ <b>Devis signé</b> par '+esc(s.signataire)+' le '+esc(dateHeure(s.signe_le))+'.</p><p class="note">La signature figure sur le devis et sur son PDF.</p>'}
 else if(!niveauPro())h+='<p class="note">La signature en ligne est incluse dans les formules Pro et Équipe.</p>';
 else if(s&&s.statut=="en_attente"&&new Date(s.expire_le)>new Date()){
  h+='<p>⏳ Lien envoyé, <b>en attente de signature</b> (valable jusqu’au '+new Date(s.expire_le).toLocaleDateString("fr-FR")+').</p>'
   +'<div class="row sg-b"><button class="btn sm" type="button" data-sg="copier">Copier le lien</button><button class="btn o sm" type="button" data-sg="wa">WhatsApp</button><button class="btn o sm" type="button" data-sg="sms">SMS</button><button class="btn o sm" type="button" data-sg="mail">E-mail</button><button class="btn o sm" type="button" data-sg="annuler">Annuler le lien</button></div>'
   +'<p class="note">Si vous modifiez le devis, ce lien est annulé : il faudra en créer un nouveau.</p>'}
 else{if(s&&s.statut=="refuse")h+='<p>❌ Devis refusé le '+esc(dateHeure(s.signe_le))+(s.motif_refus?' : « '+esc(s.motif_refus)+' »':'')+'.</p>';
  else if(s&&s.statut=="en_attente")h+='<p class="note">Le dernier lien a expiré.</p>';
  var part=!(f.clients&&f.clients.siren);
  h+='<p class="note">Le client reçoit un lien, lit le devis et le signe sur son téléphone, sans créer de compte.</p><label class="cgu"><input type="checkbox" id="sg_part"'+(part?" checked":"")+'> <span>Client particulier (il sera informé de son droit de rétractation de 14 jours)</span></label><button class="btn sm" type="button" data-sg="creer">Faire signer en ligne</button>'}
 b.innerHTML=h+'<p class="note" id="sg_msg" role="status"></p>';b.hidden=false}
$("dv_sig").onclick=async function(e){var k=e.target.dataset.sg;if(!k||!DVF)return;var m=function(t){$("sg_msg").textContent=t};
 if(k=="creer"){e.target.disabled=true;var r=await SB.rpc("creer_signature",{p_doc:DVF.id,p_contenu:'<div class="pdf-s">'+$("dv_s").innerHTML+"</div>",p_particulier:$("sg_part").checked});
  if(r.error){e.target.disabled=false;m(/abonnement_inactif/.test(r.error.message)?"Abonnement requis.":/deja_signe/.test(r.error.message)?"Ce devis est déjà signé.":"Le lien n’a pas pu être créé, réessayez.");return}
  await signatureDevis(DVF);$("sg_msg").textContent="Lien créé. Envoyez-le à votre client avec un des boutons. Il passera dans « Factures » une fois signé.";if(typeof marquerEnvoye=="function")await marquerEnvoye();else docs();return}
 if(!SIGL)return;var u=lienSignature(SIGL.code),c=DVF.clients||{};
 if(k=="copier"){try{await navigator.clipboard.writeText(u);m("Lien copié.")}catch(x){prompt("Copiez ce lien :",u)}}
 if(k=="wa")ouvrirLien("https://wa.me/"+telWa(c.telephone)+"?text="+encodeURIComponent(texteSignature()),true);
 if(k=="sms")ouvrirLien("sms:"+String(c.telephone||"").replace(/\s/g,"")+"?body="+encodeURIComponent(texteSignature()),false);
 if(k=="mail")ouvrirLien("mailto:"+encodeURIComponent(c.email||"")+"?subject="+encodeURIComponent("Devis "+DVF.numero+" à signer"+((E&&E.nom)?" — "+E.nom:""))+"&body="+encodeURIComponent(texteSignature()),false);
 if(k=="annuler"){await SB.rpc("annuler_signature",{p_id:SIGL.id});await signatureDevis(DVF);$("sg_msg").textContent="Lien annulé.";docs()}};

// ——— Page du client : ?signer=CODE ———
if(SIGCODE){route=(function(r){return function(){["v-accueil","v-faq","v-connexion","v-marches","v-annonces","v-dossier","v-espace"].forEach(function(i){$(i).hidden=true});$("v-signer").hidden=false}})(route);pageSignature()}
async function pageSignature(){var c=$("sg_c"),r=await SB.rpc("infos_signature",{p_code:SIGCODE}),d=r.data;
 if(r.error||!d){c.innerHTML='<h2>Lien non valable</h2><p>Ce lien de signature n’existe pas. Demandez un nouveau lien à l’entreprise.</p>';return}
 var tete='<h2>Devis n° '+esc(d.numero)+'</h2><p>Proposé par <b>'+esc(d.entreprise)+'</b>.</p>';
 var cadre='<iframe class="sg-doc" title="Devis à signer" sandbox="" referrerpolicy="no-referrer"></iframe>';
 var etat={signe:"✅ Ce devis a été signé le "+(d.signe_le?dateHeure(d.signe_le):"")+" par "+esc(d.signataire||"")+". Merci !",refuse:"Ce devis a été refusé.",annule:"Ce lien n’est plus valable : le devis a été modifié ou le lien a été annulé. Demandez un nouveau lien à l’entreprise.",expire:"Ce lien a expiré. Demandez un nouveau lien à l’entreprise."}[d.statut];
 var retr=d.particulier?'<p class="note">Droit de rétractation : vous disposez d’un délai de 14 jours à compter de la signature pour vous rétracter, sans avoir à vous justifier (article L221-18 du Code de la consommation), en le faisant savoir à l’entreprise par écrit. Si vous souhaitez que les travaux commencent avant la fin de ce délai, dites-le expressément à l’entreprise.</p>':'';
 if(etat){c.innerHTML=tete+'<p class="sg-etat">'+etat+'</p>'+cadre;remplirCadre(d.contenu);return}
 c.innerHTML=tete+'<p class="note">Lisez le devis, puis signez en bas de la page.</p>'+cadre
  +'<div class="sg-f"><label for="sg_nom">Votre nom et prénom</label><input id="sg_nom" autocomplete="name" maxlength="120">'
  +'<label class="cgu"><input type="checkbox" id="sg_ok"> <span>J’ai lu ce devis et je l’accepte : <b>bon pour accord</b>.</span></label>'
  +'<label>Votre signature (avec le doigt ou la souris)</label><canvas id="sg_cv" class="sg-cv" aria-label="Zone de signature"></canvas><button class="btn o sm" type="button" id="sg_eff">Effacer</button>'
  +retr+'<button class="btn" type="button" id="sg_go">Signer le devis</button><p class="note" id="sg_m" role="status"></p>'
  +'<details class="sg-r"><summary>Refuser ce devis</summary><label for="sg_mot">Motif (facultatif)</label><input id="sg_mot" maxlength="500"><button class="btn o sm" type="button" id="sg_ref">Refuser le devis</button></details>'
  +'<p class="note">Signature électronique simple. Seront enregistrés : votre nom, votre signature, la date et l’heure, votre adresse IP et votre navigateur, pour prouver la signature. Ils sont transmis à l’entreprise et conservés avec le devis.</p></div>';
 remplirCadre(d.contenu);var trace=zoneSignature($("sg_cv"));
 $("sg_eff").onclick=trace.effacer;
 $("sg_go").onclick=async function(){var n=$("sg_nom").value.trim(),m=$("sg_m");
  if(n.length<2){m.textContent="Écrivez votre nom et prénom.";return}if(!$("sg_ok").checked){m.textContent="Cochez « bon pour accord » pour accepter le devis.";return}if(trace.vide()){m.textContent="Signez dans le cadre.";return}
  this.disabled=true;m.textContent="Signature en cours…";var x=await SB.rpc("signer_devis",{p_code:SIGCODE,p_nom:n,p_image:trace.image()});
  if(x.error){this.disabled=false;m.textContent=/lien_/.test(x.error.message)?"Ce lien n’est plus valable. Demandez un nouveau lien à l’entreprise.":"La signature n’a pas pu être enregistrée. Vérifiez votre connexion et réessayez.";return}
  pageSignature()};
 $("sg_ref").onclick=async function(){this.disabled=true;var x=await SB.rpc("refuser_devis",{p_code:SIGCODE,p_motif:$("sg_mot").value});if(x.error){this.disabled=false;$("sg_m").textContent="Le refus n’a pas pu être enregistré.";return}pageSignature()}}
// Cadre isolé (sans script) d'un devis ou d'une facture ; classe « sg-f » : sur téléphone, chaque prestation passe sur deux lignes (css/style.css)
function pageCadre(html){var l=document.querySelector('link[href*="css/style.css"]');return'<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="'+esc(l?l.href:"")+'"><style>body{margin:0;padding:8px;background:#fff;color:#222}</style></head><body class="sg-f">'+html+'</body></html>'}
function remplirCadre(html){var f=document.querySelector(".sg-doc");if(f)f.srcdoc=pageCadre(html)}
// Zone de signature au doigt (pointer events), image PNG
function zoneSignature(cv){var ctx,vide=true,bas=false,dpr=Math.min(2,window.devicePixelRatio||1);
 function taille(){var w=cv.clientWidth||300,h=cv.clientHeight||160;cv.width=w*dpr;cv.height=h*dpr;ctx=cv.getContext("2d");ctx.scale(dpr,dpr);ctx.lineWidth=2.2;ctx.lineCap="round";ctx.lineJoin="round";ctx.strokeStyle="#1a1a1a";vide=true}
 function pt(e){var r=cv.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]}
 cv.addEventListener("pointerdown",function(e){bas=true;cv.setPointerCapture(e.pointerId);var p=pt(e);ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(p[0]+.1,p[1]+.1);ctx.stroke();vide=false;e.preventDefault()});
 cv.addEventListener("pointermove",function(e){if(!bas)return;var p=pt(e);ctx.lineTo(p[0],p[1]);ctx.stroke();e.preventDefault()});
 ["pointerup","pointercancel"].forEach(function(n){cv.addEventListener(n,function(){bas=false})});
 taille();return{effacer:taille,vide:function(){return vide},image:function(){return cv.toDataURL("image/png")}}}
