// Kazdom — onglet « Synthèse des opérations » de « Mon espace » (#rt, clé interne "cha"), formules Pro et Équipe.
// Choix de l'utilisateur (19/12/2026) : SEULEMENT DES CHIFFRES ici, rien à remplir. Les dépenses se saisissent dans
// « Mes documents » › 📁 Dépenses (depenses.js), les salariés et leurs heures dans 📁 Salariés (salaries.js).
// Recettes = factures ÉMISES HT du chantier (acomptes déduits retirés, au prorata HT/TTC) − avoirs émis HT.
// Prévu = devis du chantier (les devis acceptés s'il y en a, sinon tous sauf les refusés).
// Dépenses = table « depenses » (matériaux, main-d'œuvre, sous-traitance…), saisies HT.
var CAT_DEP={materiaux:"Matériaux",main_oeuvre:"Main-d’œuvre",sous_traitance:"Sous-traitance",location:"Location de matériel",deplacement:"Déplacements",autre:"Autre"};
var RT=null,RTC=null,RTP="mois",RTV=(function(){try{return localStorage.getItem("bd_rtv")||"ch"}catch(e){return"ch"}})(),RTPER={mois:"Ce mois-ci",mois_p:"Le mois dernier",an:"Cette année",tout:"Depuis le début"};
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
function syntheseChiffres(R,du,au){var o={fact:0,enc:0,dep:0,reste:0,nbF:0,cours:0,term:0,tva:0,h:0,coutH:0,retN:0,retM:0,attN:0,attM:0,envN:0,accN:0},dc={},auj=aujourdhui();R.docs.forEach(function(d){dc[d.id]=d});
 R.docs.forEach(function(d){if((d.type=="facture"||d.type=="avoir")&&d.statut!="brouillon"&&d.date_emission&&d.date_emission>=du&&d.date_emission<=au){o.fact=rd(o.fact+htEmis(d));if(d.type=="facture")o.nbF++}
  // devis (hors avenants) : en attente de réponse aujourd'hui ; acceptés parmi ceux envoyés pendant la période
  if(d.type=="devis"&&!d.avenant_de){if(d.statut=="envoye"){o.attN++;o.attM=rd(o.attM+(+d.total_ht||0))}
   var j=String(d.created_at||"").slice(0,10);if(j>=du&&j<=au&&/^(envoye|accepte|refuse)$/.test(d.statut)){o.envN++;if(d.statut=="accepte")o.accN++}}});
 // TVA comprise dans les paiements reçus (au prorata TVA / TTC de la facture payée) : à mettre de côté pour la déclaration
 R.paie.forEach(function(p){if(p.date_paiement>=du&&p.date_paiement<=au){var m=+p.montant||0,f=dc[p.document_id];o.enc=rd(o.enc+m);if(f&&+f.total_ttc>0)o.tva=rd(o.tva+m*Math.max(0,(+f.total_ttc)-(+f.total_ht||0))/(+f.total_ttc))}});
 R.deps.forEach(function(x){if(x.date_depense>=du&&x.date_depense<=au){o.dep=rd(o.dep+(+x.montant_ht||0));if(+x.heures){o.h=rd(o.h+(+x.heures));o.coutH=rd(o.coutH+(+x.montant_ht||0))}}});
 R.suivi.forEach(function(s){var r=Math.max(0,+s.reste||0);o.reste=rd(o.reste+r);if(r>0&&s.echeance&&s.echeance<auj){o.retN++;o.retM=rd(o.retM+r)}});
 R.ch.forEach(function(c){etatChantier(c.id).fini?o.term++:o.cours++});
 o.res=rd(o.fact-o.dep);o.tres=rd(o.enc-o.dep);return o}
