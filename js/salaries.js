// Kazdom — dossier 📁 Salariés de « Mes documents » (choix de l'utilisateur, 19/12/2026) : fiche de chaque salarié (poste,
// taux horaire BRUT pour le relevé et la paie, coût horaire CHARGÉ pour la marge des chantiers), heures saisies À LA SEMAINE
// (grille du lundi au dimanche, chantier + heures par jour) et relevé d'heures du mois (imprimable / PDF).
// Une ligne d'heures = une dépense « main-d'œuvre » du chantier (salarie_id, heures, montant = heures × coût chargé).
// La table `depenses` n'a pas de modification : enregistrer une semaine ajoute les nouvelles lignes PUIS efface les anciennes.
var SLX=null,SLM="liste",SLW=null,SLG=null,SLMOIS=null,JOURS=["Lundi","Mardi","Mercredi","Jeudi","Vendredi","Samedi","Dimanche"];
function isoD(d){return d.getFullYear()+"-"+("0"+(d.getMonth()+1)).slice(-2)+"-"+("0"+d.getDate()).slice(-2)}
function dateLoc(s){return new Date(s+"T12:00:00")}
function jPlus(s,n){var d=dateLoc(s);d.setDate(d.getDate()+n);return isoD(d)}
function lundiDe(s){var d=dateLoc(s),k=(d.getDay()+6)%7;d.setDate(d.getDate()-k);return isoD(d)}
function jmFr(s){return dateLoc(s).toLocaleDateString("fr-FR",{day:"numeric",month:"long"})}
function moisFr(m){var p=m.split("-");return new Date(+p[0],+p[1]-1,1).toLocaleDateString("fr-FR",{month:"long",year:"numeric"})}
function finMois(m){var p=m.split("-");return isoD(new Date(+p[0],+p[1],0))}
function salarie(id){return OPS.sal.find(function(x){return x.id==id})}
function heuresSal(id,du,au){return OPS.deps.filter(function(d){return d.salarie_id==id&&d.date_depense>=du&&d.date_depense<=au})}
function listeSalaries(){if(!OPS.ok)return'<div class="empty">Chargement…</div>';
 if(!niveauPro())return verrouPro("Notez les heures de vos salariés à la semaine et sortez leur relevé d’heures du mois.");
 var s=SLX&&salarie(SLX);if(SLM=="form")return formSalarie(s);if(s&&SLM=="sem")return grilleSemaine(s);if(SLM=="rel")return releves(s?[s]:null);
 var act=OPS.sal.filter(function(x){return x.actif}),m=isoD(new Date()).slice(0,7),h='<div class="row cl-h"><button class="btn sm" type="button" data-sl="new">+ Nouveau salarié</button>'+(act.length?'<button class="btn o sm" type="button" data-sl="tous">Relevés du mois de tous</button>':'')+'</div><p class="note" id="sl_msg" role="status">'+flash()+'</p>';
 if(!act.length)return h+'<div class="empty">Aucun salarié. Ajoutez-les avec « + Nouveau salarié » : nom, poste et taux horaires.</div>';
 return h+act.map(function(x){var hm=heuresSal(x.id,m+"-01",finMois(m)).reduce(function(a,d){return rd(a+(+d.heures||0))},0);
  return'<div class="item cl-i"><span><b>'+esc(x.nom)+'</b>'+(x.poste?' · '+esc(x.poste):'')+'<br><small>Brut '+eur(+x.taux_brut)+' / h · coût chargé '+eur(+x.cout_horaire)+' / h · ce mois-ci : '+hFr(hm)+'</small></span><span class="cl-b"><button class="chip" type="button" data-sl="sem" data-id="'+x.id+'">Heures de la semaine</button><button class="chip" type="button" data-sl="rel" data-id="'+x.id+'">Relevé du mois</button><button class="chip" type="button" data-sl="mod" data-id="'+x.id+'">Modifier</button><button class="chip dng" type="button" data-sl="off" data-id="'+x.id+'">Retirer</button></span></div>'}).join("")
  +'<p class="note">Un salarié retiré garde ses heures passées dans les chantiers.</p>'}
