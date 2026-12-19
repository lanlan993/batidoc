// BatiDoc — facturation d'un devis en plusieurs fois (bâtiment) : facture d'acompte, situations de travaux,
// facture de solde, retenue de garantie. Panneau « Facturation du devis » (#dv_suivi) dans le document affiché.
// Seules les factures ÉMISES comptent ; un brouillon en cours bloque la création d'une autre facture.
// Les situations reprennent les lignes de la dernière situation émise (sinon celles du devis) avec l'avancement cumulé.
var SV=null;
function lignesDe(d){return lignesTriees(d)}
// Avenants (19/12/2026) : devis rattachés au devis (`avenant_de`), numérotés « D-2026-001-A1 » par la base. Facturés AVEC le devis :
// leurs lignes (marquées `av` = id de l'avenant, `source_avenant` en base) s'ajoutent, sous un titre « Avenant n° … », à la
// facture complète, aux situations (à 0 % la première fois) et au solde. Avenants refusés ignorés.
var LCOLS="position,designation,unite,quantite,prix_unitaire,avancement,deja_facture,titre,source_avenant";
function lignesAvenant(a){return[{t:true,l:"Avenant n° "+a.avenant_numero,u:"",q:0,p:0,av:a.id}].concat(lignesDe(a).map(function(l){l.av=a.id;return l}))}
async function suiviDevis(f){var box=$("dv_suivi");SV=null;box.hidden=true;box.innerHTML="";if(!f||f.type!="devis")return;
 if(f.avenant_de){box.innerHTML='<h3>Avenant n° '+f.avenant_numero+'</h3><p class="note">Cet avenant est facturé avec le devis '+esc((f.parent&&f.parent.numero)||"")+' : ses lignes s’ajoutent à la facture, aux situations et au solde.</p><button class="btn o sm" type="button" data-sv="parent">Voir le devis</button>';box.hidden=false;SV={f:f};return}
 var q=await Promise.all([SB.from("documents").select("id,numero,statut,type_facture,situation_numero,total_ht,total_ttc,acompte_deduit,retenue_pct,date_emission,lignes_document("+LCOLS+")").eq("devis_origine",f.id).eq("type","facture").order("created_at"),
  SB.from("documents").select("id,numero,statut,avenant_numero,total_ht,total_ttc,lignes_document("+LCOLS+")").eq("avenant_de",f.id).order("avenant_numero")]);
 if(DVF!==f)return;var fs=q[0].data||[],em=fs.filter(function(x){return x.statut!="brouillon"}),br=fs.filter(function(x){return x.statut=="brouillon"});
 var avAll=q[1].data||[],avs=avAll.filter(function(a){return a.statut!="refuse"}),avNext=avAll.reduce(function(m,a){return Math.max(m,a.avenant_numero)},0)+1;
 var inclus={};em.forEach(function(x){(x.lignes_document||[]).forEach(function(l){if(l.source_avenant)inclus[l.source_avenant]=1})});
 var ldv=lignesDe(f),lav=[];avs.forEach(function(a){lav=lav.concat(lignesAvenant(a))});
 var tx=f.autoliquidation?0:+f.taux_tva||0,rm=+f.remise_pct||0,dv=montants(ldv.concat(lav),rm,tx,0),dv0=montants(ldv,rm,tx,0),acT=0,acD=0,sits=[],fin=false;
 em.forEach(function(x){if(x.type_facture=="acompte")acT=rd(acT+(+x.total_ttc));else acD=rd(acD+(+x.acompte_deduit||0));if(x.type_facture=="situation")sits.push(x);if(x.type_facture=="normale"||x.type_facture=="solde")fin=true});
 var der=sits[sits.length-1],base=der?lignesDe(der):ldv.map(function(l){l=Object.assign({},l);if(!l.t){l.a=0;l.df=0}return l}),dans={},cumul=0;
 base.forEach(function(l){if(l.av)dans[l.av]=1});
 avs.forEach(function(a){if(!dans[a.id])base=base.concat(lignesAvenant(a).map(function(l){if(!l.t){l.a=0;l.df=0}return l}))});
 base.forEach(function(l){cumul=rd(cumul+rd(rd(l.q*l.p)*(l.a||0)/100))});
 var pend=avs.filter(function(a){return!inclus[a.id]}),lpend=[];pend.forEach(function(a){lpend=lpend.concat(lignesAvenant(a))});
 SV={f:f,base:base,tout:ldv.concat(lav),pend:lpend,acRest:rd(acT-acD),rg:der?+der.retenue_pct||0:0,n:sits.length,rien:!em.length,dv:dv,avNext:avNext,avBase:dv0.ht,avPrev:rd(dv.ht-dv0.ht)};
 var h='<h3>Facturation du devis</h3><div class="sv-l"><div><span>Montant du devis TTC</span><b>'+eur(dv0.ttc)+'</b></div>'
  +avs.map(function(a){var m=montants(lignesDe(a),rm,tx,0);return'<div><span>Avenant n° '+a.avenant_numero+'</span><b>'+(m.ttc>0?"+":"")+eur(m.ttc)+'</b></div>'}).join("")
  +(avs.length?'<div><span>Montant du marché TTC</span><b>'+eur(dv.ttc)+'</b></div>':'')
  +(acT?'<div><span>Acomptes facturés</span><b>'+eur(acT)+'</b></div>':'')
  +(sits.length?'<div><span>Travaux facturés HT (situation n° '+sits.length+')</span><b>'+eur(rd(cumul-rd(cumul*dv.r/100)))+'</b></div>':'')+'</div>';
 if(fs.length)h+='<ul class="sv-f">'+fs.map(function(x){return'<li>'+esc(nomDoc(Object.assign({type:"facture"},x)))+' · '+eur(+x.total_ttc)+'</li>'}).join("")+'</ul>';
 if(fin&&br.length)h+='<p class="note">Une facture de ce devis est en brouillon : émettez-la ou supprimez-la avant d’en faire une autre.</p>';
 else if(fin&&pend.length)h+='<p class="note">Devis facturé. '+(pend.length>1?"Des avenants restent":"Un avenant reste")+' à facturer.</p><button class="btn o sm" type="button" data-sv="avfin">Facturer '+(pend.length>1?"les avenants":"l’avenant")+'</button>';
 else if(fin)h+='<p class="note">Devis entièrement facturé.</p>';
 else if(br.length)h+='<p class="note">Une facture de ce devis est en brouillon : émettez-la ou supprimez-la avant d’en faire une autre.</p>';
 else h+='<div class="row sv-b"><button class="btn o sm" type="button" data-sv="acompte">Facture d’acompte</button><button class="btn o sm" type="button" data-sv="situation">Situation de travaux</button><button class="btn sm" type="button" data-sv="finale">'+(em.length?"Facture de solde":"Facturer tout le devis")+'</button></div>'
  +'<div class="sv-p" id="sv_ac" hidden><label for="sv_pct">Acompte (% du '+(avs.length?"marché":"devis")+')</label><input id="sv_pct" type="number" min="1" max="100" value="30"><label class="cgu"><input type="radio" name="sv_mode" value="un" checked> <span>Une seule ligne : le montant de l’acompte</span></label><label class="cgu"><input type="radio" name="sv_mode" value="tout"> <span>Reprendre toutes les prestations du devis, chacune au pourcentage de l’acompte</span></label><button class="btn sm" type="button" data-sv="acompte_ok">Créer la facture d’acompte</button></div>';
 if(f.statut!="refuse")h+='<h3 class="pay-r">Avenants</h3><p class="note">Travaux en plus ou en moins après l’accord du client : faites un avenant, à faire signer comme un devis.</p><button class="btn o sm" type="button" data-sv="avenant">Créer un avenant</button>';
 box.innerHTML=h+'<div id="rgl" class="rgl" hidden></div>';box.hidden=false;blocRetenue(f)}
