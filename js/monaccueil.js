// Kazdom — « Mon accueil » (demande de l'utilisateur, 22/12/2026) : une fois connecté (entreprise), le logo « Kazdom »
// et l'ouverture de l'application mènent à une page d'accueil personnelle au lieu de la présentation (#presentation) :
// raccourcis, bulles (à faire, chantiers en cours, reste à encaisser, devis en attente, facturé ce mois), chantiers en cours
// avec leur avancement de facturation, et les choses à faire. Chaque bulle mène à la bonne page de « Mon espace ».
var AMN=0,AMD=null;
function amBulle(ic,lib,val,sous,go,cl){return'<button type="button" class="am-bu'+(cl?" "+cl:"")+'" data-am="'+go+'"><span class="am-ic" aria-hidden="true">'+ic+'</span><small>'+lib+'</small><b>'+val+'</b>'+(sous?'<small class="am-s">'+sous+'</small>':'')+'</button>'}
async function monAccueil(){if(!S||!E)return;var n=++AMN;annoncesAccueil();
 var r=await Promise.all([SB.from("chantiers").select("id,nom,commune,created_at,clients(nom)").eq("entreprise_id",E.id),
  SB.from("documents").select("id,type,statut,chantier_id,total_ht,total_ttc,acompte_deduit,date_emission,avenant_de,created_at").eq("entreprise_id",E.id),
  SB.from("paiements").select("montant,date_paiement,objet").eq("entreprise_id",E.id),
  SB.from("suivi_factures").select("id,numero,reste,echeance,client_nom,type_facture,situation_numero").eq("entreprise_id",E.id)]);
 if(n!=AMN||$("acc_moi").hidden)return;
 AMD={ch:r[0].data||[],docs:r[1].data||[],paie:r[2].data||[],suivi:(r[3].data||[]).map(nombres)};dessinerAccueil()}
function chantiersEnCours(D){var o={};D.ch.forEach(function(c){o[c.id]={c:c,prevu:0,fact:0,der:c.created_at}});
 D.docs.forEach(function(d){var x=o[d.chantier_id];if(!x)return;if(d.created_at>x.der)x.der=d.created_at;
  if(d.type=="devis"&&d.statut=="accepte")x.prevu=rd(x.prevu+(+d.total_ht||0));
  else if(d.type=="devis"&&d.avenant_de&&d.statut!="refuse"&&d.statut!="brouillon")x.prevu=rd(x.prevu+(+d.total_ht||0));
  else if((d.type=="facture"||d.type=="avoir")&&d.statut!="brouillon")x.fact=rd(x.fact+htEmis(d))});
 return Object.keys(o).map(function(k){return o[k]}).filter(function(x){return x.prevu>0&&x.fact<x.prevu-0.01}).sort(function(a,b){return a.der<b.der?1:-1})}
