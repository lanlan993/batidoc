// Kazdom — messagerie des annonces privées (22/12/2026, demande de l'utilisateur).
// Une conversation = un intérêt (marches_interets) : l'auteur de l'annonce (particulier ou entreprise) et l'entreprise intéressée.
// Lecture : table messages_annonces (RLS) ; écriture et état seulement par les fonctions de la base (envoyer_message,
// lire_conversation, fermer_conversation, signaler_conversation, mes_conversations). L'entreprise peut envoyer un devis
// dans la conversation : un lien de signature en ligne (signature.js) est créé et posté ; l'auteur le lit et le signe.
// Le particulier n'est jamais nommé auprès de l'entreprise (« Particulier ») et ses coordonnées ne sont jamais montrées.
var CV=null,CVL=[],CVT=null,CVST={};
async function chargerConvs(){if(!S)return CVL;var r=await SB.rpc("mes_conversations");if(!r.error)CVL=r.data||[];majBadgesConv();return CVL}
function convDe(m,e){return CVL.filter(function(c){return c.marche_id==m&&c.entreprise_id==e})[0]}
function pastille(n){return n?' <span class="bdg cv-n">'+n+'</span>':""}
function heureCv(d){d=new Date(d);var a=new Date();return d.toDateString()==a.toDateString()?d.toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"}):d.toLocaleDateString("fr-FR",{day:"numeric",month:"short"})+" "+d.toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"})}
function majBadgesConv(){
 document.querySelectorAll("button[data-cvm]").forEach(function(b){var c=convDe(b.dataset.cvm,b.dataset.cve);b.innerHTML="💬 Discuter"+pastille(c?c.non_lus:0)});
 var L=CVL.filter(function(c){return c.role=="entreprise"}),cc=$("cv_c");
 if(cc){cc.hidden=!L.length;$("cv_l").innerHTML=L.map(function(c){return'<button type="button" class="cv-it'+(c.non_lus?" nl":"")+'" data-cvo="'+c.marche_id+'" data-cvoe="'+c.entreprise_id+'"><span><b>'+esc(c.interlocuteur)+'</b> · <small>'+esc(c.titre)+'</small><br><small class="note">'+esc(c.dernier_texte||c.premier_message||"Vous êtes intéressé par cette annonce.")+'</small></span><span class="cv-d">'+heureCv(c.dernier_message_le)+pastille(c.non_lus)+'</span></button>'}).join("")}
 var nE=L.reduce(function(s,c){return s+c.non_lus},0),q=document.querySelector('.am-q a[href="#marches"]');
 if(q){var b=q.querySelector(".bdg");if(nE){if(!b){b=document.createElement("span");b.className="bdg cv-n";q.appendChild(b)}b.textContent=nE}else if(b)b.remove()}
 var nA=CVL.filter(function(c){return c.role=="auteur"}).reduce(function(s,c){return s+c.non_lus},0),an=$("cv_an");
 if(an){an.hidden=!nA;an.textContent="💬 Vous avez "+nA+" nouveau"+(nA>1?"x":"")+" message"+(nA>1?"s":"")+" : touchez « Discuter » sous l’entreprise."}}
function fermerConv(){clearInterval(CVT);CVT=null;CV=null;var d=$("cv");if(d)d.remove();document.body.classList.remove("cv-on")}
async function ouvrirConv(m,e){await chargerConvs();var c=convDe(m,e);if(!c){alert("Cette conversation n’existe plus.");return}
 fermerConv();CV=c;var d=document.createElement("div");d.className="chp cv";d.id="cv";
 d.innerHTML='<div class="chp-b cv-b" role="dialog" aria-modal="true" aria-labelledby="cv_t"><div class="cv-h"><button type="button" class="cv-x" data-cva="x" aria-label="Fermer la conversation">←</button><div><p class="cv-t" id="cv_t">'+esc(c.interlocuteur)+'</p><small class="note">'+esc(c.titre)+'</small></div></div><div class="cv-m" id="cv_m" aria-live="polite"><p class="cv-sys">Chargement…</p></div><div class="cv-f" id="cv_f"></div></div>';
 document.body.appendChild(d);document.body.classList.add("cv-on");d.onclick=clicConv;piedConv();await chargerMessages(true);
 CVT=setInterval(function(){if(!document.hidden)chargerMessages(false)},8000)}
