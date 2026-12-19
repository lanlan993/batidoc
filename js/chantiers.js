// BatiDoc — onglet « Synthèse des opérations » de « Mon espace » (#rt, clé interne "cha"), formules Pro et Équipe.
// Choix de l'utilisateur (19/12/2026) : SEULEMENT DES CHIFFRES ici, rien à remplir. Les dépenses se saisissent dans
// « Mes documents » › 📁 Dépenses (depenses.js), les salariés et leurs heures dans 📁 Salariés (salaries.js).
// Recettes = factures ÉMISES HT du chantier (acomptes déduits retirés, au prorata HT/TTC) − avoirs émis HT.
// Prévu = devis du chantier (les devis acceptés s'il y en a, sinon tous sauf les refusés).
// Dépenses = table « depenses » (matériaux, main-d'œuvre, sous-traitance…), saisies HT.
var CAT_DEP={materiaux:"Matériaux",main_oeuvre:"Main-d’œuvre",sous_traitance:"Sous-traitance",location:"Location de matériel",deplacement:"Déplacements",autre:"Autre"};
var RT=null,RTC=null,RTP="mois",RTPER={mois:"Ce mois-ci",mois_p:"Le mois dernier",an:"Cette année",tout:"Depuis le début"};
// Temps par salarié (19/12/2026) : table `salaries` (nom, coût d'une heure charges comprises, actif) ; une saisie d'heures est une
// dépense « main-d'œuvre » du chantier avec `salarie_id`, heures et montant = heures × coût horaire.
function tempsParSalarie(deps,sals,du,au){var o={};sals.forEach(function(x){o[x.id]={id:x.id,nom:x.nom,actif:x.actif,h:0,m:0,parCh:{}}});
 deps.forEach(function(d){if(!d.salarie_id||!o[d.salarie_id]||d.date_depense<du||d.date_depense>au)return;var t=o[d.salarie_id],h=+d.heures||0;t.h=rd(t.h+h);t.m=rd(t.m+(+d.montant_ht||0));t.parCh[d.chantier_id]=rd((t.parCh[d.chantier_id]||0)+h)});
 return Object.keys(o).map(function(k){return o[k]}).filter(function(t){return t.actif||t.h}).sort(function(a,b){return b.h-a.h||a.nom.localeCompare(b.nom)})}
function hFr(h){return String(+h||0).replace(".",",")+" h"}
function pct(a,b){return b?String(Math.round(a/b*1000)/10).replace(".",","):"0"}
function aujourdhui(){var d=new Date();return d.getFullYear()+"-"+("0"+(d.getMonth()+1)).slice(-2)+"-"+("0"+d.getDate()).slice(-2)}
// Bilan d'un chantier à partir de ses documents et dépenses
function bilanChantier(ds,deps){var dv=ds.filter(function(d){return d.type=="devis"&&d.statut!="refuse"}),acc=dv.filter(function(d){return d.statut=="accepte"}),prevu=0,fact=0,dep=0,parCat={};
 (acc.length?acc:dv).forEach(function(d){prevu=rd(prevu+(+d.total_ht||0))});
 ds.forEach(function(d){if(d.statut=="brouillon")return;var ht=+d.total_ht||0,ttc=+d.total_ttc||0;
  if(d.type=="facture"){var ded=+d.acompte_deduit||0;fact=rd(fact+ht-(ded&&ttc?rd(ded*ht/ttc):0))}
  else if(d.type=="avoir")fact=rd(fact-ht)});
 deps.forEach(function(x){var m=+x.montant_ht||0;dep=rd(dep+m);parCat[x.categorie]=rd((parCat[x.categorie]||0)+m)});
 var base=fact||prevu;return{prevu:prevu,fact:fact,dep:dep,parCat:parCat,marge:rd(base-dep),reelle:!!fact,taux:base?rd((base-dep)/base*100):0}}
function margeTxt(b){return'<span class="rt-nw"><b class="'+(b.marge<0?"rt-neg":"rt-pos")+'">'+eur(b.marge)+'</b>'+(b.prevu||b.fact?' <small>('+pct(b.marge,b.fact||b.prevu)+' %)</small>':'')+'</span>'}
function periodeSynthese(k){return k=="tout"?["0000-01-01","9999-12-31"]:periodeExport(k)}
// Montant HT d'une facture ou d'un avoir émis (acompte déduit retiré au prorata HT/TTC, avoir en négatif), comme bilanChantier
function htEmis(d){var ht=+d.total_ht||0,ttc=+d.total_ttc||0,ded=+d.acompte_deduit||0;return d.type=="avoir"?-ht:rd(ht-(ded&&ttc?rd(ded*ht/ttc):0))}
function syntheseChiffres(R,du,au){var o={fact:0,enc:0,dep:0,reste:0,nbF:0,cours:0,term:0},dc={};R.docs.forEach(function(d){dc[d.id]=d});
 R.docs.forEach(function(d){if((d.type=="facture"||d.type=="avoir")&&d.statut!="brouillon"&&d.date_emission&&d.date_emission>=du&&d.date_emission<=au){o.fact=rd(o.fact+htEmis(d));if(d.type=="facture")o.nbF++}});
 R.paie.forEach(function(p){if(p.date_paiement>=du&&p.date_paiement<=au)o.enc=rd(o.enc+(+p.montant||0))});
 R.deps.forEach(function(x){if(x.date_depense>=du&&x.date_depense<=au)o.dep=rd(o.dep+(+x.montant_ht||0))});
 R.suivi.forEach(function(s){o.reste=rd(o.reste+Math.max(0,+s.reste||0))});
 R.ch.forEach(function(c){etatChantier(c.id).fini?o.term++:o.cours++});
 o.res=rd(o.fact-o.dep);return o}
