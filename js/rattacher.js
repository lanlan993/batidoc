// BatiDoc — « Nouveau document » : facture, avoir ou avenant RATTACHÉ à un document existant (choix de l'utilisateur, 19/12/2026).
// Facture : un devis ACCEPTÉ ; avoir et avenant : une facture ÉMISE. On ouvre ensuite le document dans « Mes documents »
// et on reprend le parcours existant (Facturation du devis, Faire un avoir, Créer un avenant).
var RAT=null;
var RAT_T={Facture:{q:"À quel devis rattacher la facture ?",vide:"Aucun devis accepté pour l’instant. Le client doit d’abord accepter le devis : signature en ligne, ou « Le client a accepté » dans « Mes documents »."},
 Avoir:{q:"À quelle facture émise rattacher l’avoir ?",vide:"Aucune facture émise pour l’instant. Un avoir corrige toujours une facture émise."},
 Avenant:{q:"À quelle facture émise rattacher l’avenant ?",vide:"Aucune facture émise pour l’instant. Un avenant se fait depuis une facture émise (ou, dans « Mes documents », depuis un devis accepté)."}};
function ratChoix(t){var ds=(typeof DOCS!="undefined"&&DOCS)||[],ok=[],att=[];
 if(t=="Facture")ds.forEach(function(d){if(d.type!="devis"||d.avenant_de)return;if(d.statut=="accepte")ok.push(d);else if(d.statut=="envoye"||lienEnCours(d))att.push(d)});
 else ds.forEach(function(d){if(d.type=="facture"&&!/^BR-/.test(d.numero||""))ok.push(d)});
 return{ok:ok,att:att}}
function ratLib(d){return(d.numero||"")+(d.clients&&d.clients.nom?" · "+d.clients.nom:"")+" · "+eur(+d.total_ttc||0)}
function ratOuvrir(t){RAT=t;document.body.classList.add("rat-on");var b=$("rat"),c=ratChoix(t),h='<p class="rat-q">'+RAT_T[t].q+'</p>';
 if(!S)h+='<p class="note">Connectez-vous pour retrouver vos devis et vos factures.</p>';
 else if(!c.ok.length)h+='<p class="note">'+RAT_T[t].vide+'</p>';
 else h+='<select id="rat_s" aria-label="'+RAT_T[t].q+'">'+c.ok.map(function(d){return'<option value="'+d.id+'">'+esc(ratLib(d))+'</option>'}).join("")+(c.att.length?'<optgroup label="En attente d’acceptation du client">'+c.att.map(function(d){return'<option disabled>'+esc(ratLib(d))+'</option>'}).join("")+'</optgroup>':'')+'</select>';
 if(S&&c.att.length&&!c.ok.length)h+='<p class="note">Devis envoyés, en attente : '+c.att.map(function(d){return esc(d.numero)}).join(", ")+'.</p>';
 h+='<div class="row">'+(S&&c.ok.length?'<button class="btn sm" type="button" id="rat_go">Continuer</button>':'')+'<button class="btn o sm" type="button" id="rat_x">Revenir au devis</button></div><p class="note" id="rat_m" hidden></p>';
 b.innerHTML=h;b.hidden=false}
function ratFermer(){RAT=null;document.body.classList.remove("rat-on");$("rat").hidden=true;$("rat").innerHTML=""}
function attendre(sel,ms){return new Promise(function(ok){var t0=Date.now();(function v(){var e=document.querySelector(sel);if(e&&!e.closest("[hidden]"))return ok(e);if(Date.now()-t0>ms)return ok(null);setTimeout(v,100)})()})}
async function ratContinuer(){var t=RAT,id=$("rat_s")&&$("rat_s").value;if(!id)return;ratFermer();$("type").value="Devis";emR();
 ongletEspace("docs");var i=DOCS.findIndex(function(d){return d.id==id});if(i<0){await docs();i=DOCS.findIndex(function(d){return d.id==id})}if(i<0)return;
 await voirDoc(i);var msg=function(x){$("dv_msg").textContent=x;$("dv_msg").hidden=false};
 if(t=="Facture"){var s=await attendre("#dv_suivi .btn",5000);if(s){$("dv_suivi").scrollIntoView({block:"start"});msg(SV&&SV.auto?"La facture de tout le devis est déjà prête : touchez « Voir la facture ». Ou choisissez un acompte ou une situation à la place.":"Choisissez la facture dans « Facturation du devis » : tout le devis, acompte, situation ou solde.")}return}
 if(t=="Avoir"){var a=await attendre("#dv_av",3000);if(a)a.click();else msg("Cette facture ne peut plus recevoir d’avoir (déjà entièrement annulée).");return}
 if(t=="Avenant"){var c=await attendre('#dv_avn [data-sa="creer"]',5000);if(c)c.click();else msg("Pas d’avenant possible sur cette facture (devis refusé).")}}
(function(){var av=$("type").onchange;
 $("type").onchange=function(){var v=$("type").value;if(v!="Devis"){if(EDIT){$("type").value="Devis";return}if(!CUR||CUR.type=="devis"){ratOuvrir(v);return}}ratFermer();av&&av.apply(this,arguments)};
 $("rat").onclick=function(e){if(e.target.id=="rat_go")ratContinuer();else if(e.target.id=="rat_x"){ratFermer();$("type").value="Devis";emR()}};
 $("nw").addEventListener("click",ratFermer)})();
