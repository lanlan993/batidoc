// Kazdom — devis et factures enregistrés en ligne, émission des factures
save=function(){if(!E)return;clearTimeout(T);T=setTimeout(function(){var o={};P.forEach(function(p){o[COL[p]]=$("e_"+p).value});o.tva_debits=$("e_tvad").checked;o.notif_signature=$("e_notsig").checked;o.relances_auto=$("e_rauto").checked;E.relances_auto=o.relances_auto;if(EF)o.forme_juridique=EF;o.iban=ibanNorm(o.iban)||null;o.bic=ibanNorm(o.bic)||null;if(o.iban&&!ibanOk(o.iban))delete o.iban;if(o.bic&&!bicOk(o.bic))delete o.bic;Object.assign(E,o);SB.from("entreprises").update(o).eq("id",E.id).then(function(){})},800)};
// Numérotation sans trou (règles dans la base) : devis numérotés à l'enregistrement,
// factures et avoirs numérotés seulement à l'émission (brouillon = numéro interne BR-…, jamais affiché).
nextNum=function(){return""};
var TYPES={devis:"Devis",facture:"Facture",avoir:"Avoir"};
function nomDoc(d){if(d.type=="devis"&&d.avenant_numero)return"Avenant "+d.numero;var b=d.type=="facture"&&d.type_facture=="acompte"?"Facture d’acompte":d.type=="facture"&&d.type_facture=="situation"?"Situation n° "+(d.situation_numero||1):d.type=="facture"&&d.type_facture=="solde"?"Facture de solde":TYPES[d.type];return b+(/^BR-/.test(d.numero)?(d.type=="facture"?" (à émettre)":" (brouillon)"):" "+d.numero)}
function numBrouillon(){var c="ABCDEFGHJKLMNPQRSTUVWXYZ23456789",r="BR-";for(var i=0;i<12;i++)r+=c[Math.floor(Math.random()*c.length)];return r}
// Dossiers de « Mes documents » (choix de l'utilisateur, 19/12/2026) :
// « Devis » en 3 groupes : Brouillon, Envoyé (ou lien de signature en cours), Accepté (+ Refusé s'il y en a).
// « Factures » : un devis ACCEPTÉ (signé en ligne ou accepté à la main), ou qui a déjà une facture, rangé PAR CHANTIER :
// le devis, puis dessous (↳) ses factures, avenants et avoirs, du plus ancien au plus récent. Un devis accepté est aux deux endroits.
// DLF = dossier ouvert, gardé pour la session. Chaque ligne porte data-i = place dans DOCS.
var DLF=sessionStorage.getItem("bd_dlf")||"",DVX=-1;if(DLF=="devis"||DLF=="factures")DLF="chantiers";
function lienEnCours(d){return(d.signatures_devis||[]).some(function(x){return x.statut=="en_attente"&&(!x.expire_le||new Date(x.expire_le)>new Date())})}
function devisSeul(d){return d.type=="devis"&&!d.avenant_numero&&!d.avenant_de}
// Choix de l'utilisateur (19/12/2026) : un devis accepté devient une facture (préparée par la base, `facture_auto`) ;
// le dossier « Factures » ne montre plus de ligne « Devis » : factures, avoirs et avenants rangés sous le nom du chantier.
function dans(d,k){return k=="chantiers"||(k=="encaisser"&&d.type=="facture")}
function dossierDe(d){return"chantiers"}
function groupeDevis(d){return d.statut=="accepte"?"acc":d.statut=="refuse"?"ref":(d.statut=="envoye"||lienEnCours(d))?"env":"bro"}
// Autres dossiers (À encaisser, Clients, Dépenses, Salariés) : CLASSEURS_EXT[clé] = {titre, u (unité), nb(), rendu(), sous() facultatif
// (texte sous le titre à la place du nombre), ordre facultatif (plus petit = plus haut, 10 par défaut)}
var CLASSEURS_EXT={};
// k = "" : aucun dossier ouvert, on voit tous les dossiers ; un dossier ouvert cache les autres (choix de l'utilisateur, 21/12/2026)
function ouvrirClasseur(k){DLF=k===""?"":CLASSEURS_EXT[k]?k:"chantiers";sessionStorage.setItem("bd_dlf",DLF);listeDocs()}
function ligneDoc(d,i,sub){var em=(d.statut!="brouillon"&&d.type!="devis")||(d.type=="devis"&&d.statut=="accepte");return'<div class="item'+(sub?" sub":"")+(i==DVX?" sel":"")+'" data-i="'+i+'"><span>'+(sub?"↳ ":"")+(em?"🔒 ":"")+esc(nomDoc(d))+(d.type=="devis"&&d.statut=="accepte"?" ✅ accepté":d.type=="devis"&&d.statut=="refuse"?" · refusé":d.type=="devis"&&lienEnCours(d)?" · ⏳ en signature":devisSeul(d)&&d.statut=="envoye"?" · 📨 envoyé":devisSeul(d)?" · brouillon":"")+'<br><small>'+esc((d.clients&&d.clients.nom)||"Sans client")+' · '+eur((d.type=="avoir"?-1:1)*d.total_ttc)+'</small></span><span><button class="chip" data-o="'+i+'" aria-expanded="'+(i==DVX&&!$("dv").hidden)+'">'+(i==DVX&&!$("dv").hidden?"Fermer":"Voir")+'</button></span></div>'}
// UN SEUL DOSSIER « CHANTIERS » (choix de l'utilisateur, 20/12/2026) : chaque chantier est un sous-dossier repliable avec TOUT
// ce qui le concerne, dans l'ordre : devis, avenants, factures, avoirs. Clé : chantier du devis d'origine (`chantier_id`), sinon le sien,
// sinon « Sans chantier » (rangé en dernier). Ouvert : touché (sessionStorage `bd_dlo`), contient le document affiché, ou seul ; localStorage
// `bd_dlo` = « tous » les ouvre tous (tests). Chantiers rangés du plus récemment actif au plus ancien.
function groupesChantiers(){var pos={},grp={},ordre=[];DOCS.forEach(function(d,i){pos[d.id]=i});
 var racine=function(d){if(devisSeul(d))return d.id;var o=d.avenant_de||d.devis_origine;if(!o&&d.facture_origine&&pos[d.facture_origine]!=null){var fo=DOCS[pos[d.facture_origine]];o=fo.devis_origine||fo.avenant_de}return o||null};
 DOCS.forEach(function(d,i){var r=racine(d),dv=r&&pos[r]!=null?DOCS[pos[r]]:null,ob=((dv&&dv.objet)||d.objet||"").trim(),k=(dv&&dv.chantier_id)||d.chantier_id||(ob?"obj:"+ob.toLowerCase():"_");
  if(!grp[k]){grp[k]={k:k,l:[],p:dv||d,der:"",ob:ob};ordre.push(k)}var G=grp[k];G.l.push(i);if(dv&&!G.p.chantiers)G.p=dv;if(String(d.created_at||"")>G.der)G.der=String(d.created_at||"")});
 return ordre.map(function(k){return grp[k]}).sort(function(a,b){return(a.k=="_")-(b.k=="_")||b.der.localeCompare(a.der)})}
