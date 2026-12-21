// Kazdom — dossier 📁 Dépenses de « Mes documents » (choix de l'utilisateur, 19/12/2026) : la saisie des dépenses de chantier
// (matériaux, location, sous-traitance, photo de la facture du fournisseur…) a quitté l'onglet « Chantiers », devenu
// « Synthèse des opérations » (seulement des chiffres). Les heures des salariés sont dans le dossier 📁 Salariés (salaries.js).
// OPS : chantiers, dépenses et salariés de l'entreprise, rechargés à chaque docs().
var OPS={ch:[],deps:[],sal:[],ok:false},DPC="",FLASH="";
// Message à afficher au prochain dessin du dossier (la liste est redessinée après chaque enregistrement)
function flash(){return esc(FLASH)}
["dl","dl_f","es_tabs"].forEach(function(id){$(id).addEventListener("click",function(){FLASH=""},true)});
async function chargerOps(){if(!S||!E){OPS={ch:[],deps:[],sal:[],ok:false};return}
 var r=await Promise.all([SB.from("chantiers").select("id,nom,adresse,code_postal,commune,territoire,client_id,created_at,clients(nom)").eq("entreprise_id",E.id).order("created_at",{ascending:false}),
  SB.from("depenses").select("id,chantier_id,date_depense,categorie,libelle,heures,montant_ht,salarie_id,justificatif").eq("entreprise_id",E.id).order("date_depense",{ascending:false}).order("created_at",{ascending:false}),
  SB.from("salaries").select("id,nom,poste,taux_brut,cout_horaire,actif").eq("entreprise_id",E.id).order("nom")]);
 OPS={ch:r[0].data||[],deps:r[1].data||[],sal:r[2].data||[],ok:true}}
function nomChantier(id){var c=OPS.ch.find(function(x){return x.id==id});return c?c.nom:"Chantier"}
function optChantiers(sel,tous){return(tous?'<option value="">Tous les chantiers</option>':'')+OPS.ch.map(function(c){return'<option value="'+c.id+'"'+(c.id==sel?" selected":"")+'>'+esc(c.nom)+'</option>'}).join("")}
function depAutres(){return OPS.deps.filter(function(d){return!d.salarie_id})}
function dateFrC(s){return new Date(s+"T12:00:00").toLocaleDateString("fr-FR")}
function verrouPro(t){return'<p class="note">'+t+' Inclus dans les formules Pro et Équipe.</p><div class="row cl-h"><button class="btn sm" type="button" data-es-go="abo">Voir les formules</button></div>'}
function listeDepenses(){if(!OPS.ok)return'<div class="empty">Chargement…</div>';
 if(!niveauPro())return verrouPro("Notez les dépenses de chaque chantier (matériaux, location, sous-traitance) pour connaître votre marge.");
 if(!OPS.ch.length)return'<div class="empty">Aucun chantier pour l’instant. Un chantier est créé quand vous remplissez « Chantier » dans un devis.</div>';
 if(typeof retirerPhoto=="function")retirerPhoto();
 var sel=DPC||OPS.ch[0].id,h='<div class="cl-f dp-f"><h3>Ajouter une dépense</h3><label for="dp_ch">Chantier</label><select id="dp_ch">'+optChantiers(sel)+'</select>'
  +'<div class="rt-f"><div><label for="rt_cat">Type</label><select id="rt_cat">'+Object.keys(CAT_DEP).map(function(k){return'<option value="'+k+'">'+CAT_DEP[k]+'</option>'}).join("")+'</select></div><div><label for="rt_date">Date</label><input id="rt_date" type="date" value="'+aujourdhui()+'"></div>'
  +'<div class="rt-lib"><label for="rt_lib">Détail</label><input id="rt_lib" maxlength="200" placeholder="Ex. : ciment, facture fournisseur n°…"></div><div class="rt-mr"><div class="rt-mt"><label for="rt_m">Montant HT (€)</label><input id="rt_m" type="number" min="0" step="any"></div><button class="btn o sm rt-pz" type="button" data-ph="1" aria-label="Scanner une facture, un ticket ou une note de frais avec l’appareil photo">📷 Scanner</button><button class="btn o sm rt-pz" type="button" data-ph="f" aria-label="Importer une photo ou une facture en PDF">🖼️ Importer</button></div></div>'
  +'<div class="rt-ph rt-pz"><p class="note rt-phl">Facture, ticket de caisse ou note de frais</p><input type="file" id="rt_ph" accept="image/*" capture="environment" hidden><input type="file" id="rt_phf" accept="image/*,application/pdf,.pdf" hidden><div id="rt_phv" hidden><img id="rt_phi" alt="Photo de la facture du fournisseur"><button class="x" type="button" data-ph-x="1" aria-label="Retirer la photo">×</button></div><p class="note" id="rt_phm" role="status"></p></div>'
  +'<div class="row"><button class="btn sm" type="button" data-dp="add">Ajouter la dépense</button></div><p class="note" id="rt_msg" role="status">'+flash()+'</p><p class="note">Les heures des salariés se notent dans le dossier « Salariés ».</p></div>';
 var ls=depAutres().filter(function(d){return!DPC||d.chantier_id==DPC}),tot=0;ls.forEach(function(d){tot=rd(tot+(+d.montant_ht||0))});
 h+='<label for="dp_f">Afficher</label><select id="dp_f">'+optChantiers(DPC,true)+'</select>';
 h+=ls.length?'<div class="rt-d">'+ls.map(function(d){return'<div class="item"><span>'+esc(d.libelle||CAT_DEP[d.categorie])+'<br><small>'+dateFrC(d.date_depense)+' · '+CAT_DEP[d.categorie]+(DPC?'':' · '+esc(nomChantier(d.chantier_id)))+'</small></span><span>'+(d.justificatif?'<button class="chip" type="button" data-ph-voir="'+esc(d.justificatif)+'" aria-label="Voir la photo de la facture">📎</button> ':'')+'<b>'+eur(+d.montant_ht)+'</b> <button class="x" type="button" data-dp-del="'+d.id+'" aria-label="Supprimer la dépense">×</button></span></div>'}).join("")+'</div><div class="sv-l"><div><span>Total HT</span><b>'+eur(tot)+'</b></div></div>':'<p class="note">Aucune dépense pour l’instant.</p>';
 return h}