function piedConv(){var c=CV,f=$("cv_f");if(!c||!f)return;var ent=c.role=="entreprise",h='';
 if(c.ferme)h='<p class="note cv-fe">🔒 Conversation fermée par l’auteur de l’annonce.</p>'+(ent?'':'<div class="cv-a"><button type="button" class="chip" data-cva="rouvrir">Rouvrir la conversation</button></div>');
 else h='<div class="cv-r"><textarea id="cv_s" maxlength="2000" rows="1" placeholder="Votre message…" aria-label="Votre message"></textarea><button type="button" class="btn sm" id="cv_go" data-cva="go">Envoyer</button></div>'
  +'<div class="cv-a">'+(ent?'<button type="button" class="chip" data-cva="devis">📄 Envoyer un devis</button><button type="button" class="chip" data-cva="prep">Préparer un devis</button>':'<button type="button" class="chip" data-cva="fermer">Fermer la conversation</button>')+'<button type="button" class="chip" data-cva="sig">Signaler</button></div>';
 f.innerHTML=h+'<p class="note cv-e" id="cv_e" role="status"></p>';var t=$("cv_s");
 if(t){t.oninput=function(){t.style.height="auto";t.style.height=Math.min(t.scrollHeight,140)+"px"};t.onkeydown=function(e){if(e.key=="Enter"&&(e.ctrlKey||e.metaKey)){e.preventDefault();envoyerConv()}}}}
function bulleCv(x,c){var moi=x.de==c.role,h;
 if(x.devis_code){var st=CVST[x.devis_code]||"",ok=st=="signe";
  h='<b>📄 Devis n° '+esc(x.devis_numero||"")+'</b><br>'+eur(+x.devis_ttc||0)+' TTC<br><small class="cv-st" data-cvst="'+x.devis_code+'">'+libSt(st,moi)+'</small>'
   +'<a class="btn sm'+(moi||ok?" o":"")+'" href="?signer='+x.devis_code+'" target="_blank" rel="noopener">'+(ok?"Voir le devis signé":moi?"Voir le devis envoyé":"Lire et signer le devis")+'</a>';
  return'<div class="cv-bu dv'+(moi?" moi":"")+'">'+h+'<time>'+heureCv(x.created_at)+'</time></div>'}
 return'<div class="cv-bu'+(moi?" moi":"")+'">'+esc(x.texte||"").replace(/\n/g,"<br>")+'<time>'+heureCv(x.created_at)+'</time></div>'}
function libSt(st,moi){return{signe:"✅ Signé",refuse:"❌ Refusé",expire:"Lien expiré",annule:"Lien annulé (devis modifié)",en_attente:moi?"⏳ En attente de signature":"⏳ À signer"}[st]||""}
async function chargerMessages(fin){var c=CV;if(!c)return;
 var r=await SB.from("messages_annonces").select("id,de,texte,devis_code,devis_numero,devis_ttc,created_at").eq("marche_id",c.marche_id).eq("entreprise_id",c.entreprise_id).order("created_at").limit(500);
 var box=$("cv_m");if(CV!==c||!box||r.error)return;var L=r.data||[],cle=L.length+":"+(L.length?L[L.length-1].id:"");
 if(box.dataset.k==cle&&!fin)return;var bas=box.scrollHeight-box.scrollTop-box.clientHeight<60;box.dataset.k=cle;
 var ent=c.role=="entreprise",h='<p class="cv-sys">'+(ent?"Vous êtes intéressé par cette annonce. Écrivez à son auteur ici : ses coordonnées restent privées.":esc(c.interlocuteur)+" est intéressée par votre annonce. Vos coordonnées ne sont jamais montrées : vous choisissez ce que vous écrivez.")+'</p>';
 if(c.premier_message)h+=bulleCv({de:"entreprise",texte:c.premier_message,created_at:c.created_at},c);
 h+=L.map(function(x){return bulleCv(x,c)}).join("");box.innerHTML=h;if(fin||bas)box.scrollTop=box.scrollHeight;
 L.filter(function(x){return x.devis_code&&CVST[x.devis_code]!="signe"}).forEach(function(x){SB.rpc("infos_signature",{p_code:x.devis_code}).then(function(s){var st=s.data&&s.data.statut;if(!st)return;CVST[x.devis_code]=st;
  var el=document.querySelector('[data-cvst="'+x.devis_code+'"]');if(el)el.textContent=libSt(st,x.de==c.role)})});
 if(c.non_lus||fin){c.non_lus=0;await SB.rpc("lire_conversation",{p_marche:c.marche_id,p_entreprise:c.entreprise_id});majBadgesConv()}}
