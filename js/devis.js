// Kazdom — outils communs et éditeur de devis et factures (fonctionne aussi sans connexion)
var CLIV=false,LOT=(function(){try{return localStorage.getItem("bd_lot")||"Gros œuvre"}catch(x){return"Gros œuvre"}})(),cur="Tous",L=[],CUR=null,P=["nom","siret","adr","tel","mail","ass","forme","rcs","tvai","zone","dech","iban","bic"],DATEDOC=null,MQ=[],SIGN=null,LOGO="";
var $=function(i){return document.getElementById(i)};
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function eur(n){return n.toLocaleString("fr-FR",{style:"currency",currency:"EUR"})}
function lotsDispo(){var l=LOTS.map(function(x){return[x[0],x[1]]});if(C.some(function(c){return lotDe(c[0])=="Autres"}))l.push(["Autres","📋"]);return l}
function chips(){var ls=lotsDispo();if(!ls.some(function(l){return l[0]==LOT}))LOT=ls[0][0];
 $("lots").innerHTML=ls.map(function(l){var n=C.filter(function(c){return lotDe(c[0])==l[0]}).length;return'<button type="button" class="lot'+(l[0]==LOT?' on':'')+'" data-l="'+esc(l[0])+'"><span>'+l[1]+'</span>'+esc(l[0])+'<small>'+n+' prestation'+(n>1?'s':'')+'</small></button>'}).join("");
 var ms=C.filter(function(c){return lotDe(c[0])==LOT}).map(function(c){return c[0]}).filter(function(v,i,a){return a.indexOf(v)==i});if(cur!="Tous"&&ms.indexOf(cur)<0)cur="Tous";
 $("chips").innerHTML=['<button class="chip'+(cur=="Tous"?' on':'')+'" data-c="Tous">Tout le lot</button>'].concat(ms.map(function(c){return'<button class="chip'+(c==cur?' on':'')+'" data-c="'+esc(c)+'">'+esc(c)+'</button>'})).join("")}
function cat(){var q=$("q").value.toLowerCase().trim(),h="",g="",n=0;$("lots").hidden=$("chips").hidden=!!q;$("cat_r").hidden=!q;
 C.forEach(function(c,i){var ok=q?(c[1]+" "+c[0]+" "+lotDe(c[0])).toLowerCase().indexOf(q)>-1:(lotDe(c[0])==LOT&&(cur=="Tous"||c[0]==cur));if(!ok)return;n++;
  if(c[0]!=g&&(q||cur=="Tous")){g=c[0];h+='<div class="cat-g">'+esc(q?lotDe(c[0])+" · "+c[0]:c[0])+'</div>'}
  h+='<button class="item" data-i="'+i+'"><span>'+esc(c[1])+'<br><small>'+(q||cur=="Tous"?'':esc(c[0])+' · ')+'par '+c[2]+'</small></span><b>'+eur(c[3])+' +</b></button>'});
 $("cat_r").textContent=q?(n?n+" résultat"+(n>1?"s":"")+" dans tous les lots":""):"";
 $("cat").innerHTML=h||'<div class="empty">Aucune prestation trouvée. Essayez un autre mot, ou ajoutez une ligne libre.</div>'}
function pctF(x){return String(Math.round(x*100)/100).replace(".",",")}
function avPrec(l){var b=rd(l.q*l.p);return b?Math.round((l.df||0)/b*10000)/100:0}
function ligneSit(l,i){var b=rd(l.q*l.p),pa=avPrec(l),m=Math.round(((l.a||0)-pa)*100)/100;return'<div class="line sit"><div class="t"><input value="'+esc(l.l)+'" data-n="'+i+'" aria-label="Désignation"></div><div class="row sit3"><div><label>Mois passé</label><input readonly value="'+pctF(pa)+' %" aria-label="Avancement du mois passé"></div><div><label>Ce mois-ci (%)</label><input type="number" min="0" max="'+(100-pa)+'" step="any" value="'+m+'" data-m="'+i+'" id="lm'+i+'" aria-label="Avancement du mois en cours"></div><div><label>Cumulé (%)</label><input type="number" min="'+pa+'" max="100" step="any" value="'+l.a+'" data-a="'+i+'" id="la'+i+'" aria-label="Avancement cumulé"></div></div><div class="row"><div><label>Marché HT</label><input readonly value="'+eur(b)+'"></div><div><label>À facturer HT</label><input readonly value="'+eur(mtl(l))+'" id="lt'+i+'"></div></div><small class="note">Déjà facturé : '+eur(l.df||0)+'</small></div>'}
// Parties du devis (ex. « Maçonnerie ») : ligne titre l.t, sans montant ; sous-total = lignes suivantes jusqu'au titre suivant
function ligneDe(l){if(l.titre)return l.source_avenant?{t:true,l:l.designation,u:"",q:0,p:0,av:l.source_avenant}:{t:true,l:l.designation,u:"",q:0,p:0};var o={l:l.designation,u:l.unite,q:+l.quantite,p:+l.prix_unitaire};if(l.source_avenant)o.av=l.source_avenant;if(l.avancement!=null){o.a=+l.avancement;o.df=+l.deja_facture||0}return o}
function lignesTriees(d){return(d.lignes_document||[]).slice().sort(function(a,b){return a.position-b.position}).map(ligneDe)}
function sousTotal(i){var s=0;for(var j=i+1;j<L.length&&!L[j].t;j++)s=rd(s+mtl(L[j]));return s}
function majST(){L.forEach(function(l,i){if(l.t&&$("lt"+i))$("lt"+i).textContent="Sous-total : "+eur(sousTotal(i))})}
function mv(i){return'<button class="mv" type="button" data-up="'+i+'" aria-label="Monter">↑</button><button class="mv" type="button" data-dn="'+i+'" aria-label="Descendre">↓</button>'}
function lignePartie(l,i,fixe,np){return'<div class="line part"><div class="t"><span class="p-num" aria-hidden="true">'+np+'</span><input value="'+esc(l.l)+'" data-n="'+i+'" aria-label="Titre du lot" placeholder="Titre du lot (ex. Maçonnerie)"'+(fixe?' readonly':'')+'>'+(fixe?'':mv(i)+'<button class="x" data-d="'+i+'" aria-label="Supprimer le lot">×</button>')+'</div><small class="note" id="lt'+i+'">Sous-total : '+eur(sousTotal(i))+'</small></div>'}
// Ajout direct dans une partie (demande de l'utilisateur, 20/12/2026) : recherche dans le catalogue sous les lignes de la partie
function finPartie(i,fixe){if(fixe)return"";return'<div class="p-add"><input type="search" class="p-q" data-pq="'+i+'" autocomplete="off" placeholder="🔍 Ajouter une prestation ici…" aria-label="Rechercher une prestation à ajouter dans ce lot"><div class="p-res" id="pr'+i+'"></div><button type="button" class="p-free" data-pf="'+i+'">+ Ligne libre dans ce lot</button></div>'}
function sansAcc(x){return String(x).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"")}
function resPartie(i,q){var w=sansAcc(q).split(/\s+/).filter(Boolean),h="",n=0;if(w.length)C.forEach(function(c,k){if(n>=8)return;var t=sansAcc(c[1]+" "+c[0]+" "+lotDe(c[0]));if(w.every(function(m){return t.indexOf(m)>-1})){n++;h+='<button type="button" class="item" data-pi="'+k+'" data-pp="'+i+'"><span>'+esc(c[1])+'<br><small>'+esc(c[0])+' · par '+c[2]+'</small></span><b>'+eur(c[3])+' +</b></button>'}});
 $("pr"+i).innerHTML=w.length?(h||'<div class="empty">Aucune prestation trouvée. Ajoutez une ligne libre.</div>'):""}