function rangDoc(d){return devisSeul(d)?0:d.type=="devis"?1:d.type=="facture"?2:3}
function listeDocs(){if(DLF&&DLF!="chantiers"&&!CLASSEURS_EXT[DLF])DLF="chantiers";var GS=groupesChantiers();
 $("dl_f").innerHTML=[["chantiers","Chantiers"]].concat(Object.keys(CLASSEURS_EXT).sort(function(a,b){return(CLASSEURS_EXT[a].ordre||10)-(CLASSEURS_EXT[b].ordre||10)}).map(function(k){return[k,CLASSEURS_EXT[k].titre]})).map(function(x){var X=CLASSEURS_EXT[x[0]],n=X?X.nb():GS.length,u=X?X.u:" chantier";return'<button type="button" class="dos'+(DLF==x[0]?" on":"")+'" data-dlf="'+x[0]+'" aria-pressed="'+(DLF==x[0])+'"'+(DLF&&DLF!=x[0]?" hidden":"")+'><span aria-hidden="true">📁</span>'+x[1]+'<small>'+(X&&X.sous?X.sous():n==null?"…":n+u+(n>1?'s':''))+'</small></button>'}).join("")+(DLF?'<button type="button" class="btn o sm dl-ret" data-dlr="1">← Tous les dossiers</button>':"");
 $("dl_f").classList.toggle("un",!!DLF);$("dl_n").textContent=DLF?"Touchez « Voir » pour afficher un document, et encore une fois pour le fermer.":"Touchez un dossier pour l’ouvrir.";
 $("dl_n").hidden=!!CLASSEURS_EXT[DLF];if($("paie"))$("paie").hidden=DLF!="encaisser";if(!DLF){$("dl").innerHTML="";return}if(CLASSEURS_EXT[DLF]){$("dl").innerHTML=CLASSEURS_EXT[DLF].rendu();return}
 var h="",ouv=sousOuverts(),tous=(function(){try{return localStorage.getItem("bd_dlo")=="tous"}catch(x){return false}})();
 GS.forEach(function(G){var p=G.p,ch=(p.chantiers&&p.chantiers.nom)||(DOCS[G.l[0]].chantiers&&DOCS[G.l[0]].chantiers.nom),cle="ch:"+G.k,
   o=tous||ouv[cle]||GS.length==1||G.l.indexOf(DVX)>-1,nb=[0,0,0,0];
  G.l.forEach(function(j){nb[rangDoc(DOCS[j])]++});
  G.l.sort(function(a,b){return rangDoc(DOCS[a])-rangDoc(DOCS[b])||String(DOCS[a].created_at||"").localeCompare(String(DOCS[b].created_at||""))||b-a});
  var cpt=nb.map(function(n,r){return n?n+" "+["devis","avenant","facture","avoir"][r]+(n>1&&r?"s":""):""}).filter(Boolean).join(" · ");
  h+='<details class="dl-sf" data-sf="'+esc(cle)+'"'+(o?' open':'')+'><summary class="dl-g dl-ch"><span class="dl-sn">🏗️ '+(G.k=="_"?"Sans chantier":esc(ch||G.ob||"Chantier sans nom"))+'</span><small>'+esc((p.clients&&p.clients.nom)||"Sans client")+' · '+cpt+'</small></summary>'
   +G.l.map(function(j){return ligneDoc(DOCS[j],j,false)}).join("")+'</details>'});
 $("dl").innerHTML=h||'<div class="empty">Aucun document pour l’instant</div>';if(typeof pastillesPaiement=="function"&&typeof SUIVI=="object"&&SUIVI)pastillesPaiement()}