// Période d'avant, pour comparer (rien pour « depuis le début »)
function periodePrec(k){var n=new Date();if(k=="mois")return periodeExport("mois",new Date(n.getFullYear(),n.getMonth()-1,1));if(k=="mois_p")return periodeExport("mois",new Date(n.getFullYear(),n.getMonth()-2,1));if(k=="an")return periodeExport("an",new Date(n.getFullYear()-1,5,1));return null}
var RTPREC={mois:"mois dernier",mois_p:"mois d’avant",an:"an dernier"};
function compare(a,b){if(!RTPREC[RTP])return"";if(!b)return a?"rien le "+RTPREC[RTP]:"";var v=Math.round((a-b)/Math.abs(b)*100);return(v>0?"▲ +":v<0?"▼ −":"= ")+Math.abs(v)+"\u00a0% vs "+RTPREC[RTP]}
// Comparaison colorée : une hausse est bonne (vert) pour le facturé et l'encaissé, mauvaise (rouge) pour les dépenses (inv)
function compareC(a,b,inv){var t=compare(a,b);if(!t)return"";var up=b?a>b:a>0,dn=b&&a<b,c=up?(inv?"sy-mal":"sy-bon"):dn?(inv?"sy-bon":"sy-mal"):"";return{t:t,c:c}}
function encChantier(id){var ids={};RT.docs.forEach(function(d){if(d.chantier_id==id)ids[d.id]=1});var t=0;RT.paie.forEach(function(p){if(ids[p.document_id])t=rd(t+(+p.montant||0))});return t}
// Chantier terminé = tout le devis est facturé
function etatChantier(id){var x=donneesChantier(id),b=bilanChantier(x.ds,x.deps);b.enc=encChantier(id);b.fini=b.prevu>0&&b.fact>=b.prevu-0.01;return b}
async function rentabilite(){var box=$("rt");if(!box)return;
 if(!S||!E){box.innerHTML='<h2>Synthèse des opérations</h2><p class="note">Connectez-vous pour voir vos chiffres.</p>';return}
 if(!niveauPro()){box.innerHTML='<h2>Synthèse des opérations</h2><p class="note">Voyez d’un coup d’œil vos chantiers en cours, ce que vous avez facturé, encaissé et dépensé, et la marge de chaque chantier. Inclus dans les formules Pro et Équipe.</p><button class="btn sm" type="button" data-es-go="abo">Voir les formules</button>';return}
 var r=await Promise.all([SB.from("chantiers").select("id,nom,created_at,clients(nom)").eq("entreprise_id",E.id).order("created_at",{ascending:false}),
  SB.from("documents").select("id,type,statut,chantier_id,total_ht,total_ttc,acompte_deduit,date_emission,created_at,avenant_de").eq("entreprise_id",E.id),
  SB.from("depenses").select("id,chantier_id,date_depense,categorie,libelle,heures,montant_ht,salarie_id,justificatif").eq("entreprise_id",E.id).order("date_depense",{ascending:false}).order("created_at",{ascending:false}),
  SB.from("salaries").select("id,nom,cout_horaire,actif").eq("entreprise_id",E.id).order("nom"),
  SB.from("paiements").select("document_id,montant,date_paiement,objet").eq("entreprise_id",E.id),
  SB.from("suivi_factures").select("id,reste,echeance").eq("entreprise_id",E.id)]);
 RT={ch:r[0].data||[],docs:r[1].data||[],deps:r[2].data||[],sal:r[3].data||[],paie:r[4].data||[],suivi:r[5].data||[]};
 if(RTC&&!RT.ch.some(function(c){return c.id==RTC}))RTC=null;
 if(RTC)detailChantier();else listeChantiers()}
function donneesChantier(id){return{ds:RT.docs.filter(function(d){return d.chantier_id==id}),deps:RT.deps.filter(function(x){return x.chantier_id==id})}}
// Tuile de chiffre ; avec « go », c'est un bouton qui mène à la liste concernée
// ic = pictogramme, ac = couleur d'accent (bande en haut), n/f = nombre et format pour l'animation du chiffre
function tuile(lib,val,cls,sous,go,cmp,ic,ac,n,f){var t=go?"button":"div";if(typeof cmp=="string")cmp=cmp?{t:cmp,c:""}:null;
 return'<'+t+(go?' type="button" data-sy-go="'+go+'"':'')+' class="sy-t'+(cls?" "+cls:"")+(ac?" sy-a-"+ac:"")+'"><small class="sy-l">'+lib+'</small><b'+(n!=null?' data-n="'+n+'" data-f="'+(f||"eur")+'"':'')+'>'+val+'</b>'+(sous?'<small>'+sous+'</small>':'')+(cmp&&cmp.t?'<small class="sy-c'+(cmp.c?" "+cmp.c:"")+'">'+cmp.t+'</small>':'')+(go?'<small class="sy-v">Voir ›</small>':'')+'</'+t+'>'}