function dessinerAccueil(){var D=AMD,b=$("am_b");if(!D||!b)return;
 if(!D.docs.length){b.innerHTML='<div class="card am-c am-w"><h2>Bienvenue sur Kazdom 👋</h2><p class="note">Ici, vous verrez d’un coup d’œil vos chantiers en cours, ce qu’il reste à encaisser et ce qu’il y a à faire. Tout commence par un devis.</p><div class="row cl-h"><button class="btn" type="button" data-am="doc">Faire mon premier devis</button></div></div>';$("am_ch_c").hidden=true;$("am_f_c").hidden=true;return}
 var m=periodeExport("mois"),fm=0,em=0,ec=chantiersEnCours(D);
 D.docs.forEach(function(d){if((d.type=="facture"||d.type=="avoir")&&d.statut!="brouillon"&&d.date_emission>=m[0]&&d.date_emission<=m[1])fm=rd(fm+htEmis(d))});
 D.paie.forEach(function(p){if(p.date_paiement>=m[0]&&p.date_paiement<=m[1])em=rd(em+(+p.montant||0))});
 var ap=D.suivi.filter(function(s){return s.reste>0.005}),rest=ap.reduce(function(a,s){return rd(a+s.reste)},0),ret=ap.filter(function(s){return joursRetard(s)});
 var att=D.docs.filter(function(d){return d.type=="devis"&&!d.avenant_de&&d.statut=="envoye"}),attM=att.reduce(function(a,d){return rd(a+(+d.total_ht||0))},0);
 var sv={};D.suivi.forEach(function(s){sv[s.id]=s});var faire=listeRappels(DOCS||[],sv);
 b.innerHTML='<div class="am-g">'
  +amBulle("🔔","À faire",String(faire.length),faire.length?"à regarder":"tout est à jour ✅","faire",faire.length?"am-al":"")
  +amBulle("🏗️","Chantiers en cours",String(ec.length),ec.length?"à facturer : "+eur(ec.reduce(function(a,x){return rd(a+x.prevu-x.fact)},0))+" HT":"aucun pour l’instant","ch")
  +amBulle("💶","Reste à encaisser",eur(rest),ret.length?'<span class="am-r">⚠️ '+ret.length+' facture'+(ret.length>1?"s":"")+' en retard</span>':ap.length?ap.length+" facture"+(ap.length>1?"s":"")+" à payer":"tout est payé ✅","paie",rest>0.005?"am-ok":"")
  +amBulle("📨","Devis en attente",String(att.length),att.length?eur(attM)+" HT":"aucun en attente","devis")
  +amBulle("📈","Facturé ce mois-ci",eur(fm)+" HT","encaissé ce mois : "+eur(em),"fact","am-l")
  +'</div>';
 $("am_ch_c").hidden=!ec.length;
 $("am_ch").innerHTML=ec.slice(0,5).map(function(x){var p=Math.min(100,Math.round(x.fact/x.prevu*100)),cli=x.c.clients&&x.c.clients.nom;
  return'<button type="button" class="am-ch" data-am="c:'+x.c.id+'"><span class="am-cn"><b>'+esc(x.c.nom)+'</b><small>'+esc([cli,x.c.commune].filter(Boolean).join(" · "))+'</small></span><span class="am-bar" role="img" aria-label="Facturé '+p+' %"><i style="width:'+p+'%"></i></span><small class="am-cf">Facturé '+p+'\u00a0% · '+eur(x.fact)+' sur '+eur(x.prevu)+' HT</small></button>'}).join("")
  +(ec.length>5?'<div class="row cl-h"><button class="btn o sm" type="button" data-am="ch">Voir les '+ec.length+' chantiers</button></div>':'');
 $("am_f_c").hidden=!faire.length;
 $("am_f").innerHTML=faire.slice(0,4).map(function(x){return'<div class="item"><span>'+esc(x.t)+'<br><small>'+esc(x.s)+'</small></span><button class="chip" type="button" data-am="d:'+x.id+'">Ouvrir</button></div>'}).join("")
  +(faire.length>4?'<div class="row cl-h"><button class="btn o sm" type="button" data-am="faire">Voir tout ('+faire.length+')</button></div>':'')}
function allerEspace(k){if(location.hash!="#espace")location.hash="#espace";ongletEspace(k)}
$("acc_moi").addEventListener("click",async function(e){var t=e.target.closest("[data-am]");if(!t)return;var g=t.dataset.am;
 if(g=="pub"){ANGO="pub";return}
 if(t.tagName=="A"&&g)e.preventDefault();
 if(g=="doc"||g=="docs"){allerEspace(g);return}
 if(g=="cha"||g=="fact"){if(g=="fact"&&typeof choisirVue=="function"){RTV="glob";RTP="mois";RTC=null}allerEspace("cha");return}
 if(g=="ch"){RTV="ch";RTC=null;allerEspace("cha");return}
 if(g.indexOf("c:")==0){RTV="ch";RTC=g.slice(2);allerEspace("cha");return}
 if(g=="faire"){allerEspace("docs");var r=$("rap");if(r&&!r.hidden)setTimeout(function(){r.scrollIntoView({block:"start"})},50);return}
 if(g=="paie"||g=="devis"){allerEspace("docs");ouvrirClasseur(g=="paie"?"encaisser":"chantiers");return}
 if(g.indexOf("d:")==0){allerEspace("docs");var i=(DOCS||[]).findIndex(function(d){return d.id==g.slice(2)});if(i>-1)await voirDoc(i)}});