// Main-d’œuvre : pas de photo de facture (les heures se notent dans « Salariés ») : on cache Scanner / Importer.
function photoSelonType(){var c=$("rt_cat"),mo=c&&c.value=="main_oeuvre";document.querySelectorAll(".dp-f .rt-pz").forEach(function(x){x.hidden=mo});var r=document.querySelector(".dp-f .rt-mr");if(r)r.classList.toggle("mo",mo);if(mo&&typeof retirerPhoto=="function"){retirerPhoto();var m=$("rt_phm");if(m)m.textContent=""}}
CLASSEURS_EXT.depenses={titre:"Dépenses",u:" dépense",nb:function(){return OPS.ok?depAutres().length:null},rendu:listeDepenses};
(function(){
 document.addEventListener("change",function(e){if(DLF!="depenses")return;if(e.target.id=="dp_f"){DPC=e.target.value;listeDocs()}else if(e.target.id=="dp_ch")DPC=DPC&&e.target.value;else if(e.target.id=="rt_cat")photoSelonType()});
 $("dl").addEventListener("click",async function(e){if(DLF!="depenses")return;var t=e.target.closest("button");if(!t)return;var d=t.dataset,msg=function(x){$("rt_msg").textContent=x};
  if(d.dpDel){if(!confirm("Supprimer cette dépense ?"))return;var dd=OPS.deps.find(function(x){return x.id==d.dpDel});var r0=await SB.from("depenses").delete().eq("id",d.dpDel);if(!r0.error&&dd&&dd.justificatif)await SB.storage.from("justificatifs").remove([dd.justificatif]);await docs();return}
  if(d.dp=="add"){var m=+$("rt_m").value,ch=$("dp_ch").value;if(!(m>0)){msg("Indiquez le montant HT de la dépense.");return}
   t.disabled=true;var jf=null;try{jf=typeof envoyerPhoto=="function"?await envoyerPhoto():null}catch(x){t.disabled=false;msg(/row-level|policy|security/i.test(x.message||"")?"Abonnement requis pour ajouter une dépense.":"La photo n’a pas pu être enregistrée. Réessayez, ou retirez-la.");return}
   var r=await SB.from("depenses").insert({entreprise_id:E.id,chantier_id:ch,categorie:$("rt_cat").value,libelle:$("rt_lib").value.trim(),date_depense:$("rt_date").value||aujourdhui(),montant_ht:rd(m),justificatif:jf});t.disabled=false;
   if(r.error&&jf)await SB.storage.from("justificatifs").remove([jf]);
   if(r.error){msg(/row-level|policy/.test(r.error.message)?"Abonnement requis pour ajouter une dépense.":"Erreur, réessayez.");return}
   await docs();var mm=$("rt_msg");if(mm)mm.textContent="Dépense ajoutée : "+eur(m)+" HT sur « "+nomChantier(ch)+" »."}});
 var dc=docs;docs=async function(){await chargerOps();return dc.apply(this,arguments)};
})();