function formSalarie(s){s=s||{};return'<div class="cl-f"><h3>'+(s.id?"Modifier le salarié":"Nouveau salarié")+'</h3><label for="sl_nom">Nom et prénom</label><input id="sl_nom" maxlength="80" value="'+esc(s.nom||"")+'" placeholder="Ex. : Jean Dupont">'
 +'<label for="sl_poste">Poste</label><input id="sl_poste" maxlength="80" value="'+esc(s.poste||"")+'" placeholder="Ex. : maçon, chef d’équipe, manœuvre">'
 +'<div class="rt-f"><div><label for="sl_brut">Taux horaire brut (€)</label><input id="sl_brut" type="number" min="0" max="1000" step="any" value="'+(s.id?+s.taux_brut:"")+'" placeholder="Ex. : 13,50"></div><div><label for="sl_cout">Coût horaire chargé (€)</label><input id="sl_cout" type="number" min="0" step="any" value="'+(s.id?+s.cout_horaire:"")+'" placeholder="Ex. : 30"></div></div>'
 +'<p class="note">Le taux brut figure sur le relevé d’heures (pour la paie). Le coût chargé (salaire + charges) sert à calculer la main-d’œuvre et la marge des chantiers.</p>'
 +'<p class="note">Dans le coût chargé, pensez à compter aussi la cotisation à la caisse des congés payés du BTP. Votre comptable peut vous donner le bon montant.</p>'
 +'<div class="row"><button class="btn sm" type="button" data-sl="ok">Enregistrer</button><button class="btn o sm" type="button" data-sl="annul">Annuler</button></div><p class="note" id="sl_msg" role="status">'+flash()+'</p></div>'}
// Grille de la semaine : SLG[jour] = [{ch, h}]
function chargerGrille(s){var ws=heuresSal(s.id,SLW,jPlus(SLW,6));SLG=JOURS.map(function(_,i){var dd=jPlus(SLW,i);return ws.filter(function(d){return d.date_depense==dd}).map(function(d){return{ch:d.chantier_id,h:+d.heures||""}})})}
function lireGrille(){if(!SLG)return;SLG.forEach(function(r,i){r.forEach(function(x,j){var c=$("sg_"+i+"_"+j+"_c"),h=$("sg_"+i+"_"+j+"_h");if(c)x.ch=c.value;if(h)x.h=h.value})})}
function grilleSemaine(s){if(!OPS.ch.length)return'<div class="row cl-h"><button class="btn o sm" type="button" data-sl="annul">← Salariés</button></div><div class="empty">Aucun chantier pour l’instant : les heures se notent sur un chantier. Un chantier est créé quand vous remplissez « Chantier » dans un devis.</div>';
 if(!SLW)SLW=lundiDe(isoD(new Date()));if(!SLG)chargerGrille(s);var tot=0;
 var h='<div class="cl-f sg"><div class="dv-h"><h3>Heures de '+esc(s.nom)+'</h3><button class="btn o sm" type="button" data-sl="annul">← Salariés</button></div>'
  +'<div class="sg-nav"><button class="chip" type="button" data-sl="wp" aria-label="Semaine précédente">←</button><b id="sg_t">Semaine du '+jmFr(SLW)+' au '+jmFr(jPlus(SLW,6))+'</b><button class="chip" type="button" data-sl="wn" aria-label="Semaine suivante">→</button></div>';
 h+=JOURS.map(function(j,i){var dd=jPlus(SLW,i),rows=SLG[i].length?SLG[i]:[{ch:"",h:""}];SLG[i]=rows;var st=0;
  var r=rows.map(function(x,k){st=rd(st+(+x.h||0));return'<div class="sg-l"><select id="sg_'+i+'_'+k+'_c" aria-label="Chantier du '+j.toLowerCase()+'">'+'<option value="">Chantier…</option>'+optChantiers(x.ch||(k==0&&i>0&&SLG[i-1][0]?SLG[i-1][0].ch:""))+'</select><input id="sg_'+i+'_'+k+'_h" type="number" min="0" max="24" step="0.25" inputmode="decimal" value="'+esc(String(x.h||""))+'" placeholder="h" aria-label="Heures du '+j.toLowerCase()+'">'+(k?'<button class="x" type="button" data-sg-del="'+i+'_'+k+'" aria-label="Retirer cette ligne">×</button>':'')+'</div>'}).join("");
  tot=rd(tot+st);return'<div class="sg-j"><div class="sg-d"><b>'+j+'</b> <small>'+jmFr(dd)+'</small></div>'+r+'<button class="lnk" type="button" data-sg-add="'+i+'">+ autre chantier</button></div>'}).join("");
 h+='<div class="sv-l"><div><span>Total de la semaine</span><b id="sg_tot">'+hFr(tot)+'</b></div></div><div class="row"><button class="btn sm" type="button" data-sl="sg_ok">Enregistrer la semaine</button></div><p class="note" id="sl_msg" role="status">'+flash()+'</p></div>';
 return h}