// Les chiffres montent de 0 à leur valeur (sauf si l'appareil demande moins d'animations)
function animerTuiles(box){var L=box.querySelectorAll(".sy-t b[data-n]");box.querySelectorAll(".sy-t").forEach(function(t,i){t.style.setProperty("--i",i)});
 if(!L.length||(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches)||!window.requestAnimationFrame)return;
 var t0=null,D=700,F=function(v,f){return f=="int"?String(Math.round(v)):f=="h"?hFr(Math.round(v)):eur(Math.round(v*100)/100)},fin=[].map.call(L,function(b){return b.textContent});
 function pas(ts){if(t0==null)t0=ts;var k=Math.min(1,(ts-t0)/D),e=1-Math.pow(1-k,3);
  L.forEach(function(b,i){if(!b.isConnected)return;b.textContent=k<1?F(+b.dataset.n*e,b.dataset.f):fin[i]});if(k<1)requestAnimationFrame(pas)}
 requestAnimationFrame(pas)}
function barre(lib,v,tot,cl){var p=tot>0?Math.round(v/tot*100):0;return'<span class="rt-pb"><span class="rt-pl">'+lib+' '+p+'\u00a0%</span><span class="rt-bar sm" role="img" aria-label="'+lib+' : '+p+' %"><i class="'+(cl||"")+'" style="width:'+Math.min(100,p)+'%"></i></span></span>'}
function ligneChantier(c){var b=etatChantier(c.id),sansDep=!b.dep&&(b.fact||b.prevu);
 return'<button class="item rt-it'+(b.fini?" rt-fini":"")+'" type="button" data-rt="'+c.id+'"><span class="rt-c"><span class="rt-n">'+esc(c.nom)+'</span><small>'+esc(c.clients&&c.clients.nom||"Sans client")+'<br>Devis\u00a0'+eur(b.prevu)+' · facturé\u00a0'+eur(b.fact)+'<br><span class="rt-e">Encaissé\u00a0'+eur(b.enc)+'</span> · <span class="rt-dp">dépenses\u00a0'+eur(b.dep)+'</span></small>'
  +(b.prevu?barre("Facturé",b.fact,b.prevu,"rt-b-fa"):'')+(b.fact?barre("Encaissé",b.enc,b.fact,"rt-b-ok"):'')+'</span>'
  +'<span class="rt-m"><small>'+(b.reelle?"Marge":"Marge prévue")+'</small><br>'+(sansDep?'<span class="rt-wn">⚠️ Aucune dépense saisie</span>':margeTxt(b))+'</span></button>'}
// Graphique des 6 derniers mois : facturé HT, encaissé, dépenses HT (barres groupées, un seul axe en euros)
var SYS=[["fact","Facturé HT"],["enc","Encaissé"],["dep","Dépenses HT"]]; // bleu, vert, orange hachuré
function moisSynthese(R){R=R||RT;var n=new Date(),r=[];for(var i=5;i>=0;i--){var d=new Date(n.getFullYear(),n.getMonth()-i,1),p=periodeExport("mois",d),o=syntheseChiffres(R,p[0],p[1]);r.push({l:d.toLocaleDateString("fr-FR",{month:"short"}),L:d.toLocaleDateString("fr-FR",{month:"long",year:"numeric"}),c:d.toLocaleDateString("fr-FR",{month:"short",year:"numeric"}),fact:o.fact,enc:o.enc,dep:o.dep})}return r}
function grapheSynthese(R){var M=moisSynthese(R),max=0;M.forEach(function(m){SYS.forEach(function(k){max=Math.max(max,m[k[0]])})});
 var h='<h3>Les 6 derniers mois</h3><div class="sy-lg">'+SYS.map(function(k,i){return'<span><i class="sy-s'+(i+1)+'"></i>'+k[1]+'</span>'}).join("")+'</div>';
 if(!max)return h+'<p class="note">Rien de facturé, encaissé ni dépensé sur les 6 derniers mois.</p>';
 h+='<div class="sy-g" role="group" aria-label="Facturé, encaissé et dépenses des 6 derniers mois">'+M.map(function(m,j){return'<button type="button" class="sy-m" data-sy-m="'+j+'" aria-label="'+esc(m.L)+' : '+SYS.map(function(k){return k[1]+' '+eur(m[k[0]])}).join(", ")+'"><span class="sy-bs">'+SYS.map(function(k,i){var v=m[k[0]];return'<i class="sy-s'+(i+1)+'" style="height:'+(v>0?Math.max(2,Math.round(v/max*100)):0)+'%"></i>'}).join("")+'</span><small>'+esc(m.l)+'</small></button>'}).join("")+'</div>'
  +'<p class="note sy-d" id="sy_d" aria-live="polite">Touchez un mois pour voir ses chiffres.</p>'
  +'<details class="sy-tb"><summary>Voir les chiffres</summary><table><thead><tr><th>Mois</th>'+SYS.map(function(k){return'<th>'+k[1]+'</th>'}).join("")+'</tr></thead><tbody>'+M.map(function(m){return'<tr><td>'+esc(m.c)+'</td>'+SYS.map(function(k){return'<td>'+eur(m[k[0]])+'</td>'}).join("")+'</tr>'}).join("")+'</tbody></table></details>';
 RT.mois=M;return h}