// Grand catalogue (demande de l'utilisateur, 20/12/2026) : avec 2 parties ou plus, chaque prestation touchée demande « Ajouter dans : » quelle partie
var DEST=null;
function partiesL(){var r=[],np=0;L.forEach(function(l,i){if(l.t){np++;r.push([i,np+". "+((l.l||"").trim()||"Lot "+np)])}});return r}
function placer(i,o){DEST=L[i];var j=finDe(i);L.splice(j,0,o);lines();var p=partiesL().filter(function(x){return x[0]==i})[0];toastDev("Ajouté dans « "+p[1]+" »");return j}
function focusLigne(j){var n=document.querySelector('#lines [data-n="'+j+'"]');if(n){n.focus();n.select()}}
function ajoutDest(o,apres){var ps=partiesL();if(L.some(function(l){return l.a!=null}))ps=[];
 if(!ps.length){if(!lotExige()){L.push(o);lines();if(apres)apres(L.length-1)}else demanderLot(o,apres);return}
 if(ps.length==1){var j=placer(ps[0][0],o);if(apres)apres(j);return}
 var di=L.indexOf(DEST),w=document.createElement("div");w.className="chp";w.innerHTML='<div class="chp-b" role="dialog" aria-modal="true" aria-labelledby="chp_t"><p class="chp-t" id="chp_t">Ajouter dans quel lot ?</p><p class="note chp-n">'+esc(o.l)+'</p>'+ps.map(function(x){return'<button type="button" class="chp-p'+(x[0]==di?' on':'')+'" data-ci="'+x[0]+'"><span>'+esc(x[1])+'</span><small>Sous-total : '+eur(sousTotal(x[0]))+'</small></button>'}).join("")+'<button type="button" class="chp-x">Annuler</button></div>';
 var fin=function(){w.remove();document.removeEventListener("keydown",ech)},ech=function(e){if(e.key=="Escape")fin()};
 w.onclick=function(e){var c=e.target.closest("[data-ci]");if(c){fin();var j=placer(+c.dataset.ci,o);if(apres)apres(j);return}if(e.target==w||e.target.closest(".chp-x"))fin()};
 document.addEventListener("keydown",ech);document.body.appendChild(w);var f=w.querySelector(".chp-p.on")||w.querySelector(".chp-p");if(f)f.focus({preventScroll:true})}
// Lots (choix de l'utilisateur, 20/12/2026) : propositions qui défilent (corps de métier du catalogue) ou nom écrit à la main ; pas de prestation sans lot
// Lot obligatoire pour un devis et un avenant (20/12/2026) ; pas pour une facture ou un avoir (lignes reprises d'un document existant)
function lotExige(){return $("type").value=="Devis"&&!L.some(function(l){return l.a!=null})}
function sugLots(){var pris=L.filter(function(l){return l.t}).map(function(l){return sansAcc((l.l||"").trim())}),vu={};return C.map(function(c){return c[0]}).filter(function(n){var k=sansAcc(n);if(vu[k]||pris.indexOf(k)>-1)return false;vu[k]=1;return true})}
function chipsLots(){return sugLots().map(function(n){return'<button type="button" class="lot-s" data-lot="'+esc(n)+'">'+esc(n)+'</button>'}).join("")}
function majLots(){if($("lot_sug"))$("lot_sug").innerHTML=chipsLots()}
function creerLot(nom){var o={t:true,l:nom,u:"",q:0,p:0};L.push(o);DEST=o;lines();return L.length-1}
function demanderLot(o,apres){var w=document.createElement("div");w.className="chp";w.innerHTML='<div class="chp-b" role="dialog" aria-modal="true" aria-labelledby="chp_t"><p class="chp-t" id="chp_t">Créez d’abord un lot</p><p class="note chp-n">Chaque prestation se range dans un lot. Choisissez-en un pour y mettre « '+esc(o.l)+' » :</p><div class="chp-sug">'+chipsLots()+'</div><div class="lot-m"><input id="chp_n" placeholder="Ou écrivez le nom du lot" aria-label="Nom du lot"><button type="button" class="btn sm" id="chp_ok">Créer</button></div><button type="button" class="chp-x">Annuler</button></div>';
 var fin=function(){w.remove();document.removeEventListener("keydown",ech)},ech=function(e){if(e.key=="Escape")fin()},go=function(nom){fin();var i=creerLot(nom),j=placer(i,o);if(apres)apres(j)};
 w.onclick=function(e){var c=e.target.closest("[data-lot]");if(c)return go(c.dataset.lot);if(e.target.id=="chp_ok"){var n=$("chp_n").value.trim();if(!n){$("chp_n").focus();return}return go(n)}if(e.target==w||e.target.closest(".chp-x"))fin()};
 w.addEventListener("keydown",function(e){if(e.key=="Enter"&&e.target.id=="chp_n")w.querySelector("#chp_ok").click()});
 document.addEventListener("keydown",ech);document.body.appendChild(w)}
