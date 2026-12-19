// BatiDoc — devis et factures enregistrés en ligne, émission des factures
save=function(){if(!E)return;clearTimeout(T);T=setTimeout(function(){var o={};P.forEach(function(p){o[COL[p]]=$("e_"+p).value});if(EF)o.forme_juridique=EF;SB.from("entreprises").update(o).eq("id",E.id).then(function(){})},800)};
nextNum=function(){var t=$("type").value.toLowerCase(),n=DOCS.filter(function(x){return x.type==t}).length+1;return(t=="facture"?"F":"D")+"-2026-"+("00"+n).slice(-3)};
docs=async function(){
 if(!E){$("dl").innerHTML="";return}
 var r=await SB.from("documents").select("id,type,numero,statut,total_ttc,clients(nom)").eq("entreprise_id",E.id).order("created_at",{ascending:false}).limit(50);
 DOCS=r.data||[];if(typeof bienDemarrer=="function")bienDemarrer();
 $("dl").innerHTML=DOCS.length?DOCS.map(function(d,i){return'<div class="item"><span>'+(d.statut!="brouillon"&&d.type!="devis"?"🔒 ":"")+(d.type=="facture"?"Facture":"Devis")+' '+esc(d.numero)+'<br><small>'+esc((d.clients&&d.clients.nom)||"Sans client")+' · '+eur(+d.total_ttc)+'</small></span><span><button class="chip" data-o="'+i+'">Voir</button> <button class="x" data-r="'+i+'" aria-label="Supprimer">×</button></span></div>'}).join(""):'<div class="empty">Aucun document enregistré</div>'};
async function ens(t,nom,x){var q=await SB.from(t).select("id").eq("entreprise_id",E.id).eq("nom",nom).limit(1);if(q.data&&q.data[0])return q.data[0].id;var n=await SB.from(t).insert(Object.assign({entreprise_id:E.id,nom:nom},x||{})).select("id").single();return n.data&&n.data.id}
$("sv").onclick=async function(){
 var b=$("sv"),k=calc();
 if(LK){b.textContent="Facture émise : non modifiable";setTimeout(function(){b.textContent="Enregistrer ce document"},2500);return}
 if(!E||!AB){b.textContent="Abonnement requis";setTimeout(function(){b.textContent="Enregistrer ce document"},2000);return}
 b.textContent="Enregistrement…";
 var cn=$("cli").value.trim(),ch=$("cha").value.trim(),cid=cn?await ens("clients",cn):null,ca=$("cadr").value.trim(),_a=(cid&&ca)?await SB.from("clients").update({adresse:ca}).eq("id",cid):null,hid=ch?await ens("chantiers",ch,{client_id:cid,territoire:TERR[$("terr").selectedIndex]}):null;
 var d={entreprise_id:E.id,client_id:cid,chantier_id:hid,type:$("type").value.toLowerCase(),numero:$("num").value,territoire:TERR[$("terr").selectedIndex],taux_tva:k.t,remise_pct:k.r,acompte_pct:+$("aco").value||0,total_ht:r2(k.ht),total_tva:r2(k.tv),total_ttc:r2(k.ttc),notes:$("notes").value,periode_travaux:$("trav").value.trim()||null,delai_paiement:+$("delai").value||0,validite_jours:+$("val").value||30};
 var r=await SB.from("documents").upsert(d,{onConflict:"entreprise_id,type,numero"}).select("id").single();
 if(r.error){if(/limite_essentiel/.test(r.error.message))alert("Vous avez atteint les 10 nouveaux documents du mois inclus dans la formule Essentiel. Passez à la formule Pro pour des documents illimités, ou attendez le mois prochain.");b.textContent=/émise/.test(r.error.message)?"Document verrouillé":/limite_essentiel/.test(r.error.message)?"Limite du mois atteinte":/abonnement_inactif/.test(r.error.message)?"Abonnement requis":"Erreur, réessayez";setTimeout(function(){b.textContent="Enregistrer ce document"},2500);return}
 await SB.from("lignes_document").delete().eq("document_id",r.data.id);
 if(L.length)await SB.from("lignes_document").insert(L.map(function(l,i){return{document_id:r.data.id,position:i,designation:l.l,unite:l.u,quantite:l.q,prix_unitaire:l.p}}));
 await docs();b.textContent="Enregistré ✓";setTimeout(function(){b.textContent="Enregistrer ce document"},1500)};