// Deux vues (demande de l'utilisateur, 21/12/2026) : « Par chantier » (la liste des chantiers, chacun ouvre SA synthèse) et « Globale »
// (période, 10 tuiles, graphique) ; vue gardée sur l'appareil (localStorage bd_rtv, « Par chantier » au départ)
function ongletsVue(){return'<div class="rt-vue" role="tablist" aria-label="Synthèse">'+[["ch","Par chantier"],["glob","Globale"]].map(function(x){return'<button type="button" role="tab" data-rt-vue="'+x[0]+'" aria-selected="'+(RTV==x[0])+'">'+x[1]+'</button>'}).join("")+'</div>'}
function choisirVue(v){RTV=v;try{localStorage.setItem("bd_rtv",v)}catch(e){}RTC=null;listeChantiers()}
function listeChantiers(){var box=$("rt"),h='<h2>Synthèse des opérations</h2>'+ongletsVue();
 if(RTV=="glob"){box.innerHTML=h+syntheseGlobale();animerTuiles(box);return}
 if(!RT.ch.length){box.innerHTML=h+'<p class="note">Aucun chantier pour l’instant. Un chantier est créé quand vous remplissez « Chantier » dans un devis.</p>';return}
 var enC=RT.ch.filter(function(c){return!etatChantier(c.id).fini}),fin=RT.ch.filter(function(c){return etatChantier(c.id).fini});
 h+='<p class="note">Touchez un chantier pour voir sa synthèse.</p>'+sectionCh("enc","🏗️","Chantiers en cours","",enC,'<p class="note">Aucun chantier en cours.</p>');
 if(fin.length)h+=sectionCh("fin","✅","Chantiers terminés","Entièrement facturés.",fin,"");
 h+='<p class="note">Chiffres des chantiers depuis le début. Pour ajouter une dépense ou des heures : « Mes documents », dossiers « Dépenses » et « Salariés ».</p>';
 box.innerHTML=h}