function encChantier(id){var ids={};RT.docs.forEach(function(d){if(d.chantier_id==id)ids[d.id]=1});var t=0;RT.paie.forEach(function(p){if(ids[p.document_id])t=rd(t+(+p.montant||0))});return t}
// Chantier terminé = tout le devis est facturé
function etatChantier(id){var x=donneesChantier(id),b=bilanChantier(x.ds,x.deps);b.enc=encChantier(id);b.fini=b.prevu>0&&b.fact>=b.prevu-0.01;return b}
async function rentabilite(){var box=$("rt");if(!box)return;
 if(!S||!E){box.innerHTML='<h2>Synthèse des opérations</h2><p class="note">Connectez-vous pour voir vos chiffres.</p>';return}
 if(!niveauPro()){box.innerHTML='<h2>Synthèse des opérations</h2><p class="note">Voyez d’un coup d’œil vos chantiers en cours, ce que vous avez facturé, encaissé et dépensé, et la marge de chaque chantier. Inclus dans les formules Pro et Équipe.</p><button class="btn sm" type="button" data-es-go="abo">Voir les formules</button>';return}
 var r=await Promise.all([SB.from("chantiers").select("id,nom,created_at,clients(nom)").eq("entreprise_id",E.id).order("created_at",{ascending:false}),
  SB.from("documents").select("id,type,statut,chantier_id,total_ht,total_ttc,acompte_deduit,date_emission").eq("entreprise_id",E.id),
  SB.from("depenses").select("id,chantier_id,date_depense,categorie,libelle,heures,montant_ht,salarie_id,justificatif").eq("entreprise_id",E.id).order("date_depense",{ascending:false}).order("created_at",{ascending:false}),
  SB.from("salaries").select("id,nom,cout_horaire,actif").eq("entreprise_id",E.id).order("nom"),
  SB.from("paiements").select("document_id,montant,date_paiement,objet").eq("entreprise_id",E.id),
  SB.from("suivi_factures").select("id,reste").eq("entreprise_id",E.id)]);
 RT={ch:r[0].data||[],docs:r[1].data||[],deps:r[2].data||[],sal:r[3].data||[],paie:r[4].data||[],suivi:r[5].data||[]};
 if(RTC&&!RT.ch.some(function(c){return c.id==RTC}))RTC=null;
 if(RTC)detailChantier();else listeChantiers()}
function donneesChantier(id){return{ds:RT.docs.filter(function(d){return d.chantier_id==id}),deps:RT.deps.filter(function(x){return x.chantier_id==id})}}
function tuile(lib,val,cls,sous){return'<div class="sy-t'+(cls?" "+cls:"")+'"><small>'+lib+'</small><b>'+val+'</b>'+(sous?'<small>'+sous+'</small>':'')+'</div>'}
function ligneChantier(c){var b=etatChantier(c.id);return'<button class="item" type="button" data-rt="'+c.id+'"><span>'+esc(c.nom)+'<br><small>'+esc(c.clients&&c.clients.nom||"Sans client")+'<br>Devis\u00a0'+eur(b.prevu)+'<br>Facturé\u00a0'+eur(b.fact)+' · encaissé\u00a0'+eur(b.enc)+'<br>Dépenses\u00a0'+eur(b.dep)+'</small></span><span class="rt-m"><small>'+(b.reelle?"Marge":"Marge prévue")+'</small><br>'+margeTxt(b)+'</span></button>'}
function listeChantiers(){var box=$("rt"),p=periodeSynthese(RTP),o=syntheseChiffres(RT,p[0],p[1]);
 var h='<h2>Synthèse des opérations</h2><label for="rt_per">Période</label><select id="rt_per">'+Object.keys(RTPER).map(function(k){return'<option value="'+k+'"'+(k==RTP?" selected":"")+'>'+RTPER[k]+'</option>'}).join("")+'</select>'
  +'<div class="sy" id="sy">'+tuile("Chantiers en cours",String(o.cours),"",o.term?o.term+" terminé"+(o.term>1?"s":""):"")
  +tuile("Facturé HT",eur(o.fact),"",o.nbF+" facture"+(o.nbF>1?"s":"")+" émise"+(o.nbF>1?"s":""))
  +tuile("Encaissé",eur(o.enc),"sy-ok","paiements reçus")
  +tuile("Reste à encaisser",eur(o.reste),o.reste?"sy-av":"","à ce jour")
  +tuile("Dépenses HT",eur(o.dep),"","matériaux, heures…")
  +tuile("Résultat HT",eur(o.res),o.res<0?"sy-neg":"sy-ok","facturé − dépenses")+'</div>';
 if(!RT.ch.length){box.innerHTML=h+'<p class="note">Aucun chantier pour l’instant. Un chantier est créé quand vous remplissez « Chantier » dans un devis.</p>';return}
 var enC=RT.ch.filter(function(c){return!etatChantier(c.id).fini}),fin=RT.ch.filter(function(c){return etatChantier(c.id).fini});
 h+='<h3>Chantiers en cours</h3>'+(enC.length?'<div class="rt-l">'+enC.map(ligneChantier).join("")+'</div>':'<p class="note">Aucun chantier en cours.</p>');
 if(fin.length)h+='<h3>Chantiers terminés (entièrement facturés)</h3><div class="rt-l">'+fin.map(ligneChantier).join("")+'</div>';
 h+='<p class="note">Chiffres des chantiers depuis le début. Pour ajouter une dépense ou des heures : « Mes documents », dossiers « Dépenses » et « Salariés ».</p>';
 box.innerHTML=h}