// Mes documents : « Voir » affiche le document ici même ; « Modifier » l'ouvre dans l'éditeur.
var DVF=null,DVI=null;
function chargerDoc(f){$("type").value=f.type=="facture"?"Facture":"Devis";$("num").value=f.numero;$("cli").value=f.clients?f.clients.nom:"";$("cha").value=f.chantiers?f.chantiers.nom:"";$("terr").selectedIndex=Math.max(0,TERR.indexOf(f.territoire));$("tva").value=String(+f.taux_tva);$("rem").value=+f.remise_pct;$("aco").value=+f.acompte_pct;$("notes").value=f.notes||"";$("cadr").value=(f.clients&&f.clients.adresse)||"";$("trav").value=f.periode_travaux||"";$("delai").value=String(f.delai_paiement==null?30:f.delai_paiement);$("val").value=String(f.validite_jours||30);DATEDOC=f.date_emission||f.created_at||null;LK=f.type!="devis"&&f.statut!="brouillon";
 L=f.lignes_document.slice().sort(function(a,b){return a.position-b.position}).map(function(l){return{l:l.designation,u:l.unite,p:+l.prix_unitaire,q:+l.quantite}})}
function etatEditeur(){var o={L:L,LK:LK,D:DATEDOC};["type","num","cli","cha","tva","rem","aco","notes","cadr","trav","delai","val"].forEach(function(i){o[i]=$(i).value});o.terr=$("terr").selectedIndex;return o}
function remettreEditeur(o){["type","num","cli","cha","tva","rem","aco","notes","cadr","trav","delai","val"].forEach(function(i){$(i).value=o[i]});$("terr").selectedIndex=o.terr;L=o.L;LK=o.LK;DATEDOC=o.D;lines()}
function fermerDoc(){DVF=null;DVI=null;$("dv").hidden=true;document.querySelectorAll("#dl .item").forEach(function(x){x.classList.remove("sel")})}
async function voirDoc(i){var f=(await SB.from("documents").select("*,clients(nom,email,telephone,adresse),chantiers(nom),lignes_document(*)").eq("id",DOCS[i].id).single()).data;if(!f)return;
 var avant=etatEditeur();chargerDoc(f);lines();var html=$("sheet").innerHTML,mq=MQ.slice();remettreEditeur(avant);$("dv_mq").hidden=!mq.length;$("dv_mq").textContent=mq.length?"À compléter pour un document conforme : "+mq.join(", ")+". Touchez « Modifier » (ou « Mon entreprise ») pour les ajouter.":"";
 var bloque=f.type!="devis"&&f.statut!="brouillon";
 DVF=f;DVI=DOCS[i].id;$("dv_t").textContent=(f.type=="facture"?"Facture ":"Devis ")+f.numero;$("dv_s").innerHTML=html;$("dv_mod").hidden=bloque;$("dv_lk").hidden=!bloque;$("dv").hidden=false;if(typeof preparerPartage=="function")preparerPartage();
 document.querySelectorAll("#dl .item").forEach(function(x,j){x.classList.toggle("sel",j==i)});$("dv").scrollIntoView({behavior:"smooth",block:"start"})}
$("dl").onclick=async function(e){
 var o=e.target.dataset.o,r=e.target.dataset.r;
 if(o!=null)voirDoc(+o);
 if(r!=null){if(DOCS[+r].id==DVI)fermerDoc();await SB.from("documents").delete().eq("id",DOCS[+r].id);docs()}};
// « Modifier » : on reste dans « Mes documents » et on modifie sur place.
// Le brouillon de « Nouveau document » est mis de côté puis remis à la fin.
var ED_AVANT=null,ED_ID=null;
$("dv_mod").onclick=function(){if(!DVF)return;ED_AVANT=etatEditeur();ED_ID=DVI;chargerDoc(DVF);lines();$("ed_t").textContent="Modifier : "+$("dv_t").textContent;fermerDoc();EDIT=true;ongletEspace("docs");scrollTo({top:0,behavior:"smooth"})};
async function finirEdition(rouvrir){if(!EDIT)return;EDIT=false;if(ED_AVANT)remettreEditeur(ED_AVANT);ED_AVANT=null;var id=ED_ID;ED_ID=null;
 if(rouvrir){ongletEspace("docs");await docs();var i=DOCS.findIndex(function(d){return d.id==id});if(i>-1)voirDoc(i)}}
$("ed_x").onclick=function(){finirEdition(true)};
$("dv_x").onclick=fermerDoc;
$("nw").addEventListener("click",function(){LK=false;$("notes").value=""});
var emT;function emR(){var b=$("em");b.dataset.c="";b.textContent="Émettre la facture"}
$("em").onclick=async function(){var b=$("em");
 if($("type").value!="Facture"){b.textContent="Réservé aux factures";setTimeout(emR,2000);return}
 if(LK){b.textContent="Déjà émise";setTimeout(emR,2000);return}
 if(b.dataset.c!="1"){b.dataset.c="1";b.textContent="Confirmer : plus modifiable";emT=setTimeout(emR,4000);return}
 clearTimeout(emT);emR();await $("sv").onclick();
 var r=await SB.from("documents").update({statut:"envoye"}).eq("entreprise_id",E.id).eq("type","facture").eq("numero",$("num").value);
 if(!r.error){LK=true;await docs();b.textContent="Facture émise 🔒";setTimeout(emR,2500)}};