// Prépare la facture SUR PLACE, dans « Mes documents » (mode modification, comme « Modifier ») :
// brouillon à vérifier, enregistrer puis émettre ; « ← Terminer » revient au document. Choix de l'utilisateur : pas « Nouveau document ».
var TFT={acompte:"Facture d’acompte",situation:"Situation de travaux",solde:"Facture de solde",normale:"Facture"};
function nouvelleFacture(tf,prep){var s=SV;editerSurPlace(TFT[tf]+" — devis "+s.f.numero,function(f){$("type").value="Facture";$("num").value="";$("aco").value=0;$("rg").value="0";$("acd").value="0";LK=false;DATEDOC=null;SIGN=null;
 CUR={type:"facture",tf:tf,dev:f.id,devNum:f.numero,devDate:f.created_at,acRest:s.acRest};prep(s)})}
$("dv_suivi").onclick=function(e){var k=e.target.dataset.sv;if(!k||!SV)return;
 if(k=="parent"){var ip=DOCS.findIndex(function(d){return d.id==SV.f.avenant_de});if(ip>-1)voirDoc(ip);return}
 if(k=="avenant"){var sa=SV;editerSurPlace("Avenant n° "+sa.avNext+" au devis "+sa.f.numero,function(f){$("type").value="Devis";$("num").value="";$("notes").value="";$("aco").value=0;LK=false;DATEDOC=null;SIGN=null;
  CUR={type:"devis",avDe:f.id,avN:sa.avNext,avNum:f.numero,avDate:f.created_at,avBase:sa.avBase,avPrev:sa.avPrev};L=[]});return}
 if(k=="avfin"){nouvelleFacture("normale",function(s){L=s.pend.map(function(l){return Object.assign({},l)})});return}
 if(k=="acompte"){$("sv_ac").hidden=false;$("sv_pct").focus();return}
 if(k=="acompte_ok"){var pc=Math.min(100,Math.max(0,+$("sv_pct").value||0));if(!pc)return;
  var tout=document.querySelector('[name="sv_mode"]:checked').value=="tout",pt=String(pc).replace(".",",");
  nouvelleFacture("acompte",function(s){if(tout){L=s.tout.map(function(l){if(l.t)return{t:true,l:l.l,u:"",q:0,p:0};return{l:"Acompte "+pt+" % : "+l.l,u:l.u,q:l.q,p:Math.round(l.p*pc*100)/10000}});return}
   $("rem").value=0;L=[{l:"Acompte de "+pt+" % sur le devis n° "+s.f.numero,u:"forfait",q:1,p:rd(s.dv.ht*pc/100)}]});return}
 if(k=="situation")nouvelleFacture("situation",function(s){CUR.sit=s.n+1;$("rg").value=String(s.rg);
  L=s.base.map(function(l){if(l.t)return{t:true,l:l.l,u:"",q:0,p:0,av:l.av};var b=rd(l.q*l.p);return{l:l.l,u:l.u,q:l.q,p:l.p,a:l.a||0,df:rd(b*(l.a||0)/100),av:l.av}})});
 if(k=="finale"){if(SV.rien){nouvelleFacture("normale",function(s){L=s.tout.map(function(l){return Object.assign({},l)})});return}
  nouvelleFacture("solde",function(s){$("rg").value=String(s.rg);$("acd").value=String(Math.max(0,s.acRest));
   L=s.base.map(function(l){if(l.t)return{t:true,l:l.l,u:"",q:0,p:0,av:l.av};var b=rd(l.q*l.p);return{l:l.l,u:l.u,q:l.q,p:l.p,a:100,df:rd(b*(l.a||0)/100),av:l.av}})})}};