function detailChantier(){var c=RT.ch.find(function(x){return x.id==RTC}),x=donneesChantier(RTC),b=etatChantier(RTC),box=$("rt");
 var conso=b.prevu?Math.round(b.dep/b.prevu*100):0;
 var h='<div class="dv-h"><h2>'+esc(c.nom)+'</h2><button class="btn o sm" type="button" data-rt-x="1">← Synthèse</button></div><p class="note">'+esc(c.clients&&c.clients.nom||"Sans client")+(b.fini?' · terminé (entièrement facturé)':' · en cours')+'</p>'
  +'<div class="sv-l"><div><span>Devis HT</span><b>'+eur(b.prevu)+'</b></div><div><span>Facturé HT</span><b>'+eur(b.fact)+'</b></div><div><span>Encaissé</span><b>'+eur(b.enc)+'</b></div><div><span>Dépenses HT</span><b>'+eur(b.dep)+'</b></div>'
  +'<div class="rt-mg"><span>'+(b.reelle?"Marge (facturé − dépenses)":"Marge prévue (devis − dépenses)")+'</span>'+margeTxt(b)+'</div></div>';
 if(b.prevu)h+='<div class="rt-bar" role="img" aria-label="Dépenses : '+conso+' % du devis"><i style="width:'+Math.min(100,conso)+'%" class="'+(conso>100?"rt-neg-b":conso>80?"rt-av-b":"")+'"></i></div><p class="note">Dépenses : '+conso+' % du montant des devis'+(conso>100?' — le chantier coûte plus que prévu.':conso>80?' — attention, le budget est presque atteint.':'.')+'</p>';
 var tsc=tempsParSalarie(x.deps,RT.sal,"0000-01-01","9999-12-31").filter(function(t){return t.h});if(tsc.length)h+='<p class="note">Heures sur ce chantier : '+tsc.map(function(t){return esc(t.nom)+' '+hFr(t.h)}).join(" · ")+'</p>';
 var cats=Object.keys(b.parCat);if(cats.length)h+='<ul class="sv-f">'+cats.map(function(k){return'<li>'+CAT_DEP[k]+' · '+eur(b.parCat[k])+' ('+pct(b.parCat[k],b.dep)+' %)</li>'}).join("")+'</ul>';
 h+='<h3>Dépenses du chantier</h3>'+(x.deps.length?'<div class="rt-d">'+x.deps.map(function(d){return'<div class="item"><span>'+esc(d.libelle||CAT_DEP[d.categorie])+'<br><small>'+new Date(d.date_depense+"T12:00:00").toLocaleDateString("fr-FR")+' · '+CAT_DEP[d.categorie]+(d.heures?' · '+hFr(d.heures):'')+'</small></span><span>'+(d.justificatif?'<button class="chip" type="button" data-ph-voir="'+esc(d.justificatif)+'" aria-label="Voir la photo de la facture">📎</button> ':'')+'<b>'+eur(+d.montant_ht)+'</b></span></div>'}).join("")+'</div>':'<p class="note">Aucune dépense pour l’instant.</p>');
 h+='<div class="row"><button class="btn o sm" type="button" data-rt-dep="'+c.id+'">Ajouter une dépense (Mes documents)</button></div>';
 box.innerHTML=h}
document.addEventListener("change",function(e){if(e.target.id=="rt_per"){RTP=e.target.value;listeChantiers()}});
$("rt").onclick=function(e){var t=e.target.closest("button");if(!t)return;var d=t.dataset;
 if(d.rt){RTC=d.rt;detailChantier();$("rt").scrollIntoView({block:"start"});return}
 if(d.rtX){RTC=null;listeChantiers();return}
 if(d.rtDep){DPC=d.rtDep;ongletEspace("docs");ouvrirClasseur("depenses");var dl=$("dl_f");if(dl)dl.scrollIntoView({block:"start"})}};
