// BatiDoc — rentabilité des chantiers : onglet « Chantiers » de « Mon espace » (#rt), formules Pro et Équipe.
// Recettes = factures ÉMISES HT du chantier (acomptes déduits retirés, au prorata HT/TTC) − avoirs émis HT.
// Prévu = devis du chantier (les devis acceptés s'il y en a, sinon tous sauf les refusés).
// Dépenses = table « depenses » (matériaux, main-d'œuvre, sous-traitance…), saisies HT.
var CAT_DEP={materiaux:"Matériaux",main_oeuvre:"Main-d’œuvre",sous_traitance:"Sous-traitance",location:"Location de matériel",deplacement:"Déplacements",autre:"Autre"};
var RT=null,RTC=null;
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
async function rentabilite(){var box=$("rt");if(!box)return;
 if(!S||!E){box.innerHTML='<h2>Rentabilité des chantiers</h2><p class="note">Connectez-vous pour suivre vos chantiers.</p>';return}
 if(!niveauPro()){box.innerHTML='<h2>Rentabilité des chantiers</h2><p class="note">Suivez ce que chaque chantier vous rapporte vraiment : devis, factures et dépenses (matériaux, main-d’œuvre, sous-traitance). Inclus dans les formules Pro et Équipe.</p><button class="btn sm" type="button" data-es-go="abo">Voir les formules</button>';return}
 var r=await Promise.all([SB.from("chantiers").select("id,nom,created_at,clients(nom)").eq("entreprise_id",E.id).order("created_at",{ascending:false}),
  SB.from("documents").select("id,type,statut,chantier_id,total_ht,total_ttc,acompte_deduit").eq("entreprise_id",E.id),
  SB.from("depenses").select("id,chantier_id,date_depense,categorie,libelle,heures,montant_ht").eq("entreprise_id",E.id).order("date_depense",{ascending:false}).order("created_at",{ascending:false})]);
 RT={ch:r[0].data||[],docs:r[1].data||[],deps:r[2].data||[]};
 if(RTC&&!RT.ch.some(function(c){return c.id==RTC}))RTC=null;
 if(RTC)detailChantier();else listeChantiers()}
function donneesChantier(id){return{ds:RT.docs.filter(function(d){return d.chantier_id==id}),deps:RT.deps.filter(function(x){return x.chantier_id==id})}}
function listeChantiers(){var box=$("rt"),h='<h2>Rentabilité des chantiers</h2>';
 if(!RT.ch.length){box.innerHTML=h+'<p class="note">Aucun chantier pour l’instant. Un chantier est créé quand vous remplissez « Chantier » dans un devis ou une facture.</p>';return}
 var tot={fact:0,dep:0};
 h+='<p class="note">Touchez un chantier pour ajouter ses dépenses et voir sa marge.</p><div class="rt-l">'+RT.ch.map(function(c){var x=donneesChantier(c.id),b=bilanChantier(x.ds,x.deps);tot.fact=rd(tot.fact+b.fact);tot.dep=rd(tot.dep+b.dep);
  return'<button class="item" type="button" data-rt="'+c.id+'"><span>'+esc(c.nom)+'<br><small>'+esc(c.clients&&c.clients.nom||"Sans client")+' · '+(b.reelle?"facturé "+eur(b.fact):b.prevu?"devis "+eur(b.prevu):"aucun devis")+' · dépenses '+eur(b.dep)+'</small></span><span class="rt-m"><small>'+(b.reelle?"Marge":"Marge prévue")+'</small><br>'+margeTxt(b)+'</span></button>'}).join("")+'</div>';
 if(tot.fact||tot.dep)h+='<div class="sv-l rt-tot"><div><span>Total facturé HT</span><b>'+eur(tot.fact)+'</b></div><div><span>Total des dépenses HT</span><b>'+eur(tot.dep)+'</b></div></div>';
 box.innerHTML=h}
