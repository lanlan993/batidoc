// Kazdom — facturation d'un devis en plusieurs fois (bâtiment) : facture d'acompte, situations de travaux,
// facture de solde, retenue de garantie. Panneau « Facturation du devis » (#dv_suivi) dans le document affiché.
// Seules les factures ÉMISES comptent ; un brouillon en cours bloque la création d'une autre facture.
// Les situations reprennent les lignes de la dernière situation émise (sinon celles du devis) avec l'avancement cumulé.
var SV=null;
function lignesDe(d){return lignesTriees(d)}
// Avenants (19/12/2026) : devis rattachés au devis (`avenant_de`), numérotés « D-2026-001-A1 » par la base. Facturés AVEC le devis :
// leurs lignes (marquées `av` = id de l'avenant, `source_avenant` en base) s'ajoutent, sous un titre « Avenant n° … », à la
// facture complète, aux situations (à 0 % la première fois) et au solde. Avenants refusés ignorés.
var LCOLS="position,designation,unite,quantite,prix_unitaire,avancement,deja_facture,titre,source_avenant";
// Lots de l'avenant (obligatoires depuis le 20/12/2026) : « Avenant n° 1 — Peinture » ; ancien avenant sans lot : un seul titre « Avenant n° 1 »
function lignesAvenant(a){var n="Avenant n° "+a.avenant_numero,ls=lignesDe(a).map(function(l){l.av=a.id;if(l.t)l.l=n+" — "+(l.l||"").trim();return l});return(ls.length&&ls[0].t?[]:[{t:true,l:n,u:"",q:0,p:0,av:a.id}]).concat(ls)}
// État de facturation d'un devis (avec ses avenants) : utilisé par le panneau du devis et par le cadre « Avenants » d'une facture.
async function etatDevis(f){
 var q=await Promise.all([SB.from("documents").select("id,numero,statut,facture_auto,type_facture,situation_numero,total_ht,total_ttc,acompte_deduit,retenue_pct,date_emission,lignes_document("+LCOLS+")").eq("devis_origine",f.id).eq("type","facture").order("created_at"),
  SB.from("documents").select("id,numero,statut,avenant_numero,avenant_depuis,total_ht,total_ttc,lignes_document("+LCOLS+")").eq("avenant_de",f.id).order("avenant_numero")]);
 var fs=q[0].data||[],em=fs.filter(function(x){return x.statut!="brouillon"}),br=fs.filter(function(x){return x.statut=="brouillon"});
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
 return{f:f,base:base,tout:ldv.concat(lav),pend:lpend,acRest:rd(acT-acD),rg:der?+der.retenue_pct||0:0,n:sits.length,rien:!em.length,dv:dv,avNext:avNext,avBase:dv0.ht,avPrev:rd(dv.ht-dv0.ht),
  fs:fs,em:em,br:br,auto:!em.length&&br.length>0&&br.every(function(x){return x.facture_auto}),avAll:avAll,avs:avs,inclus:inclus,pendAv:pend,dv0:dv0,acT:acT,sits:sits,cumul:cumul,fin:fin,rm:rm,tx:tx}}