function totalGrille(){lireGrille();var t=0;SLG.forEach(function(r){r.forEach(function(x){t=rd(t+(+x.h||0))})});var e=$("sg_tot");if(e)e.textContent=hFr(t)}
// Relevé d'heures du mois d'un salarié (ou de tous si ss est null)
function releveSalarie(s,m){var ls=heuresSal(s.id,m+"-01",finMois(m)).slice().sort(function(a,b){return a.date_depense<b.date_depense?-1:a.date_depense>b.date_depense?1:0}),sem={},parCh={},tot=0,cout=0;
 ls.forEach(function(d){var w=lundiDe(d.date_depense),h=+d.heures||0;(sem[w]=sem[w]||[]).push(d);tot=rd(tot+h);cout=rd(cout+(+d.montant_ht||0));parCh[d.chantier_id]=rd((parCh[d.chantier_id]||0)+h)});
 var h='<div class="rel"><div class="rel-h"><div><b>'+esc(E&&E.nom||"")+'</b><br><small>Relevé d’heures</small></div><div><b>'+esc(s.nom)+'</b>'+(s.poste?'<br><small>'+esc(s.poste)+'</small>':'')+'<br><small>'+moisFr(m)+'</small></div></div>';
 if(!ls.length)return h+'<p class="note">Aucune heure notée ce mois-ci.</p></div>';
 h+='<table class="rel-t"><thead><tr><th>Date</th><th>Jour</th><th>Chantier</th><th class="r">Heures</th></tr></thead><tbody>'+Object.keys(sem).sort().map(function(w){var st=0;
  return sem[w].map(function(d){st=rd(st+(+d.heures||0));return'<tr><td>'+dateLoc(d.date_depense).toLocaleDateString("fr-FR")+'</td><td>'+JOURS[(dateLoc(d.date_depense).getDay()+6)%7]+'</td><td>'+esc(nomChantier(d.chantier_id))+'</td><td class="r">'+hFr(d.heures)+'</td></tr>'}).join("")
   +'<tr class="rel-s"><td colspan="3">Semaine du '+jmFr(w)+' au '+jmFr(jPlus(w,6))+'</td><td class="r">'+hFr(st)+'</td></tr>'}).join("")+'</tbody></table>';
 h+='<div class="sv-l rel-r"><div><span>Total des heures</span><b>'+hFr(tot)+'</b></div><div><span>Taux horaire brut</span><b>'+eur(+s.taux_brut)+'</b></div><div><span>Montant brut (heures × taux)</span><b>'+eur(rd(tot*(+s.taux_brut||0)))+'</b></div><div class="rel-c"><span>Coût chargé pour les chantiers</span><b>'+eur(cout)+'</b></div></div>'
  +'<p class="note">Par chantier : '+Object.keys(parCh).map(function(c){return esc(nomChantier(c))+' '+hFr(parCh[c])}).join(" · ")+'</p><p class="note rel-n">Heures normales et supplémentaires à distinguer par votre service de paie.</p></div>';
 return h}
function releves(ss){if(!SLMOIS)SLMOIS=isoD(new Date()).slice(0,7);var l=ss||OPS.sal.filter(function(x){return x.actif||heuresSal(x.id,SLMOIS+"-01",finMois(SLMOIS)).length});
 return'<div class="cl-f"><div class="dv-h"><h3>'+(ss?"Relevé d’heures":"Relevés d’heures de tous les salariés")+'</h3><button class="btn o sm" type="button" data-sl="annul">← Salariés</button></div><label for="sl_mois">Mois</label><input id="sl_mois" type="month" value="'+SLMOIS+'">'
  +'<div id="sl_rel">'+(l.length?l.map(function(s){return releveSalarie(s,SLMOIS)}).join(""):'<p class="note">Aucun salarié.</p>')+'</div><div class="row"><button class="btn sm" type="button" data-sl="print">Imprimer / PDF</button></div></div>'}
function imprimerReleve(){var z=$("impr");if(!z){z=document.createElement("div");z.id="impr";document.body.appendChild(z)}z.innerHTML=$("sl_rel").innerHTML;document.body.classList.add("print-rel");
 var fin=function(){document.body.classList.remove("print-rel");window.removeEventListener("afterprint",fin)};window.addEventListener("afterprint",fin);window.print();setTimeout(fin,1000)}
