// Kazdom — export pour le comptable (onglet « Synthèse », carte #cx sous la synthèse), toutes formules (ce sont les données de l'entreprise).
// Fichiers CSV lisibles par Excel en français : séparateur « ; », virgule décimale, UTF-8 avec BOM.
// Ventes = factures et avoirs ÉMIS dont la date d'émission est dans la période (avoirs en négatif).
// Encaissements = paiements reçus dont la date est dans la période.
var CX=null;
function jj(d){return d.getFullYear()+"-"+("0"+(d.getMonth()+1)).slice(-2)+"-"+("0"+d.getDate()).slice(-2)}
// Période choisie -> [début, fin] au format AAAA-MM-JJ (fin comprise)
function periodeExport(k,ref){var n=ref||new Date(),y=n.getFullYear(),m=n.getMonth(),q=Math.floor(m/3),D=function(a,b,c){return jj(new Date(a,b,c))};
 if(k=="mois")return[D(y,m,1),D(y,m+1,0)];if(k=="mois_p")return[D(y,m-1,1),D(y,m,0)];
 if(k=="trim")return[D(y,q*3,1),D(y,q*3+3,0)];if(k=="trim_p")return[D(y,q*3-3,1),D(y,q*3,0)];
 if(k=="an")return[D(y,0,1),D(y,11,31)];if(k=="an_p")return[D(y-1,0,1),D(y-1,11,31)];
 return[$("cx_du").value,$("cx_au").value]}