function toastDev(t){var b=$("tdev");if(!b){b=document.createElement("div");b.id="tdev";b.className="tdev";b.setAttribute("role","status");document.body.appendChild(b)}b.textContent=t;b.classList.add("on");clearTimeout(b._t);b._t=setTimeout(function(){b.classList.remove("on")},1800)}
function finDe(i){var j=i+1;while(j<L.length&&!L[j].t)j++;return j}
function ajoutPartie(i,o){L.splice(finDe(i),0,o);lines();var q=document.querySelector('#lines [data-pq="'+i+'"]');if(q)q.focus({preventScroll:true})}
function lines(){var fixe=L.some(function(l){return l.a!=null}),avz=!fixe&&!!(CUR&&CUR.avDe);$("cat_c").classList.toggle("sit-off",fixe||avz);if(!fixe&&!avz)CLIV=false;$("doc_c").classList.toggle("sit-off",(fixe||avz)&&!CLIV);$("cli_v").hidden=!fixe;document.body.classList.toggle("av-ed",avz);if(avz)recapAvenant();if(typeof majModeles=="function")majModeles(fixe||avz);var avo=!!(CUR&&CUR.type=="avoir");document.body.classList.toggle("avo-ed",avo);if(avo)recapAvoir();$("cli_v").textContent=CLIV?"Masquer les renseignements du client":"Renseignements du client et dates";var np=0,inP=-1;$("lines").innerHTML=L.length?L.map(function(l,i){var fin=inP>-1&&(i+1>=L.length||L[i+1].t)?finPartie(inP,fixe):"";if(l.t){np++;inP=i;return lignePartie(l,i,fixe,np)+(i+1>=L.length||L[i+1].t?finPartie(i,fixe):"")}if(l.a!=null)return ligneSit(l,i)+fin;return'<div class="line'+(inP>-1?' in':'')+'"><div class="t"><input value="'+esc(l.l)+'" data-n="'+i+'" aria-label="Désignation">'+mv(i)+(typeof favBtn=="function"?favBtn(i):"")+'<button class="x" data-d="'+i+'" aria-label="Supprimer">×</button></div><div class="row"><div><label>Quantité ('+esc(l.u)+')</label><input type="number" step="any" value="'+l.q+'" data-q="'+i+'"></div><div><label>Prix unitaire HT</label><input type="number" min="0" step="any" value="'+l.p+'" data-p="'+i+'"></div><div><label>Total HT</label><input readonly value="'+eur(rd(l.q*l.p))+'" id="lt'+i+'"></div></div></div>'+fin}).join(""):'<div class="empty">Choisissez d’abord un lot, puis touchez une prestation du catalogue</div>';majLots();tot()}
// Avenant (20/12/2026) : détail plus-values (lignes positives) et moins-values (lignes négatives), remise appliquée au prorata
function pmAvenant(k){var pl=0,mo=0;L.forEach(function(l){if(l.t)return;var m=mtl(l);if(m>0)pl=rd(pl+m);else mo=rd(mo+m)});if(!pl&&!mo)return"";var r=k.s?k.ht/k.s:1;pl=rd(pl*r);mo=rd(mo*r);return' (plus-values : +'+eur(pl)+' HT · moins-values : '+eur(mo)+' HT)'}
// Autoliquidation (sous-traitance BTP, art. 283-2 nonies du CGI) : seulement là où la TVA s'applique (Martinique, Guadeloupe)
function autoliq(){return $("alq").checked&&$("terr").selectedIndex<2}
// Montants arrondis au centime ligne par ligne (règle de la facture électronique : le PDF et le fichier Factur-X donnent les mêmes totaux)
function rd(x){return Math.round((x+(x<0?-1:1)*1e-9)*100)/100}
// Ligne de situation (l.a = avancement cumulé en %, l.df = déjà facturé HT) : on facture le cumul moins le déjà facturé
function mtl(l){var b=rd(l.q*l.p);return l.a!=null?rd(rd(b*l.a/100)-(l.df||0)):b}
function montants(LL,r,t,ap,ded,rgp){var s=LL.reduce(function(a,l){return rd(a+mtl(l))},0),rem=rd(s*r/100),ht=rd(s-rem),tv=rd(ht*t/100),ttc=rd(ht+tv),d=rd(ded||0),rg=rd(ttc*(rgp||0)/100);
 return{s:s,rem:rem,r:r,t:t,ht:ht,tv:tv,ttc:ttc,a:rd(ttc*(ap||0)/100),ded:d,rgp:rgp||0,rg:rg,net:rd(ttc-d-rg)}}