$("dl_f").onclick=function(e){if(e.target.closest("[data-dlr]")){ouvrirClasseur("");$("dl_f").scrollIntoView({block:"nearest"});return}var b=e.target.closest("[data-dlf]");if(b)ouvrirClasseur(b.dataset.dlf)};
function sousOuverts(){try{return JSON.parse(sessionStorage.getItem("bd_dlo")||"{}")}catch(x){return{}}}
$("dl").addEventListener("click",function(e){var sm=e.target.closest(".dl-sf>summary");if(!sm)return;var t=sm.parentNode,o=sousOuverts();if(!t.open)o[t.dataset.sf]=1;else delete o[t.dataset.sf];try{sessionStorage.setItem("bd_dlo",JSON.stringify(o))}catch(x){}});
docs=async function(){
 if(!E){$("dl").innerHTML="";$("dl_f").innerHTML="";return}
 var r=await SB.from("documents").select("id,type,numero,statut,total_ttc,type_facture,situation_numero,avenant_numero,avenant_de,avenant_depuis,devis_origine,facture_origine,facture_auto,created_at,objet,envoye_le,chantier_id,client_id,clients(nom,email),chantiers(nom),signatures_devis(statut,expire_le)").eq("entreprise_id",E.id).order("created_at",{ascending:false}).limit(300);
 DOCS=r.data||[];var fac={};DOCS.forEach(function(d){if(d.type=="facture"&&d.devis_origine)fac[d.devis_origine]=1});DOCS.forEach(function(d){d._fac=!!fac[d.id]});
 if(typeof bienDemarrer=="function")bienDemarrer();
 DVX=DOCS.findIndex(function(d){return d.id==DVI});if(DVX>-1&&!CLASSEURS_EXT[DLF]&&!dans(DOCS[DVX],DLF)){DLF=dossierDe(DOCS[DVX]);sessionStorage.setItem("bd_dlf",DLF)}
 listeDocs();if(typeof resumePaiements=="function")await resumePaiements();if(typeof rappels=="function")rappels()};
