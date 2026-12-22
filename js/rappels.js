// Rappels (19/12/2026) : carte « 🔔 À faire » en tête de « Mes documents » (#rap), recalculée à chaque docs().
// Factures préparées à émettre, factures en retard de paiement (SUIVI de paiements.js), devis envoyés sans réponse
// depuis RAP_J jours ou plus (documents.envoye_le, rempli par la base au passage à « envoyé »). Pastille du nombre
// sur l'onglet « Mes documents ». Aucun envoi automatique : « Message » prépare un texte de relance à partager.
var RAP_J=15,RAPL=[];
function joursDepuis(d){if(!d)return 0;return Math.floor((new Date(aujourdhui()+"T12:00:00")-new Date(String(d).slice(0,10)+"T12:00:00"))/864e5)}
function listeRappels(docs,suivi){var l=[];
 docs.forEach(function(d){if(d.type=="facture"&&d.statut=="brouillon")l.push({k:"emettre",id:d.id,o:1,t:"📝 "+nomDoc(d)+" : à vérifier et émettre",s:((d.clients&&d.clients.nom)||"Sans client")+" · "+eur(+d.total_ttc)})});
 Object.keys(suivi||{}).forEach(function(k){var s=suivi[k],j=joursRetard(s);if(j)l.push({k:"retard",id:s.id,o:0,j:j,t:"⏰ "+nomDoc(Object.assign({type:"facture"},s))+" : en retard de "+j+" jour"+(j>1?"s":""),s:(s.client_nom||"Sans client")+" · reste "+eur(s.reste)})});
 docs.forEach(function(d){if(d.type!="devis"||(d.statut!="envoye"&&!(d.statut=="brouillon"&&lienEnCours(d))))return;var j=joursDepuis(d.envoye_le||d.created_at);
  if(j>=RAP_J)l.push({k:"devis",id:d.id,o:2,j:j,t:"💬 "+nomDoc(d)+" : sans réponse depuis "+j+" jours",s:((d.clients&&d.clients.nom)||"Sans client")+" · "+eur(+d.total_ttc)})});
 return l.sort(function(a,b){return a.o-b.o||(b.j||0)-(a.j||0)})}
function texteRelanceDevis(d){var ent=(E&&E.nom)||"";return"Bonjour,\n\nJe me permets de revenir vers vous au sujet de notre devis n° "+d.numero+" du "+dFr(d.created_at)+", d’un montant de "+eur(+d.total_ttc)+" TTC.\n\nAvez-vous pu en prendre connaissance ? Je reste à votre disposition pour toute question ou pour l’adapter si besoin.\n\nCordialement,\n"+ent}
function rappels(){var c=$("rap");if(!c||!E)return;RAPL=listeRappels(DOCS||[],typeof SUIVI=="object"?SUIVI:{});
 var tab=document.querySelector('#es_tabs [data-es="docs"]');if(tab){var b=tab.querySelector(".bdg");if(!b){b=document.createElement("span");b.className="bdg";tab.appendChild(b)}b.textContent=RAPL.length>9?"9+":String(RAPL.length);b.hidden=!RAPL.length;b.setAttribute("aria-label",RAPL.length+" chose"+(RAPL.length>1?"s":"")+" à faire")}
 if(!RAPL.length){c.hidden=true;c.innerHTML="";return}
 c.innerHTML='<h2>🔔 À faire</h2>'+RAPL.map(function(r,i){return'<div class="item rap-'+r.k+'"><span>'+esc(r.t)+'<br><small>'+esc(r.s)+'</small></span><span class="cl-b">'+(r.k=="devis"?'<button class="chip" type="button" data-rp="mail" data-n="'+i+'">E-mail</button><button class="chip" type="button" data-rp="msg" data-n="'+i+'">Message</button>':'')+'<button class="chip" type="button" data-rp="voir" data-n="'+i+'">'+(r.k=="retard"?"Relancer":r.k=="emettre"?"Émettre":"Voir")+'</button></span></div>'}).join("")
  +'<p class="note" id="rap_m" role="status"></p>';c.hidden=false}
$("rap").onclick=async function(e){var k=e.target.dataset.rp;if(!k)return;var r=RAPL[+e.target.dataset.n];if(!r)return;var i=DOCS.findIndex(function(d){return d.id==r.id});
 if(k=="voir"){if(i<0)return;await voirDoc(i);var el=r.k=="retard"?$("dv_pay"):r.k=="emettre"?$("dv_em"):$("dv_etat");if(el&&!el.hidden)el.scrollIntoView({block:"center"});return}
 // Relance du devis par e-mail, envoyée par Kazdom
 if(k=="mail"&&i>-1){var d=DOCS[i],m2=$("rap_m");composerEmail({doc:d.id,to:(d.clients&&d.clients.email)||"",sujet:"Relance — devis "+d.numero+((E&&E.nom)?" — "+E.nom:""),texte:texteRelanceDevis(d),titre:"Relancer le devis par e-mail",
  ok:function(a,cp){garderEmailClient(d.client_id,a);if(d.clients)d.clients.email=a;m2.textContent="✅ Relance du devis "+d.numero+" envoyée à "+a+(cp?" (copie envoyée)":"")+"."},
  autre:function(a,s2,t2){ouvrirLien("mailto:"+encodeURIComponent(a)+"?subject="+encodeURIComponent(s2)+"&body="+encodeURIComponent(t2),false)}});return}
 if(k=="msg"&&i>-1){var t=texteRelanceDevis(DOCS[i]),m=$("rap_m");
  if(navigator.share){try{await navigator.share({text:t});return}catch(x){if(x&&x.name=="AbortError")return}}
  try{await navigator.clipboard.writeText(t);m.textContent="Message de relance copié : collez-le dans un e-mail, un SMS ou WhatsApp."}catch(x){m.textContent=t}}};