// Sorte de facture : normale, acompte, situation, solde (rattachées à un devis, voir js/situations.js)
function tfac(){return $("type").value=="Facture"&&CUR&&CUR.tf||"normale"}
function calc(){var tf=tfac(),sit=tf=="situation"||tf=="solde";return montants(L,+$("rem").value||0,autoliq()?0:+$("tva").value,tf=="normale"?+$("aco").value||0:0,sit?+$("acd").value||0:0,sit?+$("rg").value||0:0)}
function tot(){var k=calc();if(typeof majReg=="function")majReg();$("ht").textContent=eur(k.ht);$("tl").textContent=autoliq()?"TVA autoliquidée":"TVA "+String(k.t).replace(".",",")+" %";$("tv").textContent=eur(k.tv);$("ttc").textContent=eur(k.ttc);$("bt").textContent=eur(k.ttc);sheet(k)}
// Aperçu du devis ou de la facture, avec les mentions obligatoires.
// Sources : service-public (mentions des factures), loi Pinel 2014 (assurance décennale), art. 294 du CGI (Guyane).
function plusJours(d,n){var x=new Date(d);x.setDate(x.getDate()+n);return x}
function sheet(k){var f=$("type").value=="Facture",av=$("type").value=="Avoir",o=(av&&CUR)||{},tf=tfac(),sit=tf=="situation"||tf=="solde",cu=CUR||{},neg=function(x){return eur(av?-x:x)},v=function(i){return esc($(i).value.trim())},e=function(i){return v("e_"+i)};
var row=function(l){if(sit&&l.a!=null){var pa=avPrec(l);return'<tr><td>'+esc(l.l)+'</td><td class="n">'+eur(rd(l.q*l.p))+'</td><td class="n">'+pctF(pa)+' %</td><td class="n">'+pctF((l.a||0)-pa)+' %</td><td class="n">'+pctF(l.a||0)+' %</td><td class="n">'+eur(mtl(l))+'</td></tr>'}return'<tr><td>'+esc(l.l)+'</td><td class="n">'+l.q+'</td><td>'+esc(l.u)+'</td><td class="n">'+eur(l.p)+'</td><td class="n">'+eur(rd(l.q*l.p))+'</td></tr>'};
var nc=sit?6:5,rows="",np=0,pn=null,stt=0,recap=[],finP=function(){if(pn!=null){rows+='<tr class="sst"><td colspan="'+(nc-1)+'">Sous-total '+esc(pn)+'</td><td class="n">'+eur(stt)+'</td></tr>';recap.push([np,pn,stt])}};
L.forEach(function(l){if(l.t){finP();np++;pn=l.l.trim()||"Lot "+np;stt=0;rows+='<tr class="ptl"><td colspan="'+nc+'">'+np+'. '+esc(pn)+'</td></tr>';return}stt=rd(stt+mtl(l));rows+=row(l)});finP();
rows=rows||'<tr><td colspan="'+nc+'">Aucune ligne</td></tr>';
var rcp=recap.length>1?'<div class="tw"><table class="rcp"><tr><th colspan="2">Récapitulatif</th></tr>'+recap.map(function(x){return'<tr><td>'+x[0]+'. '+esc(x[1])+'</td><td class="n">'+eur(x[2])+'</td></tr>'}).join("")+'</table></div>':'';
var thead=sit?'<tr><th rowspan="2">Désignation</th><th class="n" rowspan="2">Marché HT</th><th class="c" colspan="3">Avancement</th><th class="n" rowspan="2">À facturer HT</th></tr><tr><th class="n">Mois passé</th><th class="n">Ce mois</th><th class="n">Cumulé</th></tr>':'<tr><th>Désignation</th><th class="n">Qté</th><th>Unité</th><th class="n">PU HT</th><th class="n">Total HT</th></tr>';
var TFN={acompte:"Facture d’acompte",situation:"Situation de travaux n° "+(cu.sit||1),solde:"Facture de solde"},ref="";
var avn=!f&&!av&&cu.avDe;if(avn){var tot0=rd(cu.avBase||0),prev=rd(cu.avPrev||0);ref='<div><b>Avenant n° '+(cu.avN||1)+' au devis n° '+esc(cu.avNum||"—")+(cu.avDate?' du '+new Date(cu.avDate).toLocaleDateString("fr-FR"):'')+'</b><br>'+(cu.avFNum?'Suite à la facture n° '+esc(cu.avFNum)+'<br>':'')+'Montant initial du devis : '+eur(tot0)+' HT'+(prev?' · avenants précédents : '+eur(prev)+' HT':'')+' · cet avenant : '+eur(k.ht)+' HT'+pmAvenant(k)+'<br><b>Nouveau montant des travaux : '+eur(rd(tot0+prev+k.ht))+' HT</b></div>'}
if(f&&cu.dev){ref='<div><b>Selon devis n° '+esc(cu.devNum||"—")+(cu.devDate?' du '+new Date(cu.devDate).toLocaleDateString("fr-FR"):'')+'</b>';
 if(sit){var Sm=0,Cs=0;L.forEach(function(l){var b=rd(l.q*l.p);Sm=rd(Sm+b);Cs=rd(Cs+rd(b*(l.a||0)/100))});ref+='<br>Montant du marché HT : '+eur(rd(Sm-rd(Sm*k.r/100)))+' · travaux réalisés à ce jour : '+eur(rd(Cs-rd(Cs*k.r/100)))+' HT ('+String(Sm?Math.round(Cs/Sm*1000)/10:0).replace(".",",")+' %)'}
 ref+='</div>'}
var d0=DATEDOC?new Date(DATEDOC):new Date(),dl=+$("delai").value||0,terr=["martinique","guadeloupe","guyane","saint_martin"][$("terr").selectedIndex],ligne=function(x){return x?x+"<br>":""};
var pay=dl?"à "+dl+" jours, soit au plus tard le "+plusJours(d0,dl).toLocaleDateString("fr-FR"):"à réception de la facture";
var tva0=terr=="guyane"?"TVA non applicable, article 294 du Code général des impôts.":terr=="saint_martin"?"TVA non applicable à Saint-Martin.":"TVA non applicable.";
var al=autoliq(),m=[],sd=$("csiren").value.replace(/\D/g,""),siren=sd.length==14?sd.slice(0,9):sd.length==9?sd:"",NAT={services:"prestation de services",biens:"livraison de biens",mixte:"livraison de biens et prestation de services"};if(f||av)m.push("Nature de l’opération : "+NAT[$("nat").value]+".");if(f&&!al&&k.t>0&&$("e_tvad").checked)m.push("Option pour le paiement de la taxe d’après les débits.");if(al)m.push("Autoliquidation : TVA due par le preneur assujetti (article 283-2 nonies du Code général des impôts).");else if(k.t==0)m.push(tva0);
if(f){m.push("Date d’exécution des travaux : "+(v("trav")||"—")+".");m.push("Paiement "+pay+". Pas d’escompte pour paiement anticipé.");if(ibanOk(e("iban")))m.push("Règlement par virement : IBAN "+esc(ibanJoli(e("iban")))+(bicOk(e("bic"))?" · BIC "+esc(ibanNorm(e("bic"))):"")+".");
 m.push("En cas de retard de paiement, des pénalités au taux de trois fois le taux d’intérêt légal sont dues sans qu’un rappel soit nécessaire, ainsi que, pour les clients professionnels, une indemnité forfaitaire de 40 € pour frais de recouvrement (articles L441-10 et D441-5 du Code de commerce).")}
else if(av){m.push("Montant à déduire de la facture n° "+esc(o.origNum||"—")+" ou à rembourser au client.");m.push("Les autres conditions de la facture n° "+esc(o.origNum||"—")+" restent inchangées.")}
else{m.push(avn?"Avenant valable "+(+$("val").value||30)+" jours. Les autres conditions du devis n° "+esc(cu.avNum||"—")+" restent inchangées.":"Devis gratuit, valable "+(+$("val").value||30)+" jours.");if(v("trav"))m.push("Travaux : "+v("trav")+".");
 m.push("Conditions de paiement : "+((+$("aco").value||0)?"acompte de "+(+$("aco").value)+" % à la signature, solde ":"")+(dl?"à "+dl+" jours après la facture":"à réception de la facture")+".")}
if(!f&&!av){var dq=v("dch_q"),dt=v("dch_tri"),dc=v("dch_col")||e("dech"),dco=$("dch_cout").value;
 if($("dch_sans").checked)m.push("Ces travaux ne génèrent pas de déchets de chantier.");
 else m.push("Déchets de chantier (art. L541-21-2-3 du Code de l’environnement) : quantité estimée "+(dq||"—")+" ; tri prévu : "+(dt||"—")+" ; point(s) de collecte : "+(dc||"—")+" ; coût estimé de la gestion et de l’enlèvement : "+(dco!==""?eur(+dco)+" HT":"—")+".")}
if(tf=="acompte")m.push("Facture d’acompte, à déduire de la facture de solde.");
if(k.rg)m.push("Retenue de garantie de "+String(k.rgp).replace(".",",")+" % du montant TTC (loi n° 71-584 du 16 juillet 1971) : "+eur(k.rg)+", payable à l’expiration du délai d’un an à compter de la réception des travaux, sauf réserves.");
if(e("ass")&&!av)m.push("Assurance décennale : "+e("ass")+(e("zone")?", zone couverte : "+e("zone"):"")+".");
// Mentions manquantes : signalées à l'écran, jamais imprimées
MQ=[];if(!e("siret"))MQ.push("SIRET");if(!e("adr"))MQ.push("adresse de l’entreprise");if(!e("ass"))MQ.push("assurance décennale");else if(!e("zone"))MQ.push("zone couverte par l’assurance");
if(!f&&!av&&!avn&&!v("cha"))MQ.push("chantier");if(f&&!v("cadr"))MQ.push("adresse du client");if(sd&&!siren)MQ.push("SIREN du client (9 chiffres)");if(!f&&!av&&!(CUR&&CUR.avDe)&&!$("dch_sans").checked){var dm=[];if(!v("dch_q"))dm.push("quantité");if(!v("dch_tri"))dm.push("tri");if(!v("dch_col")&&!e("dech"))dm.push("point de collecte");if($("dch_cout").value==="")dm.push("coût");if(dm.length)MQ.push("déchets de chantier ("+dm.join(", ")+")")}if(f&&!v("trav"))MQ.push("date d’exécution des travaux");if(sit&&cu.acRest!=null&&k.ded>cu.acRest+0.005)MQ.push("acomptes à déduire : "+eur(cu.acRest)+" au plus");
if($("mq")){$("mq").hidden=!MQ.length;$("mq").innerHTML=MQ.length?"À compléter pour un document conforme : "+esc(MQ.join(", "))+".":""}
if($("trav_l")){$("trav_l").textContent=f?"Date d’exécution des travaux":"Durée des travaux";$("val_c").hidden=f||av;$("dech_c").hidden=f||av;$("nat_c").hidden=!(f||av);$("cho_n").hidden=!!(f||av||avn);if(v("cha"))$("cho_n").classList.remove("err");$("obj_l").textContent=f?"Objet de la facture":av?"Objet de l’avoir":avn?"Objet de l’avenant":"Objet du devis";if(typeof majDetails=="function")majDetails(f);$("al_c").hidden=$("terr").selectedIndex>1;$("tva").disabled=al;$("dech_f").hidden=$("dch_sans").checked;$("sit_c").hidden=!sit;$("aco_c").hidden=tf!="normale";$("tf_i").hidden=!(f&&cu.dev);if($("moins"))$("moins").hidden=!avn;$("tf_i").textContent=f&&cu.dev?(TFN[tf]||"Facture")+" selon le devis "+(cu.devNum||""):""}
$("sheet").innerHTML='<div class="sh"><div>'+(/^data:image\/(png|jpeg);base64,/.test(LOGO)?'<img class="logo" alt="Logo" src="'+esc(LOGO)+'">':'')+'<b>'+(e("nom")||"Votre entreprise")+'</b><br>'+ligne(e("forme"))+ligne(e("adr"))+ligne(e("siret")?"SIRET "+e("siret"):"")+ligne(e("rcs"))+ligne(e("tvai")?"TVA intracommunautaire "+e("tvai"):"")+(e("tel")+' '+e("mail")).trim()+'</div><div class="r"><h3>'+(f?"FACTURE":av?"AVOIR":avn?"AVENANT":"DEVIS")+' '+(v("num")||((f||av)?"— BROUILLON":""))+'</h3>'+(f&&TFN[tf]?'<b>'+TFN[tf]+'</b><br>':'')+((f||av)&&!v("num")?'<small>Numéro attribué à l’émission</small><br>':'')+'Date : '+d0.toLocaleDateString("fr-FR")+(f?'<br>Échéance : '+(dl?plusJours(d0,dl).toLocaleDateString("fr-FR"):"à réception"):'')+'</div></div>'
+'<div><b>Client :</b> '+v("cli")+(v("cadr")?'<br>'+v("cadr"):'')+(siren?'<br>SIREN '+siren:'')+'<br><b>'+((f||av)?"Lieu des travaux":"Chantier")+' :</b> '+v("cha")+(typeof chAdr=="function"?chAdr():"")+'</div>'+(v("obj")?'<div class="objet"><b>Objet :</b> '+v("obj")+'</div>':'')+ref+(av?refAvoir(o,k):'')
+'<div class="tw"><table'+(sit?' class="tsit"':'')+'>'+thead+rows+'</table></div>'+rcp
+'<div class="st">'+(k.r?'<div><span>Remise</span><span>'+k.r+' %</span></div>':'')+'<div><span>Total HT</span><span>'+neg(k.ht)+'</span></div>'+(al?'<div><span>TVA</span><span>Autoliquidation</span></div><div><b>'+(av?"Montant de l’avoir HT":"Net à payer HT")+'</b><b>'+neg(k.ttc)+'</b></div>':'<div><span>TVA '+String(k.t).replace(".",",")+' %</span><span>'+neg(k.tv)+'</span></div><div><b>Total TTC</b><b>'+neg(k.ttc)+'</b></div>')+((av||tf!="normale"||(avn&&!k.a))?'':'<div><span>'+(f?"Acompte déjà versé":"Acompte à la commande")+'</span><span>'+eur(k.a)+'</span></div>')+(k.ded?'<div><span>Acomptes déduits</span><span>'+eur(-k.ded)+'</span></div>':'')+(k.rg?'<div><span>Retenue de garantie '+String(k.rgp).replace(".",",")+' %</span><span>'+eur(-k.rg)+'</span></div>':'')+((k.ded||k.rg)?'<div><b>Net à payer</b><b>'+eur(k.net)+'</b></div>':'')+'</div>'
+'<div class="mentions">'+m.map(function(x){return'<p>'+x+'</p>'}).join("")+(v("notes")?'<p><b>Conditions :</b> '+v("notes")+'</p>':'')+'</div>'
+((f||av)?'':SIGN?blocSigne(SIGN):'<div style="border:1px solid #bbb;border-radius:6px;min-height:70px;padding:6px;margin-top:10px">Bon pour accord, date et signature du client</div>')}
function save(){try{var o={};P.forEach(function(p){o[p]=$("e_"+p).value});localStorage.setItem("bd_p",JSON.stringify(o))}catch(x){}}
function load(){try{LOGO=localStorage.getItem("bd_logo")||"";var o=JSON.parse(localStorage.getItem("bd_p")||"{}");P.forEach(function(p){if(o[p])$("e_"+p).value=o[p]})}catch(x){}}
$("chips").onclick=function(e){var b=e.target.closest("[data-c]");if(b){cur=b.dataset.c;chips();cat();$("cat").scrollTop=0}};
$("cli_v").onclick=function(){CLIV=!CLIV;lines();if(CLIV)$("doc_c").scrollIntoView({block:"start"})};
$("lots").onclick=function(e){var b=e.target.closest("[data-l]");if(!b)return;LOT=b.dataset.l;cur="Tous";try{localStorage.setItem("bd_lot",LOT)}catch(x){}chips();cat();$("cat").scrollTop=0};
$("q").oninput=cat;
$("cat").onclick=function(e){var b=e.target.closest(".item");if(!b)return;var c=C[+b.dataset.i];ajoutDest({l:c[1],u:c[2],p:c[3],q:1})};
$("lines").addEventListener("focusin",function(e){var q=e.target.dataset.pq;if(q!=null&&L[+q]){DEST=L[+q]}});
$("lines").addEventListener("change",function(e){var d=e.target.dataset,j=d.a!=null?d.a:d.m;if(j==null||!L[+j])return;var ls=L[+j],pa=avPrec(ls);$("la"+j).value=ls.a;$("lm"+j).value=Math.round((ls.a-pa)*100)/100});
$("lines").oninput=function(e){var d=e.target.dataset;if(d.pq!=null){resPartie(+d.pq,e.target.value);return}if(d.n!=null){L[+d.n].l=e.target.value;return}if(d.a!=null||d.m!=null){var j=d.a!=null?d.a:d.m,ls=L[+j],pa=avPrec(ls),v=+e.target.value||0;ls.a=Math.min(100,Math.max(pa,d.a!=null?v:Math.round((pa+v)*100)/100));if(d.a!=null)$("lm"+j).value=Math.round((ls.a-pa)*100)/100;else $("la"+j).value=ls.a;$("lt"+j).value=eur(mtl(ls));majST();return}var i=d.q!=null?d.q:d.p;if(i==null)return;var l=L[+i];if(d.q!=null)l.q=+e.target.value||0;else l.p=+e.target.value||0;$("lt"+i).value=eur(rd(l.q*l.p));majST()};
$("lines").onclick=function(e){var pi=e.target.closest("[data-pi]");if(pi){var c=C[+pi.dataset.pi];ajoutPartie(+pi.dataset.pp,{l:c[1],u:c[2],p:c[3],q:1});return}
 if(e.target.dataset.pf!=null){var pf=+e.target.dataset.pf,j=finDe(pf);L.splice(j,0,{l:"Prestation",u:"u",p:0,q:1});lines();var nf=document.querySelector('#lines [data-n="'+j+'"]');if(nf){nf.focus();nf.select()}return}
 var s=e.target.dataset,d=s.d,j=s.up!=null?+s.up:s.dn!=null?+s.dn:null;if(d!=null){L.splice(+d,1);lines();return}
 if(j!=null){var k=s.up!=null?j-1:j+1;if(k<0||k>=L.length)return;var x=L[j];L[j]=L[k];L[k]=x;lines();var b=document.querySelector('#lines [data-'+(s.up!=null?'up':'dn')+'="'+k+'"]');if(b)b.focus()}};