async function ens(t,nom,x){var q=await SB.from(t).select("id").eq("entreprise_id",E.id).eq("nom",nom).limit(1);if(q.data&&q.data[0])return q.data[0].id;var n=await SB.from(t).insert(Object.assign({entreprise_id:E.id,nom:nom},x||{})).select("id").single();return n.data&&n.data.id}
function svR(t){var b=$("sv");b.textContent=t;setTimeout(function(){b.textContent="Enregistrer ce document"},2500)}
$("sv").onclick=async function(){
 var b=$("sv"),k=calc(),t=$("type").value.toLowerCase();
 if(LK){svR("Document émis : non modifiable");return false}
 if(!E||!AB){svR("Abonnement requis");return false}
 if(t=="avoir"&&!(CUR&&CUR.orig)){svR("Un avoir se fait depuis une facture émise");return false}
 if(t=="facture"&&!(CUR&&CUR.dev)){svR("Une facture se fait depuis un devis");return false}
 if(t=="devis"&&!(CUR&&CUR.avDe)&&!$("cha").value.trim()){svR("Indiquez le chantier du devis");$("cho_n").classList.add("err");($("cha_sw").hidden?$("cha"):$("cha_s")).focus();return false}
 if(CUR&&CUR.type!=t)CUR=null;
 b.textContent="Enregistrement…";
 var cn=$("cli").value.trim(),ch=$("cha").value.trim(),cid=cn?await ens("clients",cn):null,ca=$("cadr").value.trim(),sd=$("csiren").value.replace(/\D/g,""),sn=sd.length==14?sd.slice(0,9):sd.length==9?sd:null,cu=Object.assign(ca?{adresse:ca}:{},sn?{siren:sn}:{}),_a=(cid&&Object.keys(cu).length)?await SB.from("clients").update(cu).eq("id",cid):null,hid=ch?await ens("chantiers",ch,{client_id:cid,territoire:TERR[$("terr").selectedIndex]}):null;
 var d={client_id:cid,chantier_id:hid,territoire:TERR[$("terr").selectedIndex],taux_tva:k.t,remise_pct:k.r,acompte_pct:t=="avoir"?0:(+$("aco").value||0),total_ht:r2(k.ht),total_tva:r2(k.tv),total_ttc:r2(k.ttc),notes:$("notes").value,objet:$("obj").value.trim()||null,periode_travaux:$("trav").value.trim()||null,delai_paiement:+$("delai").value||0,validite_jours:+$("val").value||30,dechets_sans:$("dch_sans").checked,nature_operation:$("nat").value,autoliquidation:autoliq(),dechets_quantite:$("dch_q").value.trim()||null,dechets_tri:$("dch_tri").value.trim()||null,dechets_collecte:($("dch_col").value.trim()||$("e_dech").value.trim())||null,dechets_cout:$("dch_cout").value===""?null:+$("dch_cout").value},r,tf=t=="facture"?tfac():"normale",sit=tf=="situation"||tf=="solde";
 Object.assign(d,{type_facture:tf,devis_origine:t=="facture"&&CUR&&CUR.dev||null,situation_numero:tf=="situation"?(CUR.sit||1):null,retenue_pct:sit?Math.min(5,Math.max(0,+$("rg").value||0)):0,acompte_deduit:sit?k.ded:0});
 if(CUR&&CUR.id)r=await SB.from("documents").update(d).eq("id",CUR.id).select("id,numero").single();
 else{var n;if(t=="devis"&&CUR&&CUR.avDe){n="AV-"+numBrouillon().slice(3);d.avenant_de=CUR.avDe;d.avenant_depuis=CUR.avF||null}else if(t=="devis"){var q=await SB.rpc("prochain_numero_devis",{p_entreprise:E.id});if(q.error){svR(/abonnement_inactif/.test(q.error.message)?"Abonnement requis":"Erreur, réessayez");return false}n=q.data}else n=numBrouillon();
  Object.assign(d,{entreprise_id:E.id,type:t,numero:n});if(t=="avoir")d.facture_origine=CUR.orig;
  r=await SB.from("documents").insert(d).select("id,numero").single()}
 if(r.error){var m=r.error.message;if(/devis_signe/.test(m)){svR("Devis signé : non modifiable");return false}if(/avenant_facture/.test(m)){svR("Avenant déjà facturé : non modifiable");return false}if(/avenant_sans_facture/.test(m)){svR("Avenant : devis signé ou facture émise requis");return false}if(/devis_/.test(m)){svR(/devis_requis/.test(m)?"Une facture se fait depuis un devis":"Devis d’origine introuvable");return false}if(/limite_essentiel/.test(m))alert("Vous avez atteint les 10 nouveaux devis du mois inclus dans la formule Essentiel. Vos factures restent illimitées. Passez à la formule Pro pour des devis illimités, ou attendez le mois prochain.");svR(/émis|emission_requise/.test(m)?"Document verrouillé":/limite_essentiel/.test(m)?"Limite du mois atteinte":/abonnement_inactif/.test(m)?"Abonnement requis":/avoir_sans_facture/.test(m)?"Facture d’origine introuvable":"Erreur, réessayez");return false}
 var num=/^BR-/.test(r.data.numero)?"":r.data.numero;
 CUR=Object.assign({},CUR||{},{id:r.data.id,type:t,num:num,tf:tf});$("num").value=num;if(EDIT)ED_ID=r.data.id;
 await SB.from("lignes_document").delete().eq("document_id",r.data.id);
 if(L.length)await SB.from("lignes_document").insert(L.map(function(l,i){return{document_id:r.data.id,position:i,designation:l.l,unite:l.t?"":l.u,quantite:l.t?0:l.q,prix_unitaire:l.t?0:l.p,avancement:l.t||l.a==null?null:l.a,deja_facture:l.t||l.a==null?null:(l.df||0),titre:!!l.t,source_avenant:t=="facture"&&l.av||null}}));
 await docs();tot();b.textContent="Enregistré ✓";setTimeout(function(){b.textContent="Enregistrer ce document"},1500);return true};
