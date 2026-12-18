// BatiDoc — outils communs et éditeur de devis et factures (fonctionne aussi sans connexion)
var cur="Tous",L=[],P=["nom","siret","adr","tel","mail","ass"];
var $=function(i){return document.getElementById(i)};
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function eur(n){return n.toLocaleString("fr-FR",{style:"currency",currency:"EUR"})}
function chips(){$("chips").innerHTML=cats.map(function(c){return'<button class="chip'+(c==cur?' on':'')+'" data-c="'+esc(c)+'">'+esc(c)+'</button>'}).join("")}
function cat(){var q=$("q").value.toLowerCase(),h="";C.forEach(function(c,i){if((cur=="Tous"||c[0]==cur)&&(c[1]+c[0]).toLowerCase().indexOf(q)>-1)h+='<button class="item" data-i="'+i+'"><span>'+esc(c[1])+'<br><small>'+esc(c[0])+' · par '+c[2]+'</small></span><b>'+eur(c[3])+' +</b></button>'});$("cat").innerHTML=h||'<div class="empty">Aucune prestation trouvée</div>'}
function lines(){$("lines").innerHTML=L.length?L.map(function(l,i){return'<div class="line"><div class="t"><input value="'+esc(l.l)+'" data-n="'+i+'" aria-label="Désignation"><button class="x" data-d="'+i+'" aria-label="Supprimer">×</button></div><div class="row"><div><label>Quantité ('+esc(l.u)+')</label><input type="number" min="0" step="any" value="'+l.q+'" data-q="'+i+'"></div><div><label>Prix unitaire HT</label><input type="number" min="0" step="any" value="'+l.p+'" data-p="'+i+'"></div><div><label>Total HT</label><input readonly value="'+eur(l.q*l.p)+'" id="lt'+i+'"></div></div></div>'}).join(""):'<div class="empty">Touchez une prestation du catalogue pour l’ajouter</div>';tot()}
function calc(){var s=L.reduce(function(a,l){return a+l.q*l.p},0),r=+$("rem").value||0,t=+$("tva").value,ht=s*(1-r/100),tv=ht*t/100;return{r:r,t:t,ht:ht,tv:tv,ttc:ht+tv,a:(ht+tv)*(+$("aco").value||0)/100}}
function tot(){var k=calc();$("ht").textContent=eur(k.ht);$("tl").textContent="TVA "+String(k.t).replace(".",",")+" %";$("tv").textContent=eur(k.tv);$("ttc").textContent=eur(k.ttc);$("bt").textContent=eur(k.ttc);sheet(k)}
function sheet(k){var f=$("type").value=="Facture",v=function(i){return esc($(i).value)},e=function(i){return v("e_"+i)};
var rows=L.map(function(l){return'<tr><td>'+esc(l.l)+'</td><td class="n">'+l.q+'</td><td>'+esc(l.u)+'</td><td class="n">'+eur(l.p)+'</td><td class="n">'+eur(l.q*l.p)+'</td></tr>'}).join("")||'<tr><td colspan="5">Aucune ligne</td></tr>';
$("sheet").innerHTML='<div class="sh"><div><b>'+(e("nom")||"Votre entreprise")+'</b><br>'+e("adr")+'<br>SIRET '+e("siret")+'<br>'+e("tel")+' '+e("mail")+'</div><div class="r"><h3>'+(f?"FACTURE":"DEVIS")+' '+v("num")+'</h3>Date : '+new Date().toLocaleDateString("fr-FR")+'</div></div>'
+'<div><b>Client :</b> '+v("cli")+'<br><b>Chantier :</b> '+v("cha")+'</div>'
+'<div class="tw"><table><tr><th>Désignation</th><th class="n">Qté</th><th>Unité</th><th class="n">PU HT</th><th class="n">Total HT</th></tr>'+rows+'</table></div>'
+'<div class="st">'+(k.r?'<div><span>Remise</span><span>'+k.r+' %</span></div>':'')+'<div><span>Total HT</span><span>'+eur(k.ht)+'</span></div><div><span>TVA '+String(k.t).replace(".",",")+' %</span><span>'+eur(k.tv)+'</span></div><div><b>Total TTC</b><b>'+eur(k.ttc)+'</b></div><div><span>'+(f?"Acompte déjà versé":"Acompte à la commande")+'</span><span>'+eur(k.a)+'</span></div></div>'
+'<p>'+(k.t==0?"TVA non applicable. ":"")+(f?"Paiement à 30 jours. Pénalités de retard : 3 fois le taux d’intérêt légal. Indemnité forfaitaire de recouvrement : 40 €.":"Devis valable 30 jours.")+'</p>'+(v("notes")?'<p><b>Conditions :</b> '+v("notes")+'</p>':'')+(f?'':'<div style="border:1px solid #bbb;border-radius:6px;min-height:70px;padding:6px;margin-top:10px">Bon pour accord, date et signature du client</div>')+(e("ass")?'<p>Assurance décennale : '+e("ass")+'</p>':'')}
function save(){try{var o={};P.forEach(function(p){o[p]=$("e_"+p).value});localStorage.setItem("bd_p",JSON.stringify(o))}catch(x){}}
function load(){try{var o=JSON.parse(localStorage.getItem("bd_p")||"{}");P.forEach(function(p){if(o[p])$("e_"+p).value=o[p]})}catch(x){}}
$("chips").onclick=function(e){var c=e.target.dataset.c;if(c){cur=c;chips();cat()}};
$("q").oninput=cat;
$("cat").onclick=function(e){var b=e.target.closest(".item");if(!b)return;var c=C[+b.dataset.i];L.push({l:c[1],u:c[2],p:c[3],q:1});lines()};
$("lines").oninput=function(e){var d=e.target.dataset;if(d.n!=null){L[+d.n].l=e.target.value;return}var i=d.q!=null?d.q:d.p;if(i==null)return;var l=L[+i];if(d.q!=null)l.q=+e.target.value||0;else l.p=+e.target.value||0;$("lt"+i).value=eur(l.q*l.p)};
$("lines").onclick=function(e){var d=e.target.dataset.d;if(d!=null){L.splice(+d,1);lines()}};
$("terr").onchange=function(){$("tva").value=$("terr").value};
$("type").onchange=function(){$("num").value=nextNum()};
function nextNum(){var t=$("type").value,n=getD().filter(function(x){return x.type==t}).length+1;return(t=="Facture"?"F":"D")+"-2026-"+("00"+n).slice(-3)}
function getD(){try{return JSON.parse(localStorage.getItem("bd_d")||"[]")}catch(x){return[]}}
function putD(a){try{localStorage.setItem("bd_d",JSON.stringify(a))}catch(x){}}
function docs(){var a=getD();$("dl").innerHTML=a.length?a.map(function(d,i){return'<div class="item"><span>'+esc(d.type)+' '+esc(d.num)+'<br><small>'+esc(d.cli||"Sans client")+' · '+eur(d.ttc)+'</small></span><span><button class="chip" data-o="'+i+'">Ouvrir</button> <button class="x" data-r="'+i+'" aria-label="Supprimer">×</button></span></div>'}).join(""):'<div class="empty">Aucun document enregistré</div>'}
$("free").onclick=function(){L.push({l:"Prestation",u:"u",p:0,q:1});lines()};
$("go").onclick=function(){$("prev").scrollIntoView({behavior:"smooth"})};
$("nw").onclick=function(){L=[];$("cli").value="";$("cha").value="";$("num").value=nextNum();lines();scrollTo({top:0,behavior:"smooth"})};
$("sv").onclick=function(){var a=getD(),n=$("num").value,d={type:$("type").value,num:n,cli:$("cli").value,cha:$("cha").value,terr:$("terr").selectedIndex,tva:$("tva").value,rem:$("rem").value,aco:$("aco").value,L:L,ttc:calc().ttc},j=a.findIndex(function(x){return x.num==n&&x.type==d.type});if(j>-1)a[j]=d;else a.push(d);putD(a);docs();$("sv").textContent="Enregistré ✓";setTimeout(function(){$("sv").textContent="Enregistrer ce document"},1500)};
$("dl").onclick=function(e){var a=getD(),o=e.target.dataset.o,r=e.target.dataset.r;if(o!=null){var d=a[+o];$("type").value=d.type;$("num").value=d.num;$("cli").value=d.cli;$("cha").value=d.cha;$("terr").selectedIndex=d.terr;$("tva").value=d.tva;$("rem").value=d.rem;$("aco").value=d.aco;L=d.L;lines();scrollTo({top:0,behavior:"smooth"})}if(r!=null){a.splice(+r,1);putD(a);docs()}};
["input","change"].forEach(function(n){$("v-espace").addEventListener(n,function(){save();tot()})});
addEventListener("hashchange",function(){route()});
$("tva").value="8.5";load();chips();cat();lines();docs();$("num").value=nextNum();