async function suiviDevis(f){var box=$("dv_suivi");SV=null;box.hidden=true;box.innerHTML="";if(!f||f.type!="devis")return;
 if(f.avenant_de){box.innerHTML='<h3>Avenant n° '+f.avenant_numero+'</h3><p class="note">'+(f.depuis?'Fait depuis la facture '+esc(f.depuis.numero)+'. ':'')+'Ses travaux sont facturés avec le chantier'+(f.parent?' (devis '+esc(f.parent.numero)+')':'')+' : facture de l’avenant, prochaine situation ou solde.</p>'+(f.avenant_depuis?'<button class="btn o sm" type="button" data-sv="depuis">Voir la facture</button>':'<button class="btn o sm" type="button" data-sv="parent">Voir le devis</button>');box.hidden=false;SV={f:f};return}
 var e=await etatDevis(f);if(DVF!==f)return;var fs=e.fs,em=e.em,br=e.br,avs=e.avs,fin=e.fin,pend=e.pendAv,sits=e.sits,dv=e.dv;
 SV=e;
 var h='<h3>Facturation du devis</h3><div class="sv-l"><div><span>Montant du devis TTC</span><b>'+eur(e.dv0.ttc)+'</b></div>'
  +avs.map(function(a){var m=montants(lignesDe(a),e.rm,e.tx,0);return'<div><span>Avenant n° '+a.avenant_numero+'</span><b>'+(m.ttc>0?"+":"")+eur(m.ttc)+'</b></div>'}).join("")
  +(avs.length?'<div><span>Montant du marché TTC</span><b>'+eur(dv.ttc)+'</b></div>':'')
  +(e.acT?'<div><span>Acomptes facturés</span><b>'+eur(e.acT)+'</b></div>':'')
  +(sits.length?'<div><span>Travaux facturés HT (situation n° '+sits.length+')</span><b>'+eur(rd(e.cumul-rd(e.cumul*dv.r/100)))+'</b></div>':'')+'</div>';
 if(fs.length)h+='<ul class="sv-f">'+fs.map(function(x){return'<li>'+esc(nomDoc(Object.assign({type:"facture"},x)))+' · '+eur(+x.total_ttc)+'</li>'}).join("")+'</ul>';
 if(fin&&br.length)h+='<p class="note">Une facture de ce devis est en brouillon : émettez-la ou supprimez-la avant d’en faire une autre.</p>';
 else if(fin&&pend.length)h+='<p class="note">Devis facturé. '+(pend.length>1?"Des avenants restent":"Un avenant reste")+' à facturer.</p><button class="btn o sm" type="button" data-sv="avfin">Facturer '+(pend.length>1?"les avenants":"l’avenant")+'</button>';
 else if(fin)h+='<p class="note">Devis entièrement facturé.</p>';
 else if(br.length&&!e.auto)h+='<p class="note">Une facture de ce devis est en brouillon : émettez-la ou supprimez-la avant d’en faire une autre.</p>';
 else if(f.statut!="accepte"&&!fs.length)h+='<p class="note">Pour facturer, le client doit d’abord accepter le devis : signature en ligne, ou « Le client a accepté » dans le cadre « Suivi du devis ».</p>';
 else h+='<div class="row sv-b"><button class="btn o sm" type="button" data-sv="acompte">Facture d’acompte</button><button class="btn o sm" type="button" data-sv="situation">Situation de travaux</button><button class="btn sm" type="button" data-sv="finale">'+(e.auto?"Voir la facture":em.length?"Facture de solde":"Facturer tout le devis")+'</button></div>'+(e.auto?'<p class="note">✅ La facture de tout le devis est prête dans le dossier « Factures » : vérifiez-la, puis émettez-la. Pour un acompte ou une situation à la place, touchez le bouton voulu : elle sera remplacée.</p>':'')
  +'<div class="sv-p" id="sv_ac" hidden><label for="sv_pct">Acompte (% du '+(avs.length?"marché":"devis")+')</label><input id="sv_pct" type="number" min="1" max="100" value="30"><label class="cgu"><input type="radio" name="sv_mode" value="un" checked> <span>Une seule ligne : le montant de l’acompte</span></label><label class="cgu"><input type="radio" name="sv_mode" value="tout"> <span>Reprendre toutes les prestations du devis, chacune au pourcentage de l’acompte</span></label><button class="btn sm" type="button" data-sv="acompte_ok">Créer la facture d’acompte</button></div>'+panneauSituation(e);
 if(f.statut=="accepte")h+='<h3 class="pay-r">Avenants</h3><p class="note">Devis signé : travaux en plus ou en moins, faites un avenant, à faire signer par le client.</p><button class="btn o sm" type="button" data-sv="avenant">Créer un avenant</button>';
 box.innerHTML=h+'<div id="rgl" class="rgl" hidden></div>';box.hidden=false;blocRetenue(f)}
// Choix de l'utilisateur (19/12/2026) : un avenant se fait depuis une FACTURE émise (jamais depuis le devis).
// Cadre « Avenants » (#dv_avn) dans la facture affichée : avenants du chantier, « Créer un avenant », « Facturer l'avenant ».
// L'avenant reste rattaché au devis (le marché, `avenant_de`) et garde la facture d'où il part (`avenant_depuis`).
var SVA=null;
async function avenantsFacture(f){var box=$("dv_avn");SVA=null;box.hidden=true;box.innerHTML="";
 if(!f||f.type!="facture"||f.statut=="brouillon"||!f.devis_origine)return;
 var d=(await SB.from("documents").select("*,lignes_document(*)").eq("id",f.devis_origine).single()).data;if(!d||DVF!==f)return;
 var e=await etatDevis(d);if(DVF!==f)return;SVA={fac:f,e:e};
 var h='<h3>Avenants</h3>';
 if(e.avAll.length)h+='<div class="sv-l">'+e.avAll.map(function(a){var m=montants(lignesDe(a),e.rm,e.tx,0);return'<div><span>Avenant n° '+a.avenant_numero+(a.statut=="refuse"?" · refusé":a.statut=="accepte"?" · signé":"")+(a.statut!="refuse"?(e.inclus[a.id]?" · facturé":" · à facturer"):"")+'</span><b>'+(m.ttc>0?"+":"")+eur(m.ttc)+'</b></div>'}).join("")+'</div>';
 if(e.fin&&e.br.length)h+='<p class="note">Une facture de ce chantier est en brouillon : émettez-la ou supprimez-la avant d’en faire une autre.</p>';
 else if(e.fin&&e.pendAv.length)h+='<button class="btn o sm" type="button" data-sa="facturer">Facturer '+(e.pendAv.length>1?"les avenants":"l’avenant")+'</button>';
 else if(e.pendAv.length)h+='<p class="note">'+(e.pendAv.length>1?"Ces avenants seront ajoutés":"Cet avenant sera ajouté")+' à la prochaine situation de travaux ou à la facture de solde (depuis le devis '+esc(d.numero)+').</p>';
 if(d.statut!="refuse")h+='<p class="note">Travaux en plus ou en moins après cette facture : faites un avenant, à faire signer par le client. Ses travaux seront facturés à part.</p><button class="btn o sm" type="button" data-sa="creer">Créer un avenant</button>';
 box.innerHTML=h;box.hidden=false}