function syntheseGlobale(){var p=periodeSynthese(RTP),o=syntheseChiffres(RT,p[0],p[1]),pp=periodePrec(RTP),q=pp?syntheseChiffres(RT,pp[0],pp[1]):null;
 return'<label for="rt_per">Période</label><select id="rt_per">'+Object.keys(RTPER).map(function(k){return'<option value="'+k+'"'+(k==RTP?" selected":"")+'>'+RTPER[k]+'</option>'}).join("")+'</select>'
  +'<div class="sy" id="sy">'+tuile("Chantiers en cours",String(o.cours),"",o.term?o.term+" terminé"+(o.term>1?"s":""):"","liste",null,"🏗️","ch",o.cours,"int")
  +tuile("Facturé HT",eur(o.fact),"sy-fa",o.nbF+" facture"+(o.nbF>1?"s":"")+" émise"+(o.nbF>1?"s":""),"",q&&compareC(o.fact,q.fact),"🧾","fa",o.fact)
  +tuile("Encaissé TTC",eur(o.enc),"sy-ok","paiements reçus","",q&&compareC(o.enc,q.enc),"💶","ok",o.enc)
  +tuile("Reste à encaisser TTC",eur(o.reste),o.reste?"sy-av":"",o.retN?'<span class="sy-r">⚠️ dont '+o.retN+' facture'+(o.retN>1?"s":"")+' en retard : '+eur(o.retM)+'</span>':"à ce jour, aucune en retard","paie",null,"⏳","av",o.reste)
  +tuile("Dépenses HT",eur(o.dep),"sy-dp","matériaux, heures…","dep",q&&compareC(o.dep,q.dep,1),"🛒","dp",o.dep)
  +tuile("Résultat HT",eur(o.res),o.res<0?"sy-neg":"sy-ok","facturé − dépenses","",null,"📊",o.res<0?"dp":"ok",o.res)
  +tuile("Trésorerie",eur(o.tres),o.tres<0?"sy-neg":"sy-ok","encaissé − dépenses : l’argent vraiment rentré","",null,"🏦",o.tres<0?"dp":"ok",o.tres)
  +tuile("TVA à mettre de côté",eur(o.tva),"","TVA des paiements reçus (estimation)","",null,"💼","",o.tva)
  +tuile("Devis en attente",String(o.attN),"",(o.attN?eur(o.attM)+" HT · ":"")+(o.envN?"acceptés : "+pct(o.accN,o.envN)+"\u00a0% ("+o.accN+" sur "+o.envN+")":"aucun devis envoyé sur la période"),"devis",null,"📝","fa",o.attN,"int")
  +tuile("Heures des salariés",hFr(o.h),"",o.h?"coût "+eur(o.coutH):"aucune heure saisie","sal",null,"👷","",o.h,"h")+'</div>'
  +grapheSynthese(RT)}
// Sections « Chantiers en cours » / « Chantiers terminés » : un bouton ouvre ou ferme la liste (choix gardé sur l'appareil, ouvertes au départ)
function rtOuv(k){try{var o=JSON.parse(localStorage.getItem("bd_rto")||"{}");return o[k]!==false}catch(e){return true}}
function rtGarder(k,v){try{var o=JSON.parse(localStorage.getItem("bd_rto")||"{}");o[k]=v;localStorage.setItem("bd_rto",JSON.stringify(o))}catch(e){}}
function sectionCh(k,ic,tit,note,L,vide){var o=rtOuv(k);
 return'<h3 class="rt-sh" id="rt_'+k+'"><button type="button" class="rt-sec rt-sec-'+k+'" data-rt-sec="'+k+'" aria-expanded="'+o+'" aria-controls="rt_l_'+k+'"><span class="rt-st">'+tit+(note?'<small>'+note+'</small>':'')+'</span><span class="rt-nb">'+L.length+'</span><span class="rt-chv" aria-hidden="true">›</span></button></h3>'
  +'<div class="rt-sl" id="rt_l_'+k+'"'+(o?'':' hidden')+'>'+(L.length?'<div class="rt-l">'+L.map(function(c,i){return ligneChantier(c).replace('<button class="item rt-it','<button style="--i:'+i+'" class="item rt-it')}).join("")+'</div>':vide)+'</div>'}
function basculerSec(k,v){var b=document.querySelector('#rt [data-rt-sec="'+k+'"]'),l=$("rt_l_"+k);if(!b||!l)return;if(v==null)v=l.hidden;l.hidden=!v;b.setAttribute("aria-expanded",String(v));rtGarder(k,v)}
// Données d'un seul chantier, au format de RT (pour syntheseChiffres et le graphique)
function rChantier(id){var ds=RT.docs.filter(function(d){return d.chantier_id==id}),ids={};ds.forEach(function(d){ids[d.id]=1});
 return{ch:RT.ch.filter(function(c){return c.id==id}),docs:ds,deps:RT.deps.filter(function(x){return x.chantier_id==id}),sal:RT.sal,paie:RT.paie.filter(function(p){return ids[p.document_id]}),suivi:RT.suivi.filter(function(x){return ids[x.id]})}}