$("part").onclick=function(){var nom=$("lot_n").value.trim();$("lot_n").value="";var i=creerLot(nom);if(nom)toastDev("Lot « "+nom+" » ajouté");else{var n=document.querySelector('#lines [data-n="'+i+'"]');if(n)n.focus()}};
$("lot_n").onkeydown=function(e){if(e.key=="Enter"){e.preventDefault();$("part").click()}};
$("lot_sug").onclick=function(e){var b=e.target.closest("[data-lot]");if(!b)return;creerLot(b.dataset.lot);toastDev("Lot « "+b.dataset.lot+" » ajouté")};
$("terr").onchange=function(){$("tva").value=$("terr").value};
$("type").onchange=function(){$("num").value=nextNum()};
function nextNum(){var t=$("type").value,n=getD().filter(function(x){return x.type==t}).length+1;return(t=="Facture"?"F":"D")+"-2026-"+("00"+n).slice(-3)}
function getD(){try{return JSON.parse(localStorage.getItem("bd_d")||"[]")}catch(x){return[]}}
function putD(a){try{localStorage.setItem("bd_d",JSON.stringify(a))}catch(x){}}
function docs(){var a=getD();$("dl").innerHTML=a.length?a.map(function(d,i){return'<div class="item"><span>'+esc(d.type)+' '+esc(d.num)+'<br><small>'+esc(d.cli||"Sans client")+' · '+eur(d.ttc)+'</small></span><span><button class="chip" data-o="'+i+'">Ouvrir</button> <button class="x" data-r="'+i+'" aria-label="Supprimer">×</button></span></div>'}).join(""):'<div class="empty">Aucun document enregistré</div>'}
$("dch_add").onclick=function(){ajoutDest({l:"Gestion, évacuation et traitement des déchets de chantier",u:"forfait",p:+$("dch_cout").value||0,q:1})};
$("free").onclick=function(){ajoutDest({l:"Prestation",u:"u",p:0,q:1},focusLigne)};
// Avenant : travaux en moins = quantité négative
if($("moins"))$("moins").onclick=function(){ajoutDest({l:"En moins : ",u:"u",p:0,q:-1},function(j){var n=document.querySelector('#lines [data-n="'+j+'"]');if(n){n.focus();var v=n.value.length;n.setSelectionRange(v,v)}})};
// Bulle d'aperçu sur le côté (choix de l'utilisateur, 19/12/2026) : rendu du document en grand, sans descendre en bas
$("go").onclick=function(){if(typeof agrandirA4=="function")agrandirA4($("sheet"),true);else $("prev").scrollIntoView({behavior:"smooth"})};
// Bulles d'aide « i » : le texte d'aide (.ib-t, aria-controls) s'affiche seulement quand on touche la bulle
document.addEventListener("click",function(e){var b=e.target.closest(".ib");if(!b)return;e.preventDefault();var t=document.getElementById(b.getAttribute("aria-controls"));if(!t)return;var on=!t.classList.contains("ib-on");t.classList.toggle("ib-on",on);b.setAttribute("aria-expanded",on?"true":"false")});
// « Plus de détails » de la carte Tâches : ouvert ou fermé comme la dernière fois
// Même chose pour « TVA, remise et acompte » (#reg, bd_reg ; résumé des réglages dans #reg_r, mis à jour par tot())
[["plus","bd_plus"],["reg","bd_reg"]].forEach(function(z){var d=$(z[0]);if(!d)return;try{d.open=localStorage.getItem(z[1])=="1"}catch(x){}d.addEventListener("toggle",function(){try{localStorage.setItem(z[1],d.open?"1":"0")}catch(x){}})});
function majReg(){var r=$("reg_r");if(!r)return;var t=[autoliq()?"TVA autoliquidée":"TVA "+$("tva").selectedOptions[0].textContent.replace(/ \(.*\)/,"")];var rm=+$("rem").value||0;t.push(rm?"remise "+String(rm).replace(".",",")+" %":"sans remise");if(!$("aco_c").hidden)t.push("acompte "+String(+$("aco").value||0).replace(".",",")+" %");r.textContent=t.join(" · ")}
$("nw").onclick=function(){L=[];SIGN=null;$("rg").value="0";$("acd").value="0";DATEDOC=null;$("csiren").value="";$("nat").value="services";$("alq").checked=false;["dch_q","dch_tri","dch_col","dch_cout"].forEach(function(i){$(i).value=""});$("dch_sans").checked=false;$("cadr").value="";$("trav").value="";$("obj").value="";if(typeof DCHO!="undefined")DCHO=null;$("cli").value="";$("cha").value="";$("num").value=nextNum();lines();scrollTo({top:0,behavior:"smooth"})};
$("sv").onclick=function(){var a=getD(),n=$("num").value,d={type:$("type").value,num:n,cli:$("cli").value,cha:$("cha").value,terr:$("terr").selectedIndex,tva:$("tva").value,rem:$("rem").value,aco:$("aco").value,L:L,ttc:calc().ttc},j=a.findIndex(function(x){return x.num==n&&x.type==d.type});if(j>-1)a[j]=d;else a.push(d);putD(a);docs();$("sv").textContent="Enregistré ✓";setTimeout(function(){$("sv").textContent="Enregistrer ce document"},1500)};
$("dl").onclick=function(e){var a=getD(),o=e.target.dataset.o,r=e.target.dataset.r;if(o!=null){var d=a[+o];$("type").value=d.type;$("num").value=d.num;$("cli").value=d.cli;$("cha").value=d.cha;$("terr").selectedIndex=d.terr;$("tva").value=d.tva;$("rem").value=d.rem;$("aco").value=d.aco;L=d.L;lines();scrollTo({top:0,behavior:"smooth"})}if(r!=null){a.splice(+r,1);putD(a);docs()}};
["input","change"].forEach(function(n){$("v-espace").addEventListener(n,function(){save();tot()})});
addEventListener("hashchange",function(){route()});
$("tva").value="8.5";load();chips();cat();lines();docs();$("num").value=nextNum();
// AVOIR (choix de l'utilisateur, 21/12/2026 : « comme un avenant ») : l'avoir reprend la facture (client, chantier, lignes) ;
// l'éditeur ne montre QUE les lignes et les totaux (`body.avo-ed` : ni « Tâches », ni catalogue, ni TVA / remise / acompte),
// avec en haut un rappel de la facture (`#avo_rec`). Avoir partiel : baisser les quantités ou supprimer des lignes.
function recapAvoir(){var r=$("avo_r");if(!r)return;var d=CUR.origDate?new Date(String(CUR.origDate).slice(0,10)+"T12:00:00").toLocaleDateString("fr-FR"):"",cl=$("cli").value.trim(),ch=$("cha").value.trim();
 $("avo_t").textContent="Rappel de la facture "+(CUR.origNum||"");
 r.innerHTML='<div class="sv-l">'+(d?'<div><span>Facture du</span><b>'+esc(d)+'</b></div>':'')+'<div><span>Client</span><b>'+esc(cl||"Sans client")+'</b></div>'+(ch?'<div><span>Chantier</span><b>'+esc(ch)+'</b></div>':'')+'</div>'
  +'<p class="note">Toutes les lignes de la facture sont reprises ci-dessous. Pour un avoir partiel, baissez les quantités ou supprimez (×) les lignes à ne pas annuler.</p>'
  +'<div class="row"><button class="btn o sm" type="button" data-avo="libre">+ Autre ligne à déduire</button></div>'}