var ERR_CV={conversation_fermee:"La conversation a été fermée par l’auteur de l’annonce.",formule:"La messagerie est incluse dans la formule Équipe.",trop_long:"Message trop long (2 000 caractères au plus).",trop_de_messages:"Trop de messages en peu de temps. Réessayez dans un moment.",devis_invalide:"Ce devis ne peut plus être envoyé (lien annulé, expiré ou devis déjà signé).",interdit:"Action impossible.",introuvable:"Cette conversation n’existe plus."};
function errCv(e){var k=Object.keys(ERR_CV).filter(function(x){return e&&e.message&&e.message.indexOf(x)>-1})[0];return ERR_CV[k]||"Envoi impossible. Vérifiez votre connexion et réessayez."}
async function envoyerConv(){var c=CV,t=$("cv_s"),b=$("cv_go");if(!c||!t||!t.value.trim())return;b.disabled=true;
 var r=await SB.rpc("envoyer_message",{p_marche:c.marche_id,p_entreprise:c.entreprise_id,p_texte:t.value,p_code:null});b.disabled=false;
 if(r.error){$("cv_e").textContent=errCv(r.error);if(/conversation_fermee/.test(r.error.message)){c.ferme=true;piedConv()}return}
 t.value="";t.style.height="";$("cv_e").textContent="";await chargerMessages(true);t.focus()}
function devisDispo(){return(typeof DOCS=="undefined"?[]:DOCS).filter(function(d){return d.type=="devis"&&!d.avenant_de&&(d.statut=="brouillon"||d.statut=="envoye")})}
function choixDevisConv(){var f=$("cv_f"),L=devisDispo();
 f.innerHTML='<p class="cv-t" style="text-align:center">Quel devis envoyer ?</p>'+(L.length?L.map(function(d){return'<button type="button" class="chp-p" data-cvd="'+d.id+'"><span>'+esc(d.numero||"Devis")+(d.objet||(d.chantiers&&d.chantiers.nom)?' — '+esc(d.objet||d.chantiers.nom):'')+'</span><small>'+eur(+d.total_ttc||0)+' TTC</small></button>'}).join("")
  :'<p class="note" style="text-align:center">Aucun devis à envoyer (brouillon ou envoyé, pas encore signé). Préparez d’abord le devis.</p><div class="cv-a"><button type="button" class="chip" data-cva="prep">Préparer un devis</button></div>')
  +'<p class="note" style="text-align:center">Le client recevra un lien pour lire et signer le devis en ligne.</p><button type="button" class="chp-x" data-cva="retour">Annuler</button>'}
// Ouvre le devis dans « Mes documents » (aperçu = copie figée signée), crée ou reprend le lien de signature, le poste, puis revient
async function envoyerDevisConv(id){var c=CV;fermerConv();location.hash="#espace";if(typeof ongletEspace=="function")ongletEspace("docs");
 var i=DOCS.findIndex(function(d){return d.id==id});if(i<0){await docs();i=DOCS.findIndex(function(d){return d.id==id})}if(i<0)return;
 await voirDoc(i);var msg=function(x){$("dv_msg").textContent=x;$("dv_msg").hidden=false};
 await attendre("#dv_sig h3",8000);
 var code=SIGL&&SIGL.statut=="en_attente"&&new Date(SIGL.expire_le)>new Date()?SIGL.code:null;
 if(!code){var r=await SB.rpc("creer_signature",{p_doc:id,p_contenu:'<div class="pdf-s">'+$("dv_s").innerHTML+"</div>",p_particulier:c.interlocuteur=="Particulier"});
  if(r.error){msg(/abonnement_inactif/.test(r.error.message)?"Abonnement requis pour envoyer un devis.":/deja_signe/.test(r.error.message)?"Ce devis est déjà signé.":"Le lien de signature n’a pas pu être créé. Réessayez.");return}
  code=r.data;if(typeof marquerEnvoye=="function")await marquerEnvoye();if(DVF&&DVF.id==id)await signatureDevis(DVF)}
 var r2=await SB.rpc("envoyer_message",{p_marche:c.marche_id,p_entreprise:c.entreprise_id,p_texte:null,p_code:code});
 if(r2.error){msg(errCv(r2.error));return}
 location.hash="#marches";await ouvrirConv(c.marche_id,c.entreprise_id);var e=$("cv_e");if(e)e.textContent="Devis envoyé ✓ Vous serez prévenu par e-mail dès qu’il est signé."}