// Mes documents : « Voir » affiche le document ici même ; « Modifier » l'ouvre dans l'éditeur.
var DVF=null,DVI=null;
function chargerDoc(f){$("type").value=TYPES[f.type];$("num").value=/^BR-/.test(f.numero)?"":f.numero;$("cli").value=f.clients?f.clients.nom:"";$("cha").value=f.chantiers?f.chantiers.nom:"";$("terr").selectedIndex=Math.max(0,TERR.indexOf(f.territoire));$("tva").value=String(+f.taux_tva);$("rem").value=+f.remise_pct;$("aco").value=+f.acompte_pct;$("notes").value=f.notes||"";$("cadr").value=(f.clients&&f.clients.adresse)||"";$("csiren").value=(f.clients&&f.clients.siren)||"";$("nat").value=f.nature_operation||"services";$("trav").value=f.periode_travaux||"";$("obj").value=f.objet||"";if(typeof DCHO!="undefined")DCHO=null;$("delai").value=String(f.delai_paiement==null?30:f.delai_paiement);$("val").value=String(f.validite_jours||30);$("dch_sans").checked=!!f.dechets_sans;$("alq").checked=!!f.autoliquidation;$("dch_q").value=f.dechets_quantite||"";$("dch_tri").value=f.dechets_tri||"";$("dch_col").value=f.dechets_collecte||"";$("dch_cout").value=f.dechets_cout==null?"":String(+f.dechets_cout);$("rg").value=String(+f.retenue_pct||0);$("acd").value=String(+f.acompte_deduit||0);DATEDOC=f.date_emission?f.date_emission+"T12:00:00":(f.created_at||null);LK=f.type!="devis"&&f.statut!="brouillon";SIGN=f.type=="devis"&&(f.signatures_devis||[]).filter(function(s){return s.statut=="signe"})[0]||null;
 CUR={id:f.id,type:f.type,num:$("num").value,orig:f.facture_origine||null,origNum:f.origine&&f.origine.numero,origDate:f.origine&&f.origine.date_emission,origHt:f.origine?+f.origine.total_ht:null,origTtc:f.origine?+f.origine.total_ttc:null,origDev:f.origine&&f.origine.dvo&&f.origine.dvo.numero,origDevDate:f.origine&&f.origine.dvo&&f.origine.dvo.created_at,avoPrevHt:f.avoPrev?f.avoPrev.ht:0,avoPrevTtc:f.avoPrev?f.avoPrev.ttc:0,tf:f.type_facture||"normale",dev:f.devis_origine||null,devNum:f.devis&&f.devis.numero,devDate:f.devis&&f.devis.created_at,sit:f.situation_numero,avDe:f.avenant_de||null,avN:f.avenant_numero,avNum:f.parent&&f.parent.numero,avDate:f.parent&&f.parent.created_at,avBase:f.parent?+f.parent.total_ht:0,avPrev:f.avPrev||0,avF:f.avenant_depuis||null,avFNum:f.depuis&&f.depuis.numero};
 L=lignesTriees(f);emR()}
