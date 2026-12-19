// BatiDoc — facturation d'un devis en plusieurs fois (bâtiment) : facture d'acompte, situations de travaux,
// facture de solde, retenue de garantie. Panneau « Facturation du devis » (#dv_suivi) dans le document affiché.
// Seules les factures ÉMISES comptent ; un brouillon en cours bloque la création d'une autre facture.
// Les situations reprennent les lignes de la dernière situation émise (sinon celles du devis) avec l'avancement cumulé.
var SV=null;
function lignesDe(d){return(d.lignes_document||[]).slice().sort(function(a,b){return a.position-b.position}).map(function(l){var o={l:l.designation,u:l.unite,q:+l.quantite,p:+l.prix_unitaire};if(l.avancement!=null){o.a=+l.avancement;o.df=+l.deja_facture||0}return o})}
async function suiviDevis(f){var box=$("dv_suivi");SV=null;box.hidden=true;box.innerHTML="";if(!f||f.type!="devis")return;
 var r=await SB.from("documents").select("id,numero,statut,type_facture,situation_numero,total_ht,total_ttc,acompte_deduit,retenue_pct,date_emission,lignes_document(position,designation,unite,quantite,prix_unitaire,avancement,deja_facture)").eq("devis_origine",f.id).eq("type","facture").order("created_at");
 if(DVF!==f)return;var fs=r.data||[],em=fs.filter(function(x){return x.statut!="brouillon"}),br=fs.filter(function(x){return x.statut=="brouillon"});
 var dv=montants(lignesDe(f),+f.remise_pct||0,f.autoliquidation?0:+f.taux_tva||0,0),acT=0,acD=0,sits=[],fin=false;
 em.forEach(function(x){if(x.type_facture=="acompte")acT=rd(acT+(+x.total_ttc));else acD=rd(acD+(+x.acompte_deduit||0));if(x.type_facture=="situation")sits.push(x);if(x.type_facture=="normale"||x.type_facture=="solde")fin=true});
 var der=sits[sits.length-1],base=der?lignesDe(der):lignesDe(f).map(function(l){l.a=0;l.df=0;return l}),cumul=0;
 base.forEach(function(l){cumul=rd(cumul+rd(rd(l.q*l.p)*(l.a||0)/100))});
 SV={f:f,base:base,acRest:rd(acT-acD),rg:der?+der.retenue_pct||0:0,n:sits.length,rien:!em.length,dv:dv};
 var h='<h3>Facturation du devis</h3><div class="sv-l"><div><span>Montant du devis TTC</span><b>'+eur(dv.ttc)+'</b></div>'
  +(acT?'<div><span>Acomptes facturés</span><b>'+eur(acT)+'</b></div>':'')
  +(sits.length?'<div><span>Travaux facturés (situation n° '+sits.length+')</span><b>'+eur(rd(cumul-rd(cumul*dv.r/100)))+' HT</b></div>':'')+'</div>';
 if(fs.length)h+='<ul class="sv-f">'+fs.map(function(x){return'<li>'+esc(nomDoc(Object.assign({type:"facture"},x)))+' · '+eur(+x.total_ttc)+'</li>'}).join("")+'</ul>';
 if(fin)h+='<p class="note">Devis entièrement facturé.</p>';
 else if(br.length)h+='<p class="note">Une facture de ce devis est en brouillon : émettez-la ou supprimez-la avant d’en faire une autre.</p>';
 else h+='<div class="row sv-b"><button class="btn o sm" type="button" data-sv="acompte">Facture d’acompte</button><button class="btn o sm" type="button" data-sv="situation">Situation de travaux</button><button class="btn sm" type="button" data-sv="finale">'+(em.length?"Facture de solde":"Facturer tout le devis")+'</button></div>'
  +'<div class="sv-p" id="sv_ac" hidden><label for="sv_pct">Acompte (% du devis)</label><input id="sv_pct" type="number" min="1" max="100" value="30"><label class="cgu"><input type="radio" name="sv_mode" value="un" checked> <span>Une seule ligne : le montant de l’acompte</span></label><label class="cgu"><input type="radio" name="sv_mode" value="tout"> <span>Reprendre toutes les prestations du devis, chacune au pourcentage de l’acompte</span></label><button class="btn sm" type="button" data-sv="acompte_ok">Créer la facture d’acompte</button></div>';
 box.innerHTML=h;box.hidden=false}
// Prépare la facture SUR PLACE, dans « Mes documents » (mode modification, comme « Modifier ») :
// brouillon à vérifier, enregistrer puis émettre ; « ← Terminer » revient au document. Choix de l'utilisateur : pas « Nouveau document ».
var TFT={acompte:"Facture d’acompte",situation:"Situation de travaux",solde:"Facture de solde",normale:"Facture"};
function nouvelleFacture(tf,prep){var s=SV;editerSurPlace(TFT[tf]+" — devis "+s.f.numero,function(f){$("type").value="Facture";$("num").value="";$("aco").value=0;$("rg").value="0";$("acd").value="0";LK=false;DATEDOC=null;SIGN=null;
 CUR={type:"facture",tf:tf,dev:f.id,devNum:f.numero,devDate:f.created_at,acRest:s.acRest};prep(s)})}
$("dv_suivi").onclick=function(e){var k=e.target.dataset.sv;if(!k||!SV)return;
 if(k=="acompte"){$("sv_ac").hidden=false;$("sv_pct").focus();return}
 if(k=="acompte_ok"){var pc=Math.min(100,Math.max(0,+$("sv_pct").value||0));if(!pc)return;
  var tout=document.querySelector('[name="sv_mode"]:checked').value=="tout",pt=String(pc).replace(".",",");
  nouvelleFacture("acompte",function(s){if(tout){L=lignesDe(s.f).map(function(l){return{l:"Acompte "+pt+" % : "+l.l,u:l.u,q:l.q,p:Math.round(l.p*pc*100)/10000}});return}
   $("rem").value=0;L=[{l:"Acompte de "+pt+" % sur le devis n° "+s.f.numero,u:"forfait",q:1,p:rd(s.dv.ht*pc/100)}]});return}
 if(k=="situation")nouvelleFacture("situation",function(s){CUR.sit=s.n+1;$("rg").value=String(s.rg);
  L=s.base.map(function(l){var b=rd(l.q*l.p);return{l:l.l,u:l.u,q:l.q,p:l.p,a:l.a||0,df:rd(b*(l.a||0)/100)}})});
 if(k=="finale"){if(SV.rien){nouvelleFacture("normale",function(){});return}
  nouvelleFacture("solde",function(s){$("rg").value=String(s.rg);$("acd").value=String(Math.max(0,s.acRest));
   L=s.base.map(function(l){var b=rd(l.q*l.p);return{l:l.l,u:l.u,q:l.q,p:l.p,a:100,df:rd(b*(l.a||0)/100)}})})}};