$("dv_avn").onclick=async function(ev){var k=ev.target.dataset.sa;if(!k||!SVA)return;var e=SVA.e,fa=SVA.fac;
 if(k=="creer"){editerSurPlace("Avenant n° "+e.avNext+" — facture "+fa.numero,function(){$("type").value="Devis";$("num").value="";$("notes").value="";$("aco").value=0;$("rg").value="0";$("acd").value="0";LK=false;DATEDOC=null;SIGN=null;
  CUR={type:"devis",avDe:e.f.id,avF:fa.id,avFNum:fa.numero,avN:e.avNext,avNum:e.f.numero,avDate:e.f.created_at,avBase:e.avBase,avPrev:e.avPrev};L=[]});ouvrirMoins(false,true);return}
 if(k=="facturer"){SV=e;nouvelleFacture("normale",function(s){L=s.pend.map(function(l){return Object.assign({},l)})});await factureDirecte("Facture de l’avenant prête : vérifiez-la, puis touchez « Émettre la facture ».");return}};
// Prépare la facture SUR PLACE, dans « Mes documents » (mode modification, comme « Modifier ») :
// brouillon à vérifier, enregistrer puis émettre ; « ← Terminer » revient au document. Choix de l'utilisateur : pas « Nouveau document ».
var TFT={acompte:"Facture d’acompte",situation:"Situation de travaux",solde:"Facture de solde",normale:"Facture"};
// Titre du bandeau : la facture (numéro prévu, donné pour de bon à l'émission), pas le devis (choix de l'utilisateur, 19/12/2026)
async function titreFacture(){if(!CUR||CUR.type!="facture"||(CUR.num&&!/^BR-/.test(CUR.num)))return;var t=TFT[CUR.tf||"normale"]+(CUR.tf=="situation"&&CUR.sit?" n° "+CUR.sit:"");$("ed_t").textContent=t;
 try{var r=await SB.rpc("numero_prevu",{p_entreprise:E.id,p_type:"facture"});if(r.data&&EDIT&&CUR&&CUR.type=="facture")$("ed_t").textContent=t+" — facture "+r.data+" (numéro donné à l’émission)"}catch(x){}}
function nouvelleFacture(tf,prep){var s=SV;editerSurPlace(TFT[tf]+" — devis "+s.f.numero,function(){if(tf=="situation"||tf=="solde")$("trav").value="Travaux exécutés jusqu’au "+new Date().toLocaleDateString("fr-FR");var f=s.f;$("type").value="Facture";$("num").value="";$("aco").value=0;$("rg").value="0";$("acd").value="0";LK=false;DATEDOC=null;SIGN=null;
 CUR={type:"facture",tf:tf,dev:f.id,devNum:f.numero,devDate:f.created_at,acRest:s.acRest};prep(s)});titreFacture()}
// Choix de l'utilisateur (19/12/2026) : la situation de travaux sort directement aussi. L'avancement se saisit dans un cadre
// du devis (`#sv_si` : par ligne « Mois passé », « Ce mois-ci », « Cumulé » ; retenue de garantie ; acompte à déduire),
// puis la facture est enregistrée et affichée (`factureDirecte`), sans passer par l'éditeur.
function pctV(x){return String(rd(+x||0)).replace(".",",")}
function panneauSituation(e){var h='<div class="sv-p sv-si" id="sv_si" hidden><h4>Situation de travaux n° '+(e.n+1)+'</h4><p class="note">Pour chaque prestation : avancement de ce mois-ci, ou avancement cumulé depuis le début (l’un remplit l’autre).</p>';
 e.base.forEach(function(l,j){if(l.t){h+='<div class="si-t">'+esc(l.l)+'</div>';return}var pa=rd(+l.a||0);
  h+='<div class="si-l"><span>'+esc(l.l)+'<br><small>'+eur(rd(l.q*l.p))+' HT · mois passé '+pctV(pa)+' %</small></span><label class="si-i"><small>Ce mois-ci (%)</small><input id="si_m'+j+'" type="number" min="0" max="'+rd(100-pa)+'" step="any" inputmode="decimal" data-pa="'+pa+'" value="0" aria-label="Ce mois-ci, '+esc(l.l)+'"></label><label class="si-i"><small>Cumulé (%)</small><input id="si_c'+j+'" type="number" min="'+pa+'" max="100" step="any" inputmode="decimal" data-pa="'+pa+'" value="'+pa+'" aria-label="Cumulé, '+esc(l.l)+'"></label></div>'});
 h+='<div class="rt-f"><div><label for="si_rg">Retenue de garantie (%)</label><input id="si_rg" type="number" min="0" max="5" step="any" value="'+e.rg+'"></div><div><label for="si_acd">Acompte à déduire (€ TTC)</label><input id="si_acd" type="number" min="0" step="any" value="0"></div></div>'
  +(e.acRest>0?'<p class="note">Acomptes encore à déduire : '+eur(e.acRest)+' TTC.</p>':'')
  +'<button class="btn sm" type="button" data-sv="situation_ok">Créer la situation n° '+(e.n+1)+'</button><p class="note" id="si_msg" role="status"></p></div>';return h}