$("avo_rec").onclick=function(e){if(e.target.closest('[data-avo="libre"]'))$("free").click()};
// Aperçu et PDF d'un AVOIR, sur le modèle de l'avenant (choix de l'utilisateur, 21/12/2026) : facture d'origine et devis,
// montant de la facture, avoirs déjà émis sur elle, cet avoir, nouveau montant de la facture (HT et TTC).
// Données : CUR.origHt / origTtc (facture), origDev / origDevDate (son devis), avoPrevHt / avoPrevTtc (avoirs émis avant celui-ci).
function refAvoir(o,k){var dF=function(d){return d?' du '+new Date(String(d).slice(0,10)+"T12:00:00").toLocaleDateString("fr-FR"):''};
 var h='<div class="avo-ref"><b>Avoir sur la facture n° '+esc(o.origNum||"—")+dF(o.origDate)+'</b>';
 if(o.origDev)h+='<br>Selon devis n° '+esc(o.origDev)+dF(o.origDevDate);
 if(o.origHt!=null){var b=rd(+o.origHt||0),bT=rd(+o.origTtc||0),p=rd(+o.avoPrevHt||0),pT=rd(+o.avoPrevTtc||0);
  h+='<br>Montant de la facture : '+eur(b)+' HT'+(p?' · avoirs précédents : −'+eur(p)+' HT':'')+' · cet avoir : −'+eur(k.ht)+' HT'
   +'<br><b>Nouveau montant de la facture : '+eur(rd(b-p-k.ht))+' HT'+(bT?' ('+eur(rd(bT-pT-k.ttc))+' TTC)':'')+'</b>'}
 return h+'</div>'}