function detailChantier(){var c=RT.ch.find(function(x){return x.id==RTC}),x=donneesChantier(RTC),b=bilanChantier(x.ds,x.deps),box=$("rt"),th="";try{th=localStorage.getItem("bd_th")||""}catch(e){}
 var conso=b.prevu?Math.round(b.dep/b.prevu*100):0;
 var h='<div class="dv-h"><h2>'+esc(c.nom)+'</h2><button class="btn o sm" type="button" data-rt-x="1">← Tous les chantiers</button></div><p class="note">'+esc(c.clients&&c.clients.nom||"Sans client")+'</p>'
  +'<div class="sv-l"><div><span>Devis HT</span><b>'+eur(b.prevu)+'</b></div><div><span>Facturé HT</span><b>'+eur(b.fact)+'</b></div><div><span>Dépenses HT</span><b>'+eur(b.dep)+'</b></div>'
  +'<div class="rt-mg"><span>'+(b.reelle?"Marge (facturé − dépenses)":"Marge prévue (devis − dépenses)")+'</span>'+margeTxt(b)+'</div></div>';
 if(b.prevu)h+='<div class="rt-bar" role="img" aria-label="Dépenses : '+conso+' % du devis"><i style="width:'+Math.min(100,conso)+'%" class="'+(conso>100?"rt-neg-b":conso>80?"rt-av-b":"")+'"></i></div><p class="note">Dépenses : '+conso+' % du montant des devis'+(conso>100?' — le chantier coûte plus que prévu.':conso>80?' — attention, le budget est presque atteint.':'.')+'</p>';
 var cats=Object.keys(b.parCat);if(cats.length)h+='<ul class="sv-f">'+cats.map(function(k){return'<li>'+CAT_DEP[k]+' · '+eur(b.parCat[k])+' ('+pct(b.parCat[k],b.dep)+' %)</li>'}).join("")+'</ul>';
 h+='<h3>Ajouter une dépense</h3><div class="rt-f"><div><label for="rt_cat">Type</label><select id="rt_cat">'+Object.keys(CAT_DEP).map(function(k){return'<option value="'+k+'">'+CAT_DEP[k]+'</option>'}).join("")+'</select></div>'
  +'<div><label for="rt_date">Date</label><input id="rt_date" type="date" value="'+aujourdhui()+'"></div>'
  +'<div class="rt-lib"><label for="rt_lib">Détail</label><input id="rt_lib" maxlength="200" placeholder="Ex. : ciment, facture fournisseur n°…"></div>'
  +'<div class="rt-h" hidden><label for="rt_h">Heures</label><input id="rt_h" type="number" min="0" step="any"></div><div class="rt-h" hidden><label for="rt_th">Coût d’une heure (€ HT, charges comprises)</label><input id="rt_th" type="number" min="0" step="any" value="'+esc(th)+'"></div>'
  +'<div><label for="rt_m">Montant HT (€)</label><input id="rt_m" type="number" min="0" step="any"></div></div>'
  +'<div class="row"><button class="btn sm" type="button" data-rt-add="1">Ajouter la dépense</button></div><p class="note" id="rt_msg" role="status"></p>';
 h+='<h3>Dépenses du chantier</h3>'+(x.deps.length?'<div class="rt-d">'+x.deps.map(function(d){return'<div class="item"><span>'+esc(d.libelle||CAT_DEP[d.categorie])+'<br><small>'+new Date(d.date_depense+"T12:00:00").toLocaleDateString("fr-FR")+' · '+CAT_DEP[d.categorie]+(d.heures?' · '+String(+d.heures).replace(".",",")+' h':'')+'</small></span><span><b>'+eur(+d.montant_ht)+'</b> <button class="x" type="button" data-rt-del="'+d.id+'" aria-label="Supprimer la dépense">×</button></span></div>'}).join("")+'</div>':'<p class="note">Aucune dépense pour l’instant.</p>');
 box.innerHTML=h}
function heuresMontant(){var h=+$("rt_h").value||0,t=+$("rt_th").value||0;if(h&&t)$("rt_m").value=String(rd(h*t))}
document.addEventListener("input",function(e){if(e.target.id=="rt_h"||e.target.id=="rt_th"){heuresMontant();if(e.target.id=="rt_th")try{localStorage.setItem("bd_th",e.target.value)}catch(x){}}});
document.addEventListener("change",function(e){if(e.target.id=="rt_cat")document.querySelectorAll(".rt-h").forEach(function(x){x.hidden=e.target.value!="main_oeuvre"})});
$("rt").onclick=async function(e){var t=e.target.closest("button");if(!t)return;var d=t.dataset;
 if(d.rt){RTC=d.rt;detailChantier();$("rt").scrollIntoView({block:"start"});return}
 if(d.rtX){RTC=null;listeChantiers();return}
 if(d.rtDel){if(!confirm("Supprimer cette dépense ?"))return;await SB.from("depenses").delete().eq("id",d.rtDel);await rentabilite();return}
 if(d.rtAdd){var m=+$("rt_m").value,cat=$("rt_cat").value,h=cat=="main_oeuvre"?+$("rt_h").value||null:null;
  if(!(m>0)){$("rt_msg").textContent="Indiquez le montant HT de la dépense.";return}
  t.disabled=true;var r=await SB.from("depenses").insert({entreprise_id:E.id,chantier_id:RTC,categorie:cat,libelle:$("rt_lib").value.trim(),date_depense:$("rt_date").value||aujourdhui(),heures:h,montant_ht:rd(m)});t.disabled=false;
  if(r.error){$("rt_msg").textContent=/row-level|policy/.test(r.error.message)?"Abonnement requis pour ajouter une dépense.":"Erreur, réessayez.";return}
  await rentabilite()}};