CLASSEURS_EXT.salaries={titre:"Salariés",u:" salarié",nb:function(){return OPS.ok?OPS.sal.filter(function(x){return x.actif}).length:null},rendu:listeSalaries};
(function(){
 function voir(m,id){SLM=m;SLX=id||null;listeDocs();var f=$("dl_f");if(f&&m!="liste")f.scrollIntoView({block:"start"})}
 document.addEventListener("input",function(e){if(DLF=="salaries"&&/^sg_\d+_\d+_h$/.test(e.target.id))totalGrille()});
 document.addEventListener("change",function(e){if(DLF=="salaries"&&e.target.id=="sl_mois"&&e.target.value){SLMOIS=e.target.value;listeDocs()}});
 $("dl").addEventListener("click",async function(e){if(DLF!="salaries")return;var t=e.target.closest("button");if(!t)return;var d=t.dataset,msg=function(x){var m=$("sl_msg");if(m)m.textContent=x};
  if(d.sgAdd!=null){lireGrille();SLG[+d.sgAdd].push({ch:"",h:""});listeDocs();return}
  if(d.sgDel){lireGrille();var p=d.sgDel.split("_");SLG[+p[0]].splice(+p[1],1);listeDocs();return}
  var a=d.sl;if(!a)return;
  if(a=="new")return voir("form");if(a=="mod")return voir("form",d.id);if(a=="annul"){SLG=null;return voir("liste")}
  if(a=="sem"){SLW=lundiDe(isoD(new Date()));SLG=null;return voir("sem",d.id)}
  if(a=="wp"||a=="wn"){SLW=jPlus(SLW,a=="wp"?-7:7);SLG=null;return voir("sem",SLX)}
  if(a=="rel")return voir("rel",d.id);if(a=="tous")return voir("rel");
  if(a=="print")return imprimerReleve();
  if(a=="off"){var so=salarie(d.id);if(!so||!confirm("Retirer "+so.nom+" ? Ses heures passées sont gardées."))return;await SB.from("salaries").update({actif:false}).eq("id",d.id);await docs();return}
  if(a=="ok"){var nm=$("sl_nom").value.trim(),br=+$("sl_brut").value||0,ct=+$("sl_cout").value||0;if(!nm){msg("Indiquez le nom du salarié.");return}
   if(br<0||br>1000||ct<0){msg("Vérifiez les taux horaires.");return}
   var row={nom:nm,poste:$("sl_poste").value.trim()||null,taux_brut:rd(br),cout_horaire:rd(ct)};t.disabled=true;
   var r=SLX?await SB.from("salaries").update(row).eq("id",SLX):await SB.from("salaries").insert(Object.assign({entreprise_id:E.id},row));t.disabled=false;
   if(r.error){msg(/row-level|policy/.test(r.error.message)?"Abonnement requis.":"Erreur, réessayez.");return}
   SLM="liste";SLX=null;FLASH="Salarié enregistré : "+nm+".";await docs();return}
  if(a=="sg_ok"){var s=salarie(SLX);if(!s)return;lireGrille();var ins=[],err="";
   SLG.forEach(function(r,i){var dd=jPlus(SLW,i),tj=0;r.forEach(function(x){var h=Math.round((+x.h||0)*100)/100;if(!h)return;if(h<0){err="Les heures ne peuvent pas être négatives.";return}if(!x.ch){err="Choisissez le chantier du "+JOURS[i].toLowerCase()+".";return}tj+=h;
    ins.push({entreprise_id:E.id,chantier_id:x.ch,categorie:"main_oeuvre",libelle:"Heures de "+s.nom,date_depense:dd,heures:h,montant_ht:rd(h*(+s.cout_horaire||0)),salarie_id:s.id})});if(tj>24)err="Plus de 24 heures le "+JOURS[i].toLowerCase()+" : vérifiez."});
   if(err){msg(err);return}
   var old=heuresSal(s.id,SLW,jPlus(SLW,6)).map(function(x){return x.id});t.disabled=true;
   if(ins.length){var ri=await SB.from("depenses").insert(ins);if(ri.error){t.disabled=false;msg(/row-level|policy/.test(ri.error.message)?"Abonnement requis.":"Erreur, réessayez : rien n’a été changé.");return}}
   if(old.length){var rdl=await SB.from("depenses").delete().in("id",old);if(rdl.error){t.disabled=false;await docs();msg("Erreur pendant la mise à jour : vérifiez la semaine.");return}}
   var tot=ins.reduce(function(x,y){return rd(x+y.heures)},0);SLG=null;FLASH="Semaine enregistrée : "+hFr(tot)+(+s.cout_horaire?"":" (coût chargé à 0 € : main-d’œuvre non chiffrée)")+".";await docs();return}});
})();