function etatEditeur(){var o={L:L,LK:LK,D:DATEDOC,C:CUR,SG:SIGN,ds:$("dch_sans").checked,al:$("alq").checked};["type","num","cli","cha","obj","tva","rem","aco","notes","cadr","trav","delai","val","dch_q","dch_tri","dch_col","dch_cout","csiren","nat","rg","acd"].forEach(function(i){o[i]=$(i).value});o.terr=$("terr").selectedIndex;return o}
function remettreEditeur(o){["type","num","cli","cha","obj","tva","rem","aco","notes","cadr","trav","delai","val","dch_q","dch_tri","dch_col","dch_cout","csiren","nat","rg","acd"].forEach(function(i){$(i).value=o[i]});$("dch_sans").checked=!!o.ds;$("alq").checked=!!o.al;$("terr").selectedIndex=o.terr;L=o.L;LK=o.LK;DATEDOC=o.D;CUR=o.C;SIGN=o.SG||null;emR();lines()}
function boutonsVoir(){document.querySelectorAll("#dl [data-o]").forEach(function(b){var on=+b.dataset.o==DVX&&!$("dv").hidden;b.textContent=on?"Fermer":"Voir";b.setAttribute("aria-expanded",String(on))})}
function fermerDoc(){DVF=null;DVI=null;DVX=-1;$("dv").hidden=true;$("dv_delc").hidden=true;$("dv_msg").textContent="";document.querySelectorAll("#dl .item").forEach(function(x){x.classList.remove("sel")});boutonsVoir();if(typeof boutonsPaie=="function")boutonsPaie()}
async function voirDoc(i){var f=(await SB.from("documents").select("*,clients(nom,email,telephone,adresse,siren),chantiers(nom),lignes_document(*),origine:facture_origine(numero,date_emission,total_ht,total_ttc,dvo:devis_origine(numero,created_at)),devis:devis_origine(numero,created_at),parent:avenant_de(numero,created_at,total_ht),depuis:avenant_depuis(numero,date_emission),signatures_devis(statut,signe_le,signataire,signature_image,empreinte,expire_le)").eq("id",DOCS[i].id).single()).data;if(!f)return;
 if(f.type=="avoir"&&f.facture_origine)f.avoPrev=await avoirsPrecedents(f.facture_origine,f.id,/^BR-/.test(f.numero||"")?null:f.numero);
 if(f.avenant_de){var pv=await SB.from("documents").select("total_ht").eq("avenant_de",f.avenant_de).lt("avenant_numero",f.avenant_numero).neq("statut","refuse");f.avPrev=(pv.data||[]).reduce(function(a,x){return rd(a+(+x.total_ht))},0)}
 var avant=etatEditeur();chargerDoc(f);lines();var html=$("sheet").innerHTML,mq=MQ.slice();remettreEditeur(avant);$("dv_mq").hidden=!mq.length;var bl0=f.type!="devis"&&f.statut!="brouillon";$("dv_mq").textContent=mq.length?(bl0?"Manque sur ce document émis : "+mq.join(", ")+". Il ne peut plus être modifié : complétez « Mon entreprise » pour les prochains documents.":"À compléter pour un document conforme : "+mq.join(", ")+". Touchez « Modifier » (ou « Mon entreprise ») pour les ajouter."):"";
 var bloque=f.type!="devis"&&f.statut!="brouillon";
 DVF=f;DVI=DOCS[i].id;$("dv_t").textContent=nomDoc(f);$("dv_s").innerHTML=html;$("dv_mod").hidden=bloque||(f.type=="devis"&&f.statut=="accepte");$("dv_del").hidden=bloque||(f.type=="devis"&&f.statut=="accepte");$("dv_delc").hidden=true;$("dv_msg").textContent=f.type=="facture"&&f.statut=="brouillon"&&f.facture_auto?"Facture préparée automatiquement à l’acceptation du devis"+(f.devis?" "+f.devis.numero:"")+". Vérifiez-la (« Modifier »), puis émettez-la : elle recevra alors son numéro.":"";$("dv_lk").hidden=!bloque;$("dv_av").hidden=!(f.type=="facture"&&bloque);$("dv_dup").hidden=!(f.type=="devis"&&!f.avenant_de);$("dv_em").hidden=!((f.type=="facture"||f.type=="avoir")&&f.statut=="brouillon");$("dv_em").dataset.c="";$("dv_em").textContent=f.type=="avoir"?"Émettre l’avoir":"Émettre la facture";$("dv").hidden=false;if(typeof preparerPartage=="function")preparerPartage();if(typeof suiviDevis=="function")suiviDevis(f);if(typeof signatureDevis=="function")signatureDevis(f);if(typeof paiementFacture=="function")paiementFacture(f);if(typeof cadreEtat=="function")cadreEtat(f);if(typeof avenantsFacture=="function")avenantsFacture(f);
 DVX=i;if(!dans(DOCS[i],DLF))ouvrirClasseur(dossierDe(DOCS[i]));else document.querySelectorAll("#dl .item").forEach(function(x){x.classList.toggle("sel",x.dataset.i==i)});boutonsVoir();$("dv").scrollIntoView({behavior:"smooth",block:"start"})}