// Avoirs déjà émis sur une facture (sauf `sauf`, et seulement ceux numérotés avant `avant` si donné)
async function avoirsPrecedents(fid,sauf,avant){var q=await SB.from("documents").select("id,numero,total_ht,total_ttc").eq("facture_origine",fid).eq("type","avoir").neq("statut","brouillon");
 var l=(q.data||[]).filter(function(x){return x.id!=sauf&&!/^BR-/.test(x.numero||"")&&(!avant||String(x.numero)<String(avant))});
 return{ht:l.reduce(function(a,x){return rd(a+(+x.total_ht||0))},0),ttc:l.reduce(function(a,x){return rd(a+(+x.total_ttc||0))},0)}}

// Coordonnées bancaires (22/12/2026) : IBAN et BIC normalisés (majuscules, sans espaces), IBAN vérifié par la clé (modulo 97)
function ibanNorm(x){return String(x||"").toUpperCase().replace(/[^A-Z0-9]/g,"")}
function ibanOk(x){x=ibanNorm(x);if(!/^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$/.test(x))return false;var r=0,t=(x.slice(4)+x.slice(0,4)).replace(/[A-Z]/g,function(c){return c.charCodeAt(0)-55});for(var i=0;i<t.length;i++)r=(r*10+ +t[i])%97;return r==1}
function bicOk(x){return /^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(ibanNorm(x))}
function ibanJoli(x){return ibanNorm(x).replace(/(.{4})/g,"$1 ").trim()}

// Rappel d'autoliquidation : Martinique ou Guadeloupe, client professionnel (SIREN ou fiche « entreprise »), devis ou facture, case non cochée
function majRappelAlq(){var n=$("alq_n");if(!n)return;var ty=$("type").value,cl=null;
 if(typeof CLIENTS!="undefined"&&$("cli_s"))cl=CLIENTS.filter(function(x){return x.id==$("cli_s").value})[0];
 var pro=/^\d{9}/.test(String($("csiren").value||"").replace(/\D/g,""))||!!(cl&&cl.categorie=="entreprise");
 var av=typeof CUR!="undefined"&&CUR&&(CUR.type=="avoir"||CUR.avDe||CUR.sit);
 n.hidden=!(pro&&!av&&$("terr").selectedIndex<2&&!$("alq").checked&&(ty=="Devis"||ty=="Facture"))}
(function(){var o=majReg;majReg=function(){o.apply(this,arguments);majRappelAlq()}})();