function prepDevisConv(){var c=CV;if(typeof L!="undefined"&&L.length&&!confirm("Le document ouvert dans « Nouveau document » va être remplacé par un nouveau devis. Pensez à l’enregistrer avant. Continuer ?"))return;
 fermerConv();location.hash="#espace";if(typeof ongletEspace=="function")ongletEspace("doc");$("nw").click();$("type").value="Devis";
 var o=$("obj");if(o){o.value=(c.titre||"").slice(0,300);o.dispatchEvent(new Event("input",{bubbles:true}))}if(typeof tot=="function")tot();
 if(typeof toastDev=="function")toastDev("Une fois le devis enregistré, revenez dans la conversation : « 📄 Envoyer un devis ».")}
async function clicConv(e){var t=e.target.closest("[data-cva],[data-cvd]");if(e.target.id=="cv"){fermerConv();return}if(!t||!CV)return;var k=t.dataset.cva,c=CV;
 if(t.dataset.cvd){envoyerDevisConv(t.dataset.cvd);return}
 if(k=="x"){fermerConv();chargerConvs();return}if(k=="go"){envoyerConv();return}if(k=="devis"){choixDevisConv();return}if(k=="retour"){piedConv();return}if(k=="prep"){prepDevisConv();return}
 if(k=="fermer"||k=="rouvrir"){if(k=="fermer"&&!confirm("Fermer la conversation avec "+c.interlocuteur+" ? L’entreprise ne pourra plus vous écrire. Vous pourrez la rouvrir."))return;
  var r=await SB.rpc("fermer_conversation",{p_marche:c.marche_id,p_entreprise:c.entreprise_id,p_ferme:k=="fermer"});if(r.error){$("cv_e").textContent="Impossible pour le moment. Réessayez.";return}c.ferme=k=="fermer";piedConv();return}
 if(k=="sig"){var mo=prompt("Pourquoi signalez-vous cette conversation ? (propos déplacés, arnaque, démarchage…)");if(mo==null)return;
  var r3=await SB.rpc("signaler_conversation",{p_marche:c.marche_id,p_entreprise:c.entreprise_id,p_motif:mo});
  alert(r3.error?(/deja_signale/.test(r3.error.message)?"Vous avez déjà signalé cette conversation.":"Signalement impossible. Réessayez."):c.role=="auteur"?"Merci. La conversation est signalée et fermée.":"Merci. La conversation est signalée.");
  if(!r3.error&&c.role=="auteur"){c.ferme=true;piedConv()}}}
document.addEventListener("click",function(e){var b=e.target.closest("[data-cvm],[data-cvo]");if(!b)return;e.preventDefault();
 if(b.dataset.cvm)ouvrirConv(b.dataset.cvm,b.dataset.cve);else ouvrirConv(b.dataset.cvo,b.dataset.cvoe)});
document.addEventListener("keydown",function(e){if(e.key=="Escape"&&CV)fermerConv()});
// Mise à jour des pastilles : listes redessinées, changement de page, retour sur l'application, toutes les 45 s
(function(){var ob=new MutationObserver(function(){majBadgesConv()});["m_l","an_l"].forEach(function(i){if($(i))ob.observe($(i),{childList:true})});
 var vu=function(){var h=location.hash;if(S&&(h=="#marches"||h=="#annonces"||h=="#accueil"||h==""))chargerConvs()};
 addEventListener("hashchange",function(){setTimeout(vu,300)});document.addEventListener("visibilitychange",function(){if(!document.hidden)vu()});
 setTimeout(vu,1500);setTimeout(vu,4000);setInterval(function(){if(!document.hidden)vu()},45000)})();