$("dl").onclick=async function(e){
 var o=e.target.dataset.o,r=e.target.dataset.r;
 // « Voir » ouvre le document ; le même bouton (« Fermer ») le referme (choix de l'utilisateur, 21/12/2026)
 if(o!=null){if(+o==DVX&&!$("dv").hidden&&!EDIT){var it=e.target.closest(".item");fermerDoc();if(it)it.scrollIntoView({block:"nearest"});return}voirDoc(+o)}
 };
// Suppression (choix de l'utilisateur, 19/12/2026) : plus de croix dans la liste, trop facile d'effacer par erreur.
// Bouton « Supprimer » dans le document affiché, puis confirmation « Oui, supprimer » / « Annuler ».
$("dv_del").onclick=function(){if(!DVF)return;$("dv_delt").textContent="Supprimer définitivement « "+nomDoc(DVF)+" » ? Il ne pourra pas être récupéré.";$("dv_delc").hidden=false;$("dv_delc").scrollIntoView({block:"center"})};
$("dv_deln").onclick=function(){$("dv_delc").hidden=true};
$("dv_delok").onclick=async function(){if(!DVF)return;var b=this,id=DVF.id;b.disabled=true;var x=await SB.from("documents").delete().eq("id",id);b.disabled=false;
 if(x.error){var m=x.error.message;$("dv_delc").hidden=true;$("dv_msg").textContent=/devis_signe/.test(m)?"Ce devis est signé : il ne peut pas être supprimé.":/avenant_facture/.test(m)?"Cet avenant est déjà facturé : il ne peut pas être supprimé.":/foreign key|violates/i.test(m)?"Ce devis a déjà des factures ou des avenants : il ne peut pas être supprimé.":/émise/.test(m)?"Une facture émise ne peut pas être supprimée : faites un avoir.":"La suppression n’a pas marché, réessayez.";return}
 fermerDoc();await docs()};
// « Modifier » : on reste dans « Mes documents » et on modifie sur place.
// Le brouillon de « Nouveau document » est mis de côté puis remis à la fin.
var ED_AVANT=null,ED_ID=null;
function editerSurPlace(titre,prep){if(!DVF)return;ED_AVANT=etatEditeur();ED_ID=DVI;chargerDoc(DVF);if(prep)prep(DVF);emR();lines();$("ed_t").textContent=titre;fermerDoc();EDIT=true;ongletEspace("docs");scrollTo({top:0,behavior:"smooth"})}
$("dv_mod").onclick=function(){editerSurPlace("Modifier : "+$("dv_t").textContent);if(CUR&&CUR.type=="facture"&&typeof titreFacture=="function")titreFacture()};
// « Faire un avoir » : copie de la facture émise, à ajuster (avoir partiel possible), puis à émettre.
$("dv_av").onclick=async function(){var pv=DVF?await avoirsPrecedents(DVF.id,null,null):{ht:0,ttc:0};editerSurPlace("Avoir sur la facture "+(DVF&&DVF.numero),function(f){$("type").value="Avoir";$("num").value="";$("aco").value=0;$("rg").value="0";$("acd").value="0";LK=false;DATEDOC=null;CUR={type:"avoir",orig:f.id,origNum:f.numero,origDate:f.date_emission,origHt:+f.total_ht,origTtc:+f.total_ttc,origDev:f.devis&&f.devis.numero,origDevDate:f.devis&&f.devis.created_at,avoPrevHt:pv.ht,avoPrevTtc:pv.ttc};
 L=L.map(function(l){return l.a!=null?{l:l.l+" (avancement "+String(l.a).replace(".",",")+" %)",u:"forfait",q:1,p:mtl(l)}:l}).filter(function(l){return!(l.u=="forfait"&&l.q==1&&!l.p)})})};
// « Facturer ce devis » : nouvelle facture en brouillon dans « Nouveau document », le devis reste tel quel.
$("type").onchange=function(){var t=$("type").value.toLowerCase();if(CUR&&CUR.type!=t){CUR=null;LK=false;DATEDOC=null}$("num").value=(CUR&&CUR.num)||"";emR()};
async function finirEdition(rouvrir){if(!EDIT)return;EDIT=false;if(ED_AVANT)remettreEditeur(ED_AVANT);ED_AVANT=null;var id=ED_ID;ED_ID=null;
 if(rouvrir){ongletEspace("docs");await docs();var i=DOCS.findIndex(function(d){return d.id==id});if(i>-1)voirDoc(i)}}
