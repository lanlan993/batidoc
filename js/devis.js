// BatiDoc — outils communs et éditeur de devis et factures (fonctionne aussi sans connexion)
var cur="Tous",L=[],CUR=null,P=["nom","siret","adr","tel","mail","ass","forme","rcs","tvai","zone","dech"],DATEDOC=null,MQ=[];
var $=function(i){return document.getElementById(i)};
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function eur(n){return n.toLocaleString("fr-FR",{style:"currency",currency:"EUR"})}
function chips(){$("chips").innerHTML=cats.map(function(c){return'<button class="chip'+(c==cur?' on':'')+'" data-c="'+esc(c)+'">'+esc(c)+'</button>'}).join("")}
function cat(){var q=$("q").value.toLowerCase(),h="";C.forEach(function(c,i){if((cur=="Tous"||c[0]==cur)&&(c[1]+c[0]).toLowerCase().indexOf(q)>-1)h+='<button class="item" data-i="'+i+'"><span>'+esc(c[1])+'<br><small>'+esc(c[0])+' · par '+c[2]+'</small></span><b>'+eur(c[3])+' +</b></button>'});$("cat").innerHTML=h||'<div class="empty">Aucune prestation trouvée</div>'}
function lines(){$("lines").innerHTML=L.length?L.map(function(l,i){return'<div class="line"><div class="t"><input value="'+esc(l.l)+'" data-n="'+i+'" aria-label="Désignation"><button class="x" data-d="'+i+'" aria-label="Supprimer">×</button></div><div class="row"><div><label>Quantité ('+esc(l.u)+')</label><input type="number" min="0" step="any" value="'+l.q+'" data-q="'+i+'"></div><div><label>Prix unitaire HT</label><input type="number" min="0" step="any" value="'+l.p+'" data-p="'+i+'"></div><div><label>Total HT</label><input readonly value="'+eur(rd(l.q*l.p))+'" id="lt'+i+'"></div></div></div>'}).join(""):'<div class="empty">Touchez une prestation du catalogue pour l’ajouter</div>';tot()}
// Autoliquidation (sous-traitance BTP, art. 283-2 nonies du CGI) : seulement là où la TVA s'applique (Martinique, Guadeloupe)
function autoliq(){return $("alq").checked&&$("terr").selectedIndex<2}
// Montants arrondis au centime ligne par ligne (règle de la facture électronique : le PDF et le fichier Factur-X donnent les mêmes totaux)
function rd(x){return Math.round((x+(x<0?-1:1)*1e-9)*100)/100}
function montants(LL,r,t,ap){var s=LL.reduce(function(a,l){return rd(a+rd(l.q*l.p))},0),rem=rd(s*r/100),ht=rd(s-rem),tv=rd(ht*t/100),ttc=rd(ht+tv);return{s:s,rem:rem,r:r,t:t,ht:ht,tv:tv,ttc:ttc,a:rd(ttc*(ap||0)/100)}}
function calc(){return montants(L,+$("rem").value||0,autoliq()?0:+$("tva").value,+$("aco").value||0)}
function tot(){var k=calc();$("ht").textContent=eur(k.ht);$("tl").textContent=autoliq()?"TVA autoliquidée":"TVA "+String(k.t).replace(".",",")+" %";$("tv").textContent=eur(k.tv);$("ttc").textContent=eur(k.ttc);$("bt").textContent=eur(k.ttc);sheet(k)}
// Aperçu du devis ou de la facture, avec les mentions obligatoires.
// Sources : service-public (mentions des factures), loi Pinel 2014 (assurance décennale), art. 294 du CGI (Guyane).
function plusJours(d,n){var x=new Date(d);x.setDate(x.getDate()+n);return x}
function sheet(k){var f=$("type").value=="Facture",av=$("type").value=="Avoir",o=(av&&CUR)||{},neg=function(x){return eur(av?-x:x)},v=function(i){return esc($(i).value.trim())},e=function(i){return v("e_"+i)};
var rows=L.map(function(l){return'<tr><td>'+esc(l.l)+'</td><td class="n">'+l.q+'</td><td>'+esc(l.u)+'</td><td class="n">'+eur(l.p)+'</td><td class="n">'+eur(rd(l.q*l.p))+'</td></tr>'}).join("")||'<tr><td colspan="5">Aucune ligne</td></tr>';
var d0=DATEDOC?new Date(DATEDOC):new Date(),dl=+$("delai").value||0,terr=["martinique","guadeloupe","guyane","saint_martin"][$("terr").selectedIndex],ligne=function(x){return x?x+"<br>":""};
var pay=dl?"à "+dl+" jours, soit au plus tard le "+plusJours(d0,dl).toLocaleDateString("fr-FR"):"à réception de la facture";
var tva0=terr=="guyane"?"TVA non applicable, article 294 du Code général des impôts.":terr=="saint_martin"?"TVA non applicable à Saint-Martin.":"TVA non applicable.";
var al=autoliq(),m=[],sd=$("csiren").value.replace(/\D/g,""),siren=sd.length==14?sd.slice(0,9):sd.length==9?sd:"",NAT={services:"prestation de services",biens:"livraison de biens",mixte:"livraison de biens et prestation de services"};if(f||av)m.push("Nature de l’opération : "+NAT[$("nat").value]+".");if(f&&!al&&k.t>0&&$("e_tvad").checked)m.push("Option pour le paiement de la taxe d’après les débits.");if(al)m.push("Autoliquidation : TVA due par le preneur assujetti (article 283-2 nonies du Code général des impôts).");else if(k.t==0)m.push(tva0);
if(f){m.push("Date d’exécution des travaux : "+(v("trav")||"—")+".");m.push("Paiement "+pay+". Pas d’escompte pour paiement anticipé.");
 m.push("En cas de retard de paiement, des pénalités au taux de trois fois le taux d’intérêt légal sont dues sans qu’un rappel soit nécessaire, ainsi que, pour les clients professionnels, une indemnité forfaitaire de 40 € pour frais de recouvrement (articles L441-10 et D441-5 du Code de commerce).")}
else if(av){m.push("Montant à déduire de la facture n° "+esc(o.origNum||"—")+" ou à rembourser au client.")}
else{m.push("Devis gratuit, valable "+(+$("val").value||30)+" jours.");if(v("trav"))m.push("Travaux : "+v("trav")+".");
 m.push("Conditions de paiement : "+((+$("aco").value||0)?"acompte de "+(+$("aco").value)+" % à la signature, solde ":"")+(dl?"à "+dl+" jours après la facture":"à réception de la facture")+".")}
if(!f&&!av){var dq=v("dch_q"),dt=v("dch_tri"),dc=v("dch_col")||e("dech"),dco=$("dch_cout").value;
 if($("dch_sans").checked)m.push("Ces travaux ne génèrent pas de déchets de chantier.");
 else m.push("Déchets de chantier (art. L541-21-2-3 du Code de l’environnement) : quantité estimée "+(dq||"—")+" ; tri prévu : "+(dt||"—")+" ; point(s) de collecte : "+(dc||"—")+" ; coût estimé de la gestion et de l’enlèvement : "+(dco!==""?eur(+dco)+" HT":"—")+".")}
if(e("ass")&&!av)m.push("Assurance décennale : "+e("ass")+(e("zone")?", zone couverte : "+e("zone"):"")+".");
// Mentions manquantes : signalées à l'écran, jamais imprimées
MQ=[];if(!e("siret"))MQ.push("SIRET");if(!e("adr"))MQ.push("adresse de l’entreprise");if(!e("ass"))MQ.push("assurance décennale");else if(!e("zone"))MQ.push("zone couverte par l’assurance");
if(f&&!v("cadr"))MQ.push("adresse du client");if(sd&&!siren)MQ.push("SIREN du client (9 chiffres)");if(!f&&!av&&!$("dch_sans").checked){var dm=[];if(!v("dch_q"))dm.push("quantité");if(!v("dch_tri"))dm.push("tri");if(!v("dch_col")&&!e("dech"))dm.push("point de collecte");if($("dch_cout").value==="")dm.push("coût");if(dm.length)MQ.push("déchets de chantier ("+dm.join(", ")+")")}if(f&&!v("trav"))MQ.push("date d’exécution des travaux");
if($("mq")){$("mq").hidden=!MQ.length;$("mq").innerHTML=MQ.length?"À compléter pour un document conforme : "+esc(MQ.join(", "))+".":""}
if($("trav_l")){$("trav_l").textContent=f?"Date d’exécution des travaux":"Début et durée des travaux";$("val_c").hidden=f||av;$("dech_c").hidden=f||av;$("al_c").hidden=$("terr").selectedIndex>1;$("tva").disabled=al;$("dech_f").hidden=$("dch_sans").checked}
$("sheet").innerHTML='<div class="sh"><div><b>'+(e("nom")||"Votre entreprise")+'</b><br>'+ligne(e("forme"))+ligne(e("adr"))+ligne(e("siret")?"SIRET "+e("siret"):"")+ligne(e("rcs"))+ligne(e("tvai")?"TVA intracommunautaire "+e("tvai"):"")+(e("tel")+' '+e("mail")).trim()+'</div><div class="r"><h3>'+(f?"FACTURE":av?"AVOIR":"DEVIS")+' '+(v("num")||((f||av)?"— BROUILLON":""))+'</h3>'+((f||av)&&!v("num")?'<small>Numéro attribué à l’émission</small><br>':'')+'Date : '+d0.toLocaleDateString("fr-FR")+(f?'<br>Échéance : '+(dl?plusJours(d0,dl).toLocaleDateString("fr-FR"):"à réception"):'')+'</div></div>'
+'<div><b>Client :</b> '+v("cli")+(v("cadr")?'<br>'+v("cadr"):'')+(siren?'<br>SIREN '+siren:'')+'<br><b>'+((f||av)?"Lieu des travaux":"Chantier")+' :</b> '+v("cha")+'</div>'+(av?'<div><b>Avoir sur la facture n° '+esc(o.origNum||"—")+(o.origDate?' du '+new Date(o.origDate).toLocaleDateString("fr-FR"):'')+'</b></div>':'')
+'<div class="tw"><table><tr><th>Désignation</th><th class="n">Qté</th><th>Unité</th><th class="n">PU HT</th><th class="n">Total HT</th></tr>'+rows+'</table></div>'
+'<div class="st">'+(k.r?'<div><span>Remise</span><span>'+k.r+' %</span></div>':'')+'<div><span>Total HT</span><span>'+neg(k.ht)+'</span></div>'+(al?'<div><span>TVA</span><span>Autoliquidation</span></div><div><b>Net à payer HT</b><b>'+neg(k.ttc)+'</b></div>':'<div><span>TVA '+String(k.t).replace(".",",")+' %</span><span>'+neg(k.tv)+'</span></div><div><b>Total TTC</b><b>'+neg(k.ttc)+'</b></div>')+(av?'':'<div><span>'+(f?"Acompte déjà versé":"Acompte à la commande")+'</span><span>'+eur(k.a)+'</span></div>')+'</div>'
+'<div class="mentions">'+m.map(function(x){return'<p>'+x+'</p>'}).join("")+(v("notes")?'<p><b>Conditions :</b> '+v("notes")+'</p>':'')+'</div>'
+((f||av)?'':'<div style="border:1px solid #bbb;border-radius:6px;min-height:70px;padding:6px;margin-top:10px">Bon pour accord, date et signature du client</div>')}
function save(){try{var o={};P.forEach(function(p){o[p]=$("e_"+p).value});localStorage.setItem("bd_p",JSON.stringify(o))}catch(x){}}
function load(){try{var o=JSON.parse(localStorage.getItem("bd_p")||"{}");P.forEach(function(p){if(o[p])$("e_"+p).value=o[p]})}catch(x){}}
$("chips").onclick=function(e){var c=e.target.dataset.c;if(c){cur=c;chips();cat()}};
$("q").oninput=cat;
$("cat").onclick=function(e){var b=e.target.closest(".item");if(!b)return;var c=C[+b.dataset.i];L.push({l:c[1],u:c[2],p:c[3],q:1});lines()};
$("lines").oninput=function(e){var d=e.target.dataset;if(d.n!=null){L[+d.n].l=e.target.value;return}var i=d.q!=null?d.q:d.p;if(i==null)return;var l=L[+i];if(d.q!=null)l.q=+e.target.value||0;else l.p=+e.target.value||0;$("lt"+i).value=eur(rd(l.q*l.p))};
$("lines").onclick=function(e){var d=e.target.dataset.d;if(d!=null){L.splice(+d,1);lines()}};
$("terr").onchange=function(){$("tva").value=$("terr").value};
$("type").onchange=function(){$("num").value=nextNum()};
function nextNum(){var t=$("type").value,n=getD().filter(function(x){return x.type==t}).length+1;return(t=="Facture"?"F":"D")+"-2026-"+("00"+n).slice(-3)}
function getD(){try{return JSON.parse(localStorage.getItem("bd_d")||"[]")}catch(x){return[]}}
function putD(a){try{localStorage.setItem("bd_d",JSON.stringify(a))}catch(x){}}
function docs(){var a=getD();$("dl").innerHTML=a.length?a.map(function(d,i){return'<div class="item"><span>'+esc(d.type)+' '+esc(d.num)+'<br><small>'+esc(d.cli||"Sans client")+' · '+eur(d.ttc)+'</small></span><span><button class="chip" data-o="'+i+'">Ouvrir</button> <button class="x" data-r="'+i+'" aria-label="Supprimer">×</button></span></div>'}).join(""):'<div class="empty">Aucun document enregistré</div>'}
$("dch_add").onclick=function(){L.push({l:"Gestion, évacuation et traitement des déchets de chantier",u:"forfait",p:+$("dch_cout").value||0,q:1});lines()};
$("free").onclick=function(){L.push({l:"Prestation",u:"u",p:0,q:1});lines()};
$("go").onclick=function(){$("prev").scrollIntoView({behavior:"smooth"})};
$("nw").onclick=function(){L=[];DATEDOC=null;$("csiren").value="";$("nat").value="services";$("alq").checked=false;["dch_q","dch_tri","dch_col","dch_cout"].forEach(function(i){$(i).value=""});$("dch_sans").checked=false;$("cadr").value="";$("trav").value="";$("cli").value="";$("cha").value="";$("num").value=nextNum();lines();scrollTo({top:0,behavior:"smooth"})};
$("sv").onclick=function(){var a=getD(),n=$("num").value,d={type:$("type").value,num:n,cli:$("cli").value,cha:$("cha").value,terr:$("terr").selectedIndex,tva:$("tva").value,rem:$("rem").value,aco:$("aco").value,L:L,ttc:calc().ttc},j=a.findIndex(function(x){return x.num==n&&x.type==d.type});if(j>-1)a[j]=d;else a.push(d);putD(a);docs();$("sv").textContent="Enregistré ✓";setTimeout(function(){$("sv").textContent="Enregistrer ce document"},1500)};
$("dl").onclick=function(e){var a=getD(),o=e.target.dataset.o,r=e.target.dataset.r;if(o!=null){var d=a[+o];$("type").value=d.type;$("num").value=d.num;$("cli").value=d.cli;$("cha").value=d.cha;$("terr").selectedIndex=d.terr;$("tva").value=d.tva;$("rem").value=d.rem;$("aco").value=d.aco;L=d.L;lines();scrollTo({top:0,behavior:"smooth"})}if(r!=null){a.splice(+r,1);putD(a);docs()}};
["input","change"].forEach(function(n){$("v-espace").addEventListener(n,function(){save();tot()})});
addEventListener("hashchange",function(){route()});
$("tva").value="8.5";load();chips();cat();lines();docs();$("num").value=nextNum();