document.addEventListener("input",function(e){var m=/^si_([mc])(\d+)$/.exec(e.target.id);if(!m)return;var j=m[2],pa=+e.target.dataset.pa||0,v=+e.target.value||0;
 if(m[1]=="m")$("si_c"+j).value=String(rd(Math.min(100,pa+v)));else $("si_m"+j).value=String(rd(Math.max(0,v-pa)))});
async function factureDirecte(m){document.body.classList.add("fd-on");var ok=await $("sv").onclick();document.body.classList.remove("fd-on");
 if(!ok)return;var id=ED_ID;await finirEdition(false);ongletEspace("docs");var i=DOCS.findIndex(function(d){return d.id==id});if(i<0){await docs();i=DOCS.findIndex(function(d){return d.id==id})}if(i>-1)await voirDoc(i);var x=$("dv_msg");if(x)x.textContent=m}
// Facture préparée automatiquement (devis accepté) : « Voir la facture », ou remplacée par un acompte / une situation
async function retirerFactureAuto(){if(!SV||!SV.auto)return true;if(!confirm("La facture préparée (tout le devis) sera remplacée. Continuer ?"))return false;
 var r=await SB.from("documents").delete().in("id",SV.br.map(function(x){return x.id}));if(r.error){$("dv_msg").textContent="Erreur, réessayez.";return false}SV.br=[];SV.auto=false;return true}
$("dv_suivi").onclick=async function(e){var k=e.target.dataset.sv;if(!k||!SV)return;
 if(k=="situation"){$("sv_ac").hidden=true;var ps=$("sv_si");ps.hidden=false;ps.scrollIntoView({block:"start"});return}
 if(k=="acompte")$("sv_si").hidden=true;
 if(k=="finale"&&SV.auto){var ia=DOCS.findIndex(function(d){return d.id==SV.br[0].id});if(ia<0){await docs();ia=DOCS.findIndex(function(d){return d.id==SV.br[0].id})}if(ia>-1)voirDoc(ia);return}
 if(k=="situation_ok"){var cum={},plus=false,ms=$("si_msg");SV.base.forEach(function(l,j){if(l.t)return;var pa=rd(+l.a||0),c=rd(Math.min(100,Math.max(pa,+$("si_c"+j).value||0)));cum[j]=c;if(c>pa)plus=true});
  if(!plus){ms.textContent="Indiquez l’avancement de ce mois-ci sur au moins une ligne.";return}
  var rg=Math.min(5,Math.max(0,+$("si_rg").value||0)),acd=Math.max(0,+$("si_acd").value||0);
  if(!(await retirerFactureAuto()))return;
  nouvelleFacture("situation",function(s){CUR.sit=s.n+1;$("rg").value=String(rg);$("acd").value=String(acd);
   L=s.base.map(function(l,j){if(l.t)return{t:true,l:l.l,u:"",q:0,p:0,av:l.av};var b=rd(l.q*l.p);return{l:l.l,u:l.u,q:l.q,p:l.p,a:cum[j],df:rd(b*(l.a||0)/100),av:l.av}})});
  await factureDirecte("Situation de travaux n° "+(SV.n+1)+" prête : vérifiez-la, puis touchez « Émettre la facture ».");return}
 if(k=="acompte_ok"&&!(await retirerFactureAuto()))return;
 if(k=="parent"){var ip=DOCS.findIndex(function(d){return d.id==SV.f.avenant_de});if(ip>-1)voirDoc(ip);return}
 if(k=="avenant"){var sa=SV;editerSurPlace("Avenant n° "+sa.avNext+" au devis "+sa.f.numero,function(){var f=sa.f;$("type").value="Devis";$("num").value="";$("notes").value="";$("aco").value=0;$("rg").value="0";$("acd").value="0";LK=false;DATEDOC=null;SIGN=null;
  CUR={type:"devis",avDe:f.id,avN:sa.avNext,avNum:f.numero,avDate:f.created_at,avBase:sa.avBase,avPrev:sa.avPrev};L=[]});ouvrirMoins(false,true);return}
 if(k=="depuis"){var id=SV.f.avenant_depuis,ix=DOCS.findIndex(function(d){return d.id==id});if(ix>-1)voirDoc(ix);return}
 if(k=="avfin"){nouvelleFacture("normale",function(s){L=s.pend.map(function(l){return Object.assign({},l)})});await factureDirecte("Facture de l’avenant prête : vérifiez-la, puis touchez « Émettre la facture ».");return}
 if(k=="acompte"){$("sv_ac").hidden=false;$("sv_pct").focus();return}
 if(k=="acompte_ok"){var pc=Math.min(100,Math.max(0,+$("sv_pct").value||0));if(!pc)return;
  var tout=document.querySelector('[name="sv_mode"]:checked').value=="tout",pt=String(pc).replace(".",",");
  nouvelleFacture("acompte",function(s){if(tout){L=s.tout.map(function(l){if(l.t)return{t:true,l:l.l,u:"",q:0,p:0};return{l:"Acompte "+pt+" % : "+l.l,u:l.u,q:l.q,p:Math.round(l.p*pc*100)/10000}});return}
   $("rem").value=0;L=[{l:"Acompte de "+pt+" % sur le devis n° "+s.f.numero,u:"forfait",q:1,p:rd(s.dv.ht*pc/100)}]});
  // Choix de l'utilisateur (19/12/2026) : la facture d'acompte sort directement (enregistrée, puis affichée), sans repasser par les prestations
  await factureDirecte("Facture d’acompte de "+pt+" % prête : vérifiez-la, puis touchez « Émettre la facture ».");return}

 // Choix de l'utilisateur (19/12/2026) : la facture de solde (et « Facturer tout le devis ») sort aussi directement
 if(k=="finale"){if(SV.rien){nouvelleFacture("normale",function(s){L=s.tout.map(function(l){return Object.assign({},l)})});
   await factureDirecte("Facture de tout le devis prête : vérifiez-la, puis touchez « Émettre la facture ».");return}
  nouvelleFacture("solde",function(s){$("rg").value=String(s.rg);$("acd").value=String(Math.max(0,s.acRest));
   L=s.base.map(function(l){if(l.t)return{t:true,l:l.l,u:"",q:0,p:0,av:l.av};var b=rd(l.q*l.p);return{l:l.l,u:l.u,q:l.q,p:l.p,a:100,df:rd(b*(l.a||0)/100),av:l.av}})});
  await factureDirecte("Facture de solde prête : tout est facturé à 100 %, acomptes déduits. Vérifiez-la, puis touchez « Émettre la facture ».");return}
};
// Avenant : plus-value et moins-value sur le marché (demandes de l'utilisateur, 20/12/2026). Fenêtre `#mo` : le marché (devis +
// avenants précédents non refusés) rangé par lot ; pour chaque prestation, quantité à DÉDUIRE (moins-value, ligne « En moins : … »
// négative, lot « Moins-value — <lot> ») ou à AJOUTER (plus-value, ligne « En plus : … », lot « Plus-value — <lot> »), même prix.
// « Reste » = quantité du marché + plus-values − moins-values déjà faites. Sans marché lisible : ligne libre à écrire.
var RX_PM=/^En (plus|moins)\s*:\s*/i;
function cleMo(l,p){return String(l).replace(RX_PM,"").trim().toLowerCase()+"|"+rd(+p)}
function marcheMoins(dv,avs){var lots=[],cur=null,idx={},moins=[];
 var ajoute=function(ls,pre){cur=null;ls.forEach(function(l){if(l.t){cur={nom:(l.l||"").trim()||"Lot",items:[]};lots.push(cur);return}
  if(l.q<0||RX_PM.test(l.l)){moins.push(l);return}if(!cur){cur={nom:pre||"Travaux",items:[]};lots.push(cur)}var k=cleMo(l.l,l.p);var it=idx[k];if(it&&it.lot==cur){it.q=rd(it.q+l.q);return}if(it)k+="#"+lots.length;it={l:l.l,u:l.u,p:+l.p,q:+l.q,lot:cur,k:k};idx[k]=it;cur.items.push(it)})};
 ajoute(lignesTriees(dv),"Devis "+(dv.numero||""));avs.forEach(function(a){ajoute(lignesAvenant(a),"Avenant n° "+a.avenant_numero)});
 return{lots:lots.filter(function(x){return x.items.length}),idx:idx,moins:moins}}