// Synthèse d'un chantier (depuis le début) : tuiles, barre des dépenses, heures, répartition, graphique, dépenses
// Dépenses du chantier (demande de l'utilisateur, 21/12/2026) : bloc repliable comme « Voir les chiffres », rangé PAR MOIS ;
// chaque mois se plie et se déplie (le plus récent ouvert) ; dans chaque mois, un cumul par salarié (heures et montant) et par type de dépense (matériaux…), le détail jour par jour se déplie.
function depensesParMois(deps){if(!deps.length)return'<details class="sy-tb rt-dm"><summary>Dépenses du chantier</summary><p class="note">Aucune dépense pour l’instant.</p></details>';
 var nomS={};RT.sal.forEach(function(x){nomS[x.id]=x.nom});var mois={},ordre=[];
 deps.forEach(function(d){var m=String(d.date_depense).slice(0,7);if(!mois[m]){mois[m]={t:0,g:{},o:[]};ordre.push(m)}var M=mois[m],k=d.salarie_id?"s:"+d.salarie_id:"c:"+d.categorie;
  if(!M.g[k]){M.g[k]={l:d.salarie_id?"Heures de "+(nomS[d.salarie_id]||"salarié retiré"):CAT_DEP[d.categorie]||"Autre",s:!!d.salarie_id,h:0,m:0,n:0,L:[]};M.o.push(k)}
  var G=M.g[k];G.h=rd(G.h+(+d.heures||0));G.m=rd(G.m+(+d.montant_ht||0));G.n++;G.j=G.j||{};G.j[d.date_depense]=1;G.L.push(d);M.t=rd(M.t+(+d.montant_ht||0))});
 ordre.sort().reverse();
 return'<details class="sy-tb rt-dm"><summary>Dépenses du chantier</summary>'+ordre.map(function(m){var M=mois[m],nm=new Date(m+"-15T12:00:00").toLocaleDateString("fr-FR",{month:"long",year:"numeric"});
  M.o.sort(function(a,b){return M.g[b].m-M.g[a].m});
  return'<details class="rt-mo"'+(m==ordre[0]?' open':'')+'><summary class="rt-moh"><b>'+esc(nm.charAt(0).toUpperCase()+nm.slice(1))+'</b><b>'+eur(M.t)+'</b></summary>'+M.o.map(function(k){var G=M.g[k];
   return'<details class="rt-dg"><summary><span>'+esc(G.l)+'<br><small>'+(G.s?hFr(G.h)+" · "+Object.keys(G.j).length+" jour"+(Object.keys(G.j).length>1?"s":""):G.n+" dépense"+(G.n>1?"s":""))+'</small></span><b>'+eur(G.m)+'</b></summary>'
    +G.L.map(function(d){var dt=new Date(d.date_depense+"T12:00:00").toLocaleDateString("fr-FR");return'<div class="item"><span>'+(G.s?dt+'<br><small>'+hFr(d.heures)+'</small>':esc(d.libelle||CAT_DEP[d.categorie])+'<br><small>'+dt+'</small>')+'</span><span>'+(d.justificatif?'<button class="chip" type="button" data-ph-voir="'+esc(d.justificatif)+'" aria-label="Voir la photo de la facture">📎</button> ':'')+'<b>'+eur(+d.montant_ht)+'</b></span></div>'}).join("")+'</details>'}).join("")+'</details>'}).join("")+'</details>'}