function nbFr(x){return(Math.round((+x||0)*100)/100).toFixed(2).replace(".",",")}
function dateFr(s){return s?s.slice(8,10)+"/"+s.slice(5,7)+"/"+s.slice(0,4):""}
// Champ CSV : guillemets si besoin ; un texte qui commence par = + - @ est neutralisé (formules Excel)
function champ(v){if(typeof v=="number")return nbFr(v);var s=String(v==null?"":v);if(/^[=+\-@\t\r]/.test(s))s="'"+s;return/[;"\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s}
function csv(lignes){return"\ufeff"+lignes.map(function(l){return l.map(champ).join(";")}).join("\r\n")+"\r\n"}
function natureFacture(d){if(d.type=="avoir")return"Avoir";return{acompte:"Facture d’acompte",situation:"Situation n° "+(d.situation_numero||1),solde:"Facture de solde"}[d.type_facture]||"Facture"}
// Part HT et TVA des acomptes déduits (montant TTC ramené au prorata HT/TTC de la facture)
function dedAcompte(d){var ded=+d.acompte_deduit||0,ttc=+d.total_ttc||0;if(!ded||!ttc)return{ht:0,tva:0};var ht=rd(ded*(+d.total_ht||0)/ttc);return{ht:ht,tva:rd(ded-ht)}}
function resumeExport(ds,ps){var r={nf:0,na:0,ht:0,tva:0,ttc:0,enc:0,taux:{}};
 ds.forEach(function(d){var s=d.type=="avoir"?-1:1,a=dedAcompte(d),ht=rd(s*((+d.total_ht||0)-a.ht)),tv=rd(s*((+d.total_tva||0)-a.tva));
  if(s>0)r.nf++;else r.na++;r.ht=rd(r.ht+ht);r.tva=rd(r.tva+tv);r.ttc=rd(r.ttc+ht+tv);
  var k=d.autoliquidation?"autoliquidation":String(+d.taux_tva);r.taux[k]=r.taux[k]||{ht:0,tva:0};r.taux[k].ht=rd(r.taux[k].ht+ht);r.taux[k].tva=rd(r.taux[k].tva+tv)});
 ps.forEach(function(p){r.enc=rd(r.enc+(+p.montant||0))});return r}
function lignesVentes(ds,suivi){var t=[["Date","N° pièce","Type","Client","SIREN client","Chantier","Devis d’origine","Facture d’origine","Total HT","Taux TVA (%)","TVA","Total TTC","Autoliquidation","Acomptes déduits HT","Acomptes déduits TVA","Retenue de garantie","Net à payer","Déjà payé","Reste à payer","Échéance"]];
 ds.forEach(function(d){var s=d.type=="avoir"?-1:1,a=dedAcompte(d),v=suivi[d.id]||{};
  t.push([dateFr(d.date_emission),d.numero,natureFacture(d),d.clients&&d.clients.nom||"",d.clients&&d.clients.siren||"",d.chantiers&&d.chantiers.nom||"",d.devis&&d.devis.numero||"",d.origine&&d.origine.numero||"",
   s*(+d.total_ht||0),+d.taux_tva||0,s*(+d.total_tva||0),s*(+d.total_ttc||0),d.autoliquidation?"oui":"non",a.ht,a.tva,
   d.type=="avoir"?"":+v.retenue||0,d.type=="avoir"?-(+d.total_ttc||0):(v.net!=null?+v.net:+d.total_ttc||0),d.type=="avoir"?"":+v.paye||0,d.type=="avoir"?"":+v.reste||0,d.type=="avoir"?"":dateFr(v.echeance)])});
 return t}
function lignesEncaissements(ps){var t=[["Date","Facture","Client","Moyen de paiement","Montant","Objet"]];
 ps.forEach(function(p){var d=p.documents||{};t.push([dateFr(p.date_paiement),d.numero||"",d.clients&&d.clients.nom||"",MODES[p.mode]||p.mode,+p.montant||0,p.objet=="retenue"?"Retenue de garantie":"Facture"])});return t}
async function chargerExport(){var box=$("cx_r");if(!E||!S){box.innerHTML="";return}var p=periodeExport($("cx_p").value);
 if(!p[0]||!p[1]||p[0]>p[1]){CX=null;box.innerHTML='<p class="note">Choisissez une date de début et une date de fin.</p>';return}
 box.innerHTML='<p class="note">Calcul…</p>';
 var r=await Promise.all([SB.from("documents").select("id,type,statut,numero,date_emission,type_facture,situation_numero,total_ht,total_tva,total_ttc,taux_tva,autoliquidation,acompte_deduit,clients(nom,siren),chantiers(nom),devis:devis_origine(numero),origine:facture_origine(numero)").eq("entreprise_id",E.id).in("type",["facture","avoir"]).neq("statut","brouillon").gte("date_emission",p[0]).lte("date_emission",p[1]).order("date_emission").order("numero"),
  SB.from("paiements").select("date_paiement,mode,montant,objet,documents(numero,clients(nom))").eq("entreprise_id",E.id).gte("date_paiement",p[0]).lte("date_paiement",p[1]).order("date_paiement"),
  SB.from("suivi_factures").select("id,retenue,net,paye,reste,echeance").eq("entreprise_id",E.id).gte("date_emission",p[0]).lte("date_emission",p[1])]);
 if(r[0].error||r[1].error){box.innerHTML='<p class="note">Erreur de chargement, réessayez.</p>';return}
 var su={};(r[2].data||[]).forEach(function(x){su[x.id]=x});CX={p:p,ds:r[0].data||[],ps:r[1].data||[],su:su};var k=resumeExport(CX.ds,CX.ps);
 box.innerHTML='<div class="sv-l"><div><span>Factures émises</span><b>'+k.nf+'</b></div><div><span>Avoirs émis</span><b>'+k.na+'</b></div><div><span>Chiffre d’affaires HT</span><b>'+eur(k.ht)+'</b></div>'
  +Object.keys(k.taux).map(function(t){return'<div><span>'+(t=="autoliquidation"?"Autoliquidation (TVA due par le client)":"TVA "+t.replace(".",",")+" %")+' sur '+eur(k.taux[t].ht)+' HT</span><b>'+eur(k.taux[t].tva)+'</b></div>'}).join("")
  +'<div><span>Total TTC</span><b>'+eur(k.ttc)+'</b></div><div><span>Encaissé sur la période</span><b>'+eur(k.enc)+'</b></div></div>'
  +'<p class="note">Acomptes déduits retirés pour ne pas compter deux fois. Pour des travaux, la TVA est en général due à l’encaissement (sauf option sur les débits) : votre comptable s’appuie alors sur le fichier des encaissements.</p>'}
function telechargerCsv(nom,txt){var b=new Blob([txt],{type:"text/csv;charset=utf-8"}),a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=nom;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(a.href)},5000)}
$("cx_p").onchange=function(){$("cx_dates").hidden=$("cx_p").value!="dates";chargerExport()};
$("cx_du").onchange=$("cx_au").onchange=chargerExport;
$("cx").onclick=function(e){var k=e.target.dataset.cx;if(!k)return;
 if(k=="ouvrir"){$("cx_c").hidden=!$("cx_c").hidden;if(!$("cx_c").hidden)chargerExport();return}
 if(!CX)return;var suf=CX.p[0]+"_"+CX.p[1]+".csv";
 if(k=="ventes")telechargerCsv("kazdom-ventes-"+suf,csv(lignesVentes(CX.ds,CX.su)));
 if(k=="enc")telechargerCsv("kazdom-encaissements-"+suf,csv(lignesEncaissements(CX.ps)))};