$("ed_x").onclick=function(){finirEdition(true)};
// Dupliquer un devis (19/12/2026) : copie à ajuster sur place (client, prestations), enregistrée comme un nouveau devis avec son propre numéro.
// Rien n'est créé tant qu'on n'a pas touché « Enregistrer » ; « ← Terminer » sans enregistrer revient au devis d'origine.
$("dv_dup").onclick=function(){if(!DVF||DVF.type!="devis")return;var n=DVF.numero;editerSurPlace("Copie du devis "+n+" : changez ce qu’il faut, puis « Enregistrer »",function(){$("num").value="";LK=false;DATEDOC=null;SIGN=null;CUR={type:"devis"};
 L=L.map(function(l){var c=Object.assign({},l);delete c.a;delete c.df;delete c.av;return c})})};
$("dv_x").onclick=fermerDoc;
// « Émettre » directement depuis la facture affichée (brouillon) : 2 touches, numéro définitif donné par la base
$("dv_em").onclick=async function(){var b=$("dv_em"),f=DVF;if(!f)return;
 if(b.dataset.c!="1"){b.dataset.c="1";b.textContent="Confirmer : numéro définitif, plus modifiable";return}
 b.dataset.c="";b.disabled=true;b.textContent="Émission…";var r=await SB.rpc("emettre_document",{p_doc:f.id});b.disabled=false;
 if(r.error){var m=r.error.message;b.textContent=f.type=="avoir"?"Émettre l’avoir":"Émettre la facture";$("dv_msg").textContent=/document_vide/.test(m)?"Ajoutez au moins une ligne (« Modifier »).":/avoir_trop_eleve/.test(m)?"Montant supérieur au reste de la facture.":/deja_emise/.test(m)?"Déjà émis.":/abonnement_inactif/.test(m)?"Abonnement requis.":"Erreur, réessayez.";return}
 await docs();var i=DOCS.findIndex(function(d){return d.id==f.id});if(i>-1)await voirDoc(i);$("dv_msg").textContent=(f.type=="avoir"?"Avoir émis 🔒 ":"Facture émise 🔒 ")+r.data};
$("nw").addEventListener("click",function(){LK=false;CUR=null;$("rg").value="0";$("acd").value="0";$("notes").value="";if($("type").value!="Devis")$("type").value="Devis";$("num").value="";emR();lines()});
var emT;function emR(){clearTimeout(emT);var b=$("em"),av=$("type").value=="Avoir";b.dataset.c="";b.textContent=av?"Émettre l’avoir":"Émettre la facture";b.hidden=$("type").value=="Devis";$("type").disabled=$("type").value!="Devis"&&!!CUR;$("type_i").hidden=$("type").value!="Devis"||!!(CUR&&CUR.avDe);$("num").placeholder=$("type").value=="Devis"?"Attribué à l’enregistrement":"Attribué à l’émission"}
$("em").onclick=async function(){var b=$("em"),t=$("type").value;if(b.dataset.c!="1")clearTimeout(emT);
 if(t=="Devis"){b.textContent="Réservé aux factures et avoirs";emT=setTimeout(emR,2000);return}
 if(LK){b.textContent="Déjà émis";emT=setTimeout(emR,2000);return}
 if(b.dataset.c!="1"){b.dataset.c="1";b.textContent="Confirmer : numéro définitif, plus modifiable";emT=setTimeout(emR,4000);return}
 clearTimeout(emT);b.dataset.c="";b.textContent="Émission…";if(!(await $("sv").onclick())){emR();return}
 var r=await SB.rpc("emettre_document",{p_doc:CUR.id});
 if(r.error){var m=r.error.message;b.textContent=/document_vide/.test(m)?"Ajoutez au moins une ligne":/avoir_trop_eleve/.test(m)?"Montant supérieur au reste de la facture":/deja_emise/.test(m)?"Déjà émis":/abonnement_inactif/.test(m)?"Abonnement requis":"Erreur, réessayez";emT=setTimeout(emR,3000);return}
 CUR.num=r.data;$("num").value=r.data;LK=true;DATEDOC=new Date().toISOString();tot();await docs();
 if(EDIT){finirEdition(true);emR();return}
 b.textContent=(t=="Avoir"?"Avoir émis 🔒 ":"Facture émise 🔒 ")+r.data;emT=setTimeout(emR,3000)};
emR();