function resteMo(M){var r={};Object.keys(M.idx).forEach(function(k){r[k]=M.idx[k].q});M.moins.concat(L.filter(function(l){return!l.t&&(l.q<0||RX_PM.test(l.l))})).forEach(function(l){var k=cleMo(l.l,l.p);if(r[k]!=null)r[k]=rd(r[k]+(+l.q))});return r}
function deduireMo(lotNom,it,qte,plus){if(!(qte>0))return;var nom=(plus?"Plus-value — ":"Moins-value — ")+lotNom,i=L.findIndex(function(l){return l.t&&l.l==nom});if(i<0){L.push({t:true,l:nom,u:"",q:0,p:0});i=L.length-1}
 var j=i+1,fin=finDe(i);for(;j<fin;j++)if(cleMo(L[j].l,L[j].p)==it.k&&(plus?L[j].q>0:L[j].q<0))break;
 if(j<fin)L[j].q=rd(L[j].q+(plus?qte:-qte));else L.splice(fin,0,{l:(plus?"En plus : ":"En moins : ")+it.l,u:it.u,p:it.p,q:plus?qte:-qte});DEST=L[i];lines()}
var MOINS=null,MOPLUS=false,MOF=null;
function ligneLibrePM(plus){ajoutDest({l:plus?"En plus : ":"En moins : ",u:"u",p:0,q:plus?1:-1},function(j){var n=document.querySelector('#lines [data-n="'+j+'"]');if(n){n.focus();var v=n.value.length;n.setSelectionRange(v,v)}})}
async function ouvrirMoins(plus,auto){plus=plus===true;var c=CUR||{},M=null;
 try{if(c.avDe&&typeof SB!="undefined"){var q=await Promise.all([SB.from("documents").select("id,numero,lignes_document("+LCOLS+")").eq("id",c.avDe).maybeSingle(),
  SB.from("documents").select("id,avenant_numero,statut,lignes_document("+LCOLS+")").eq("avenant_de",c.avDe).neq("statut","refuse").order("avenant_numero")]);
  if(q[0].data){var avs=(q[1].data||[]).filter(function(a){return a.id!=c.id&&(!c.avN||a.avenant_numero<c.avN)});M=marcheMoins(q[0].data,avs);if(!M.lots.length)M=null}}}catch(x){M=null}
 if(!M)M={lots:[],idx:{},moins:[]};MOF=null;
 MOINS=M;MOPLUS=plus;var w=document.createElement("div");w.className="chp";w.id="mo";document.body.appendChild(w);rendreMoins();
 var fin=function(){w.remove();document.removeEventListener("keydown",ech);MOINS=null},ech=function(e){if(e.key=="Escape")fin()};document.addEventListener("keydown",ech);
 w.onclick=function(e){var t=e.target.closest("button,a")||e.target,d=t.dataset;
  if(d.moi!=null){var it=MOINS.all[+d.moi],pv=d.sg=="+",v=+String(($("moq"+d.moi)||{}).value||"").replace(",",".");if(!(v>0)){toastDev("Indiquez d’abord une quantité");var qi=$("moq"+d.moi);if(qi)qi.focus();return}var r=resteMo(MOINS)[it.k];if(!pv)v=Math.min(v,r);if(!(v>0)){toastDev("Plus rien à déduire sur cette prestation");return}deduireMo(it.lot.nom,it,v,pv);toastDev((pv?"Plus-value : ":"Moins-value : ")+it.l);rendreMoins();return}
  if(d.mol!=null){var lot=MOINS.lots[+d.mol],r2=resteMo(MOINS),n=0;lot.items.forEach(function(it){if(r2[it.k]>0){deduireMo(lot.nom,it,r2[it.k],false);n++}});if(n)toastDev("Lot retiré : "+lot.nom);rendreMoins();return}
  if(d.mox!=null){fin();ligneLibrePM(d.mox=="plus");return}
  if(d.mopk!=null){var c=C[+d.mopk];ajoutPV(d.mopl,{l:c[1],u:c[2],p:+c[3],q:1});toastDev("Plus-value : "+c[1]);rendreMoins();return}
  if(d.mof!=null){MOF=MOF==d.mof?null:d.mof;rendreMoins();var fl=$("mof_l");if(fl)fl.focus();return}
  if(d.mofa!=null&&MOF){var lb=$("mof_l").value.trim(),qq=+String($("mof_q").value).replace(",","."),pp=+String($("mof_p").value).replace(",","."),uu=$("mof_u").value.trim()||"u";
   if(!lb){$("mof_l").focus();return}if(!(qq>0)){$("mof_q").focus();return}if(!(pp>=0)||$("mof_p").value===""){$("mof_p").focus();return}
   if(d.mofa=="+")ajoutPV(MOF,{l:lb,u:uu,p:pp,q:qq});else moinsLibre(MOF,{l:"En moins : "+lb,u:uu,p:pp,q:-qq});toastDev((d.mofa=="+"?"Plus-value : ":"Moins-value : ")+lb);MOF=null;rendreMoins();return}
  if(d.monl!=null||d.mols!=null){var nm=(d.mols!=null?d.mols:(($("mo_ln")||{}).value||"")).trim();if(!nm){var ln=$("mo_ln");if(ln)ln.focus();return}var dj=MOINS.lots.filter(function(x){return sansAcc(x.nom)==sansAcc(nm)})[0];if(dj){toastDev("« "+dj.nom+" » est déjà dans le devis : ajoutez vos prestations dans ce lot");var qd=w.querySelector('[data-mos="m:'+dj.nom.replace(/"/g,'\\\\"')+'"]');if(qd){qd.scrollIntoView({block:"center"});qd.focus()}return}if(!titrePV("n:"+nm))creerLot(nm);toastDev("Nouveau lot : "+nm);rendreMoins();var q2=w.querySelector('[data-mos="n:'+nm.replace(/"/g,'\\"')+'"]');if(q2)q2.focus();return}
  if(t==w||t.closest(".chp-x"))fin()}}
function rendreMoins(){var w=$("mo");if(!w||!MOINS)return;var r=resteMo(MOINS),all=[],h="",pl=true,sy=(w.querySelector(".mo-b")||{}).scrollTop||0;
 MOINS.lots.forEach(function(lot,li){var its=lot.items;
  var tl=its.reduce(function(a,it){return rd(a+rd(r[it.k]*it.p))},0),reste=its.some(function(it){return r[it.k]>0});
  h+='<div class="mo-lot"><div class="mo-lt"><b>'+esc(lot.nom)+'<small>Total du lot au marché : '+eur(tl)+' HT</small></b>'+(reste?'<button type="button" class="btn o sm" data-mol="'+li+'">Retirer tout le lot</button>':'')+'</div>';
  its.forEach(function(it){var i=all.length,rk=r[it.k];all.push(it);
   h+='<div class="mo-it"><div class="mo-d"><span>'+esc(it.l)+'</span><div class="mo-px"><span>Prix unitaire <b>'+eur(it.p)+'</b> HT / '+esc(it.u)+'</span><span>Au marché <b>'+pctF(rk)+' '+esc(it.u)+'</b></span><span>Total <b>'+eur(rd(rk*it.p))+'</b> HT</span></div></div>'
    +'<div class="mo-a"><input id="moq'+i+'" data-moq="'+i+'" type="number" min="0" step="any" value="1" aria-label="Quantité à déduire ou à ajouter pour '+esc(it.l)+'"><button type="button" class="btn o sm" data-moi="'+i+'" data-sg="-"'+(rk>0?'':' disabled')+'>− Déduire</button><button type="button" class="btn sm" data-moi="'+i+'" data-sg="+">+ Ajouter</button><small class="mo-m" id="mom'+i+'">'+montantMo(it,1)+'</small></div></div>'});
  h+=zonePV("m:"+lot.nom);
  h+='</div>'});
 MOINS.all=all;
 if(pl){var noms=MOINS.lots.map(function(x){return sansAcc(x.nom)}),hn='',nl='';
  L.forEach(function(l){if(!l.t||/^(Plus|Moins)-value — /.test(l.l||""))return;var nm=(l.l||"").trim();if(!nm||noms.indexOf(sansAcc(nm))>-1)return;
   hn+='<div class="mo-lot mo-new"><div class="mo-lt"><b>'+esc(nm)+'<small>Nouveau lot de cet avenant</small></b></div>'+zonePV("n:"+nm)+'</div>'});
  var sg=sugLots().filter(function(n){return noms.indexOf(sansAcc(n))<0});
  nl='<div class="mo-lot mo-nl"><div class="mo-lt"><b>+ Nouveau lot<small>Un lot qui n’était pas dans le devis : il s’ajoute juste en dessous</small></b></div><div class="lotsb-s">'+sg.map(function(n){return'<button type="button" class="lot-s" data-mols="'+esc(n)+'">'+esc(n)+'</button>'}).join("")+'</div><div class="lot-m"><input id="mo_ln" placeholder="Autre lot (ex. Peinture)" aria-label="Nom du nouveau lot"><button type="button" class="btn sm" data-monl="1">Créer</button></div></div>';h=nl+hn+h}
 var pm=totauxPM();
 w.innerHTML='<div class="chp-b mo-b" role="dialog" aria-modal="true" aria-labelledby="mo_t"><div class="mo-h"><p class="chp-t" id="mo_t">Avenant : plus et moins-values</p><div class="mo-rec" id="mo_rec"><span>Plus-values <b>+'+eur(pm[0])+' HT</b></span><span>Moins-values <b>'+(pm[1]?'−':'')+eur(Math.abs(pm[1]))+' HT</b></span><span>Cet avenant <b>'+eur(rd(pm[0]+pm[1]))+' HT</b></span></div></div><p class="note chp-n">Dans cette même feuille : « − Déduire » retire des travaux du marché, « + Ajouter » en ajoute au même prix ; nouveau lot tout en haut ; sous chaque lot, nouvelle prestation du catalogue ou prestation libre.</p>'+h+'<button type="button" class="chp-x">Terminé</button></div>';
 var bx=w.querySelector(".mo-b");if(bx)bx.scrollTop=sy;
 w.oninput=function(e){var dq=e.target.dataset.mos;if(dq!=null){e.target.nextElementSibling.innerHTML=resPV(dq,e.target.value);return}var i=e.target.dataset.moq;if(i==null)return;var v=+String(e.target.value).replace(",",".")||0;$("mom"+i).textContent=montantMo(MOINS.all[+i],v)}}
// Montant de la quantité tapée : « soit 28,00 € HT en moins ou en plus » ; totaux de l'avenant (plus-values, moins-values) en HT
function montantMo(it,v){var m=rd((+v||0)*it.p);return"soit "+eur(m)+" HT en moins ou en plus"}
function totauxPM(){var a=0,b=0;L.forEach(function(l){if(l.t)return;var m=rd(l.q*l.p);if(m>0)a=rd(a+m);else b=rd(b+m)});return[a,b]}
$("moins").onclick=function(){ouvrirMoins(false)};
$("mo_go").onclick=function(){ouvrirMoins(false)};
// Plus-value : prestations NOUVELLES (demande de l'utilisateur, 20/12/2026). Dans chaque lot du marché, recherche dans le catalogue
// (`[data-mos]`, `resPV`) ou prestation libre (`[data-mof]`) → ligne SANS préfixe dans le lot « Plus-value — <lot> » ; lots nouveaux
// (absents du devis) : « + Nouveau lot » (`data-mols` / `#mo_ln` + `data-monl`), lot au nom simple, avec la même recherche.
// Clé de lot : « m:<nom du lot du marché> » ou « n:<nom du nouveau lot> ».
function titrePV(cle){var nom=cle.slice(0,2)=="m:"?"Plus-value — "+cle.slice(2):cle.slice(2),k=sansAcc(nom.trim());return L.findIndex(function(l){return l.t&&sansAcc((l.l||"").trim())==k})+1}
function ajoutPV(cle,o){var i=titrePV(cle)-1;if(i<0)i=creerLot(cle.slice(0,2)=="m:"?"Plus-value — "+cle.slice(2):cle.slice(2));var fin=finDe(i);
 if(o.l)for(var j=i+1;j<fin;j++)if(L[j].l==o.l&&+L[j].p==o.p&&L[j].q>0){L[j].q=rd(L[j].q+o.q);DEST=L[i];lines();return j}
 L.splice(fin,0,o);DEST=L[i];lines();return fin}
function resPV(cle,q){var w=sansAcc(q).split(/\s+/).filter(Boolean),h="",n=0;if(w.length)C.forEach(function(c,k){if(n>=8)return;var t=sansAcc(c[1]+" "+c[0]+" "+lotDe(c[0]));if(w.every(function(m){return t.indexOf(m)>-1})){n++;h+='<button type="button" class="item" data-mopk="'+k+'" data-mopl="'+esc(cle)+'"><span>'+esc(c[1])+'<br><small>'+esc(c[0])+' · par '+c[2]+'</small></span><b>'+eur(c[3])+' +</b></button>'}});
 return h||(w.length?'<p class="note">Aucune prestation trouvée. Utilisez « Prestation libre ».</p>':"")}
function zonePV(cle){var i=titrePV(cle)-1,h="";if(i>-1){var ls=L.slice(i+1,finDe(i)).filter(function(l){return!RX_PM.test(l.l||"")&&l.q>0});
  if(ls.length)h+='<div class="mo-aj"><small>Nouvelles prestations ajoutées :</small>'+ls.map(function(l){return'<div><span>'+esc(l.l||"(à écrire)")+'</span><b>'+pctF(l.q)+' '+esc(l.u)+' · +'+eur(rd(l.q*l.p))+' HT</b></div>'}).join("")+'</div>'}
 return h+'<div class="p-add mo-add"><input class="p-q" data-mos="'+esc(cle)+'" placeholder="🔍 Nouvelle prestation…" aria-label="Chercher une nouvelle prestation pour '+esc(cle.slice(2))+'"><div class="p-res"></div><button type="button" class="p-free" data-mof="'+esc(cle)+'">'+(MOF==cle?'Fermer la prestation libre':'+ Prestation libre dans ce lot (en plus ou en moins)')+'</button>'+(MOF==cle?formLibre():'')+'</div>'}
function formLibre(){return'<div class="mo-lf"><label for="mof_l">Désignation</label><input id="mof_l" placeholder="Ex. : Reprise d’enduit"><div class="row"><div><label for="mof_q">Quantité</label><input id="mof_q" type="number" min="0" step="any" value="1"></div><div><label for="mof_u">Unité</label><input id="mof_u" value="u"></div><div><label for="mof_p">Prix HT</label><input id="mof_p" type="number" min="0" step="any" placeholder="0"></div></div><div class="row"><button type="button" class="btn sm" data-mofa="+">+ En plus</button><button type="button" class="btn o sm" data-mofa="-">− En moins</button></div></div>'}
// Travail en moins écrit à la main : lot « Moins-value — <lot du devis> » ou le nouveau lot lui-même
function moinsLibre(cle,o){var nom=cle.slice(0,2)=="m:"?"Moins-value — "+cle.slice(2):cle.slice(2),k=sansAcc(nom),i=L.findIndex(function(l){return l.t&&sansAcc((l.l||"").trim())==k});if(i<0)i=creerLot(nom);var j=finDe(i);L.splice(j,0,o);DEST=L[i];lines();return j}
// Avenant (choix de l'utilisateur, 20/12/2026) : l'éditeur ne montre ni lignes ni totaux (`body.av-ed`, le devis rappelle tout) ;
// carte `#av_rec` : récapitulatif des plus / moins-values par lot et bouton `#mo_go` qui rouvre la feuille.
function recapAvenant(){var b=$("av_r");if(!b)return;var pm=totauxPM(),h="",cur=null,its=[];
 L.forEach(function(l){if(l.t){cur=(l.l||"").trim()||"Lot";return}if(!(+l.q)&&!(+l.p))return;its.push('<div class="av-li"><span>'+(cur?'<small>'+esc(cur)+'</small>':'')+esc(String(l.l||"(à écrire)").replace(RX_PM,""))+' · '+pctF(Math.abs(l.q))+' '+esc(l.u)+'</span><b class="'+(l.q*l.p<0?'mo-n':'mo-p')+'">'+(l.q*l.p<0?'−':'+')+eur(Math.abs(rd(l.q*l.p)))+'</b></div>')});
 h='<div class="mo-rec"><span>Plus-values <b>+'+eur(pm[0])+' HT</b></span><span>Moins-values <b>'+(pm[1]?'−':'')+eur(Math.abs(pm[1]))+' HT</b></span><span>Cet avenant <b>'+eur(rd(pm[0]+pm[1]))+' HT</b></span></div>'+(its.length?its.join(""):'<p class="note">Rien pour l’instant : touchez « ± Plus-value / moins-value ».</p>');
 b.innerHTML=h}