function detailChantier(){var c=RT.ch.find(function(x){return x.id==RTC}),x=donneesChantier(RTC),b=etatChantier(RTC),box=$("rt"),R=rChantier(RTC),o=syntheseChiffres(R,"0000-01-01","9999-12-31");
 var conso=b.prevu?Math.round(b.dep/b.prevu*100):0;
 var h='<div class="dv-h"><h2>'+esc(c.nom)+'</h2><button class="btn o sm" type="button" data-rt-x="1">← Tous les chantiers</button></div><p class="note">'+esc(c.clients&&c.clients.nom||"Sans client")+(b.fini?' · terminé (entièrement facturé)':' · en cours')+' · chiffres depuis le début</p>'
  +'<div class="sy" id="sy_c">'+tuile("Devis HT",eur(b.prevu),"","montant du marché","",null,"","",b.prevu)
  +tuile("Facturé HT",eur(b.fact),"",b.prevu?pct(b.fact,b.prevu)+"\u00a0% du devis":"","",null,"","",b.fact)
  +tuile("Encaissé TTC",eur(b.enc),"sy-ok","paiements reçus","",null,"","",b.enc)
  +tuile("Reste à encaisser TTC",eur(o.reste),"",o.retN?'<span class="sy-r">⚠️ dont '+o.retN+' facture'+(o.retN>1?"s":"")+' en retard : '+eur(o.retM)+'</span>':"à ce jour, aucune en retard","",null,"","",o.reste)
  +tuile("Dépenses HT",eur(b.dep),"sy-dp",b.prevu?conso+"\u00a0% du devis":"matériaux, heures…","",null,"","",b.dep)
  +'<div class="sy-t rt-mg"><small class="sy-l">'+(b.reelle?"Marge (facturé − dépenses)":"Marge prévue (devis − dépenses)")+'</small><b>'+margeTxt(b)+'</b></div>'
  +tuile("Trésorerie",eur(o.tres),o.tres<0?"sy-neg":"sy-ok","encaissé − dépenses","",null,"","",o.tres)
  +tuile("Heures des salariés",hFr(o.h),"",o.h?"coût "+eur(o.coutH):"aucune heure saisie","",null,"","",o.h,"h")+'</div>';
 if(b.prevu)h+='<div class="rt-bar" role="img" aria-label="Dépenses : '+conso+' % du devis"><i style="width:'+Math.min(100,conso)+'%" class="'+(conso>100?"rt-neg-b":conso>80?"rt-av-b":"")+'"></i></div><p class="note">Dépenses : '+conso+' % du montant des devis'+(conso>100?' — le chantier coûte plus que prévu.':conso>80?' — attention, le budget est presque atteint.':'.')+'</p>';
 var tsc=tempsParSalarie(x.deps,RT.sal,"0000-01-01","9999-12-31").filter(function(t){return t.h});if(tsc.length)h+='<p class="note">Heures sur ce chantier : '+tsc.map(function(t){return esc(t.nom)+' '+hFr(t.h)}).join(" · ")+'</p>';
 var cats=Object.keys(b.parCat);if(cats.length)h+='<ul class="sv-f">'+cats.map(function(k){return'<li>'+CAT_DEP[k]+' · '+eur(b.parCat[k])+' ('+pct(b.parCat[k],b.dep)+' %)</li>'}).join("")+'</ul>';
 h+=grapheSynthese(R);
 h+=depensesParMois(x.deps);
 h+='<div class="row"><button class="btn o sm" type="button" data-rt-dep="'+c.id+'">Ajouter une dépense (Mes documents)</button></div>';
 box.innerHTML=h;animerTuiles(box)}
document.addEventListener("change",function(e){if(e.target.id=="rt_per"){RTP=e.target.value;listeChantiers()}});
$("rt").onclick=function(e){var t=e.target.closest("button");if(!t)return;var d=t.dataset;
 if(d.syM!=null){var m=RT.mois[+d.syM];document.querySelectorAll("#rt .sy-m").forEach(function(x){x.classList.toggle("on",x==t)});$("sy_d").innerHTML="<b>"+esc(m.L)+"</b> : "+SYS.map(function(k,i){return'<span class="sy-k"><i class="sy-s'+(i+1)+'"></i>'+k[1]+" "+eur(m[k[0]])+"</span>"}).join(" ");return}
 if(d.syGo){var g=d.syGo;if(g=="liste"){choisirVue("ch");basculerSec("enc",true);var l=$("rt_enc");if(l)l.scrollIntoView({block:"start"});return}
  ongletEspace("docs");if(g=="dep"){DPC="";ouvrirClasseur("depenses")}else if(g=="sal")ouvrirClasseur("salaries");else if(g=="devis")ouvrirClasseur("chantiers");else if(g=="paie")ouvrirClasseur("encaisser");
  var z=$("dl_f");if(z)z.scrollIntoView({block:"start"});return}
 if(d.rtVue){choisirVue(d.rtVue);return}
 if(d.rtSec){basculerSec(d.rtSec);return}
 if(d.rt){RTC=d.rt;detailChantier();$("rt").scrollIntoView({block:"start"});return}
 if(d.rtX){RTC=null;listeChantiers();return}
 if(d.rtDep){DPC=d.rtDep;ongletEspace("docs");ouvrirClasseur("depenses");var dl=$("dl_f");if(dl)dl.scrollIntoView({block:"start"})}};
