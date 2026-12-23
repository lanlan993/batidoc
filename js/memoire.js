// Kazdom — mémoire technique d'un dossier de réponse (demande de l'utilisateur, 23/12/2026).
// Rubriques MTS : a = ce que l'acheteur attend, s = phrases à ajouter d'un toucher ([…] = à compléter), r = partie sur l'entreprise,
// reprise du dernier mémoire. On ne remplit tout seul que des faits connus (fiche entreprise, marché, salariés) : rien n'est inventé.
var MTS=[
{k:"ent",r:1,t:"Présentation de l’entreprise",a:"Qui vous êtes, votre métier, votre expérience.",s:["Créée en […], notre entreprise est spécialisée dans […].","Nous intervenons principalement sur le territoire de […].","Notre interlocuteur unique pour ce marché sera […], joignable au […]."]},
{k:"comp",t:"Compréhension du chantier",a:"Montrez que vous avez lu le CCTP et vu les difficultés du site.",s:["Nous avons visité le site le […] et relevé les contraintes suivantes : […].","Le site reste occupé pendant les travaux : nous prévoyons […] pour limiter la gêne.","Les points délicats de ce chantier sont […]."]},
{k:"hum",r:1,t:"Moyens humains",a:"L’équipe prévue, son encadrement, ses qualifications.",s:["Le chantier sera dirigé par […], qui a […] ans d’expérience.","L’équipe affectée au chantier comptera […] personnes.","Nos salariés disposent des habilitations suivantes : […].","Nous ferons appel à un sous-traitant pour […]."]},
{k:"mat",r:1,t:"Moyens matériels",a:"Véhicules, engins, outillage, échafaudages.",s:["Matériel en propre :\n- […]\n- […]","Matériel loué pour ce chantier : […]."]},
{k:"meth",t:"Méthode et déroulement des travaux",a:"Les étapes, dans l’ordre, et les matériaux proposés. C’est souvent la partie la plus notée.",s:["Étape 1, préparation : installation du chantier, protections, approvisionnements.","Étape 2, réalisation : […].","Étape 3, finitions : contrôles, nettoyage, levée des réserves.","Les matériaux proposés sont […]. Leurs fiches techniques sont jointes."]},
{k:"plan",t:"Planning et délais",a:"La durée de chaque étape et comment vous tenez les délais.",s:["Durée totale prévue : […] semaines, dont […] de préparation.","Les délais de livraison par bateau sont pris en compte : les commandes partiront dès […].","En cas de retard ou d’intempéries, nous […]."]},
{k:"qse",r:1,t:"Qualité et sécurité",a:"Vos contrôles, la protection des salariés et du public.",s:["Un contrôle est fait à la fin de chaque étape par […] et noté dans […].","Le chantier est balisé et fermé au public par […].","Les équipements de protection individuelle fournis à l’équipe sont […]."]},
{k:"env",r:1,t:"Environnement et déchets",a:"Tri, évacuation, bruit, poussière, propreté.",s:["Les déchets sont triés sur place en […] catégories, puis évacués vers […].","Les travaux bruyants sont faits entre […] et […].","Le chantier est nettoyé […]."]},
{k:"ref",r:1,t:"Références de chantiers similaires",a:"Trois à cinq chantiers proches de celui-ci : lieu, année, montant, client.",s:["- […] (lieu), […] (année), […] € HT, pour […]."]},
{k:"aut",t:"Autres points demandés",a:"Ce que le règlement demande en plus. Laissez vide si rien.",s:[]}];
var MT=null,mtT,mtFile=Promise.resolve(true);
function mtFaits(k){var e=E||{},m=(DS&&DS.marches)||{},L=[],x;
 if(k=="ent"){if(e.nom)L.push(e.nom+(e.forme_capital||e.forme_juridique?", "+(e.forme_capital||e.forme_juridique):""));if(e.siret)L.push("SIRET : "+e.siret);if(e.rcs)L.push(e.rcs);if(e.adresse)L.push("Adresse : "+e.adresse);
  x=[e.telephone,e.email].filter(Boolean).join(" · ");if(x)L.push("Contact : "+x);if(e.assurance_decennale)L.push("Assurance décennale : "+e.assurance_decennale+(e.assurance_zone?" (zone couverte : "+e.assurance_zone+")":""))}
 if(k=="comp"&&m.titre)L.push("Objet du marché : "+m.titre+(m.acheteur?", pour "+m.acheteur:"")+".");
 if(k=="hum"){var n={};OPS.sal.forEach(function(s){if(s.actif!==false&&s.poste){var p=s.poste.trim();if(p)n[p]=(n[p]||0)+1}});x=Object.keys(n);if(x.length)L=["Effectif de l’entreprise :"].concat(x.map(function(p){return"- "+p+" : "+n[p]}))}
 if(k=="env"&&e.dechets_collecte)L.push("Point de collecte habituel des déchets : "+e.dechets_collecte+".");
 return L.join("\n")}
function mtTrous(){return MTS.filter(function(s){return/\[…\]/.test(MT[s.k]||"")})}
function mtMsg(t){var m=$("mt_m");if(m)m.textContent=t||""}
// Enregistrements à la suite (jamais deux en même temps), 1 s après la dernière frappe
function mtSauver(){clearTimeout(mtT);mtT=null;if(!MT||!DS)return mtFile;var id=DS.id,ds=DS,v=Object.assign({},MT);
 mtFile=mtFile.then(async function(){try{var r=await SB.from("dossiers").update({memoire:v,memoire_le:new Date().toISOString()}).eq("id",id);if(r.error)throw r.error;ds.memoire=v;mtMsg("Enregistré ✓");return true}catch(e){mtMsg("Non enregistré. Vérifiez votre connexion : vos textes restent ici, n’actualisez pas la page.");return false}});return mtFile}
function mtHaut(t){t.style.height="auto";t.style.height=Math.max(96,t.scrollHeight+2)+"px"}
function mtEtat(){MTS.forEach(function(s){var v=(MT[s.k]||"").trim(),d=$("mt_e_"+s.k),f=v&&v==mtFaits(s.k)&&s.k!="env";d.textContent=!v?"vide":/\[…\]/.test(v)?"à compléter":f?"à enrichir":"✓";d.className="mt-e"+(!v||f?"":/\[…\]/.test(v)?" tc":" ok")})}
async function ouvrirMemoire(){if(!DS||!E)return;var ds=DS;
 if(!OPS.ok){try{await chargerOps()}catch(e){}}
 var note="";
 if(ds.memoire)MT=Object.assign({},ds.memoire);
 else{var anc=null;try{var r=await SB.from("dossiers").select("memoire").eq("entreprise_id",E.id).neq("id",ds.id).not("memoire","is",null).order("memoire_le",{ascending:false}).limit(1);anc=r.data&&r.data[0]&&r.data[0].memoire}catch(e){}
  if(DS!==ds)return;MT={};MTS.forEach(function(s){MT[s.k]=(s.r&&anc&&anc[s.k])||mtFaits(s.k)});
  note=anc?"Les parties sur votre entreprise sont reprises de votre dernier mémoire. Vérifiez-les, puis écrivez celles du chantier.":"Kazdom a rempli ce qu’il connaît déjà. Complétez le reste avec vos mots."}
 if(DS!==ds)return;
 var o=$("mt");if(!o){o=document.createElement("div");o.id="mt";o.setAttribute("role","dialog");o.setAttribute("aria-modal","true");o.setAttribute("aria-labelledby","mt_t");document.body.appendChild(o);o.addEventListener("click",mtClic);o.addEventListener("input",mtSaisie)}
 var ch=(OPS.ch||[]).filter(function(c){return c.nom}).slice(0,12);
 o.innerHTML='<div class="mt-h"><button type="button" class="mt-x" data-mt="x">← Dossier</button><b id="mt_t">Mémoire technique</b><span id="mt_m" role="status"></span></div><div class="mt-b">'
 +'<p class="mt-ti">'+esc((DS.marches||{}).titre||"")+'</p>'+(note?'<p class="mt-no">'+note+'</p>':'')
 +'<p class="note">Lisez d’abord le règlement (RC) : suivez ses critères de notation. Si l’acheteur fournit son propre cadre de mémoire, utilisez le sien. Une partie vide n’apparaît pas dans le PDF.</p>'
 +MTS.map(function(s,i){return'<section class="mt-s"><div class="mt-st"><span class="ds-n" aria-hidden="true">'+(i+1)+'</span><label for="mt_'+s.k+'">'+s.t+'</label><span class="mt-e" id="mt_e_'+s.k+'"></span></div><p class="note">'+s.a+'</p><textarea id="mt_'+s.k+'" data-mk="'+s.k+'" maxlength="9000">'+esc(MT[s.k]||"")+'</textarea>'
  +(s.s.length||s.k=="ref"&&ch.length?'<details class="mt-p"><summary>＋ Phrases à ajouter</summary>'+s.s.map(function(p,j){return'<button type="button" data-mp="'+s.k+'" data-mj="'+j+'">'+esc(p).replace(/\n/g,"<br>")+'</button>'}).join("")
  +(s.k=="ref"&&ch.length?'<p class="note">Vos chantiers dans Kazdom :</p>'+ch.map(function(c){return'<button type="button" data-mc="'+esc(c.id)+'">'+esc(c.nom)+(c.commune?" ("+esc(c.commune)+")":"")+'</button>'}).join(""):"")+'</details>':"")+'</section>'}).join("")
 +'<div class="mt-f"><p id="mt_r" role="alert"></p><button type="button" class="btn" data-mt="pdf">Créer le PDF et le joindre au dossier</button><button type="button" class="btn o sm" data-mt="dl">Télécharger seulement</button></div></div>';
 o.hidden=false;document.body.classList.add("mt-on");o.scrollTop=0;o.querySelector(".mt-b").scrollTop=0;o.querySelectorAll("textarea").forEach(mtHaut);mtEtat();o.querySelector(".mt-x").focus()}
async function fermerMemoire(){if(!MT)return true;if(mtT&&!await mtSauver()&&!confirm("Vos derniers textes ne sont pas enregistrés. Fermer quand même ?"))return false;
 var o=$("mt");if(o){o.hidden=true;o.innerHTML=""}MT=null;document.body.classList.remove("mt-on");if(DS&&location.hash=="#dossier")rendu();return true}
function mtSaisie(e){var k=e.target.dataset.mk;if(!k||!MT)return;MT[k]=e.target.value;mtHaut(e.target);mtEtat();mtMsg("…");clearTimeout(mtT);mtT=setTimeout(mtSauver,1000)}
function mtAjout(k,p){var t=$("mt_"+k),v=t.value.replace(/\s+$/,""),n=v+(v?"\n":"")+p;if(n.length>9000)return;t.value=n;t.dispatchEvent(new Event("input",{bubbles:true}));
 var i=t.value.indexOf("[…]",v.length);t.focus();if(i>-1)t.setSelectionRange(i,i+3)}
async function mtClic(e){var b=e.target.closest("button");if(!b||!MT)return;var d=b.dataset;
 if(d.mp)mtAjout(d.mp,MTS.filter(function(s){return s.k==d.mp})[0].s[+d.mj]);
 else if(d.mc){var c=OPS.ch.filter(function(x){return x.id==d.mc})[0];if(c)mtAjout("ref","- "+c.nom+(c.commune?" ("+c.commune+")":"")+", […] (année), […] € HT")}
 else if(d.mt=="x")fermerMemoire();
 else if(d.mt=="pdf"||d.mt=="dl")mtPdf(d.mt=="pdf",b)}
function mtHtml(){var m=DS.marches||{},n=0;
 return'<div class="pdf-s mt-pdf"><div class="mt-c">'+(typeof LOGO!="undefined"&&LOGO?'<img class="logo" src="'+esc(LOGO)+'" alt="">':"")+'<p class="mt-c1">Mémoire technique</p><p class="mt-c2">'+esc(m.titre||"")+'</p>'+(m.acheteur?'<p>Acheteur : '+esc(m.acheteur)+'</p>':"")+'<p>Présenté par <b>'+esc((E&&E.nom)||"")+'</b>, le '+new Date().toLocaleDateString("fr-FR")+'</p></div>'
 +MTS.map(function(s){var v=(MT[s.k]||"").trim();if(!v)return"";n++;
  var l=[].concat.apply([],v.split(/\n+/).map(mtCouper)).map(function(x){x=x.trim();return x?(/^[-•]\s*/.test(x)?'<p class="mt-li">• '+esc(x.replace(/^[-•]\s*/,""))+'</p>':'<p>'+esc(x)+'</p>'):""}).filter(Boolean);
  return'<div class="mt-k"><h3>'+n+". "+s.t+'</h3>'+l[0]+'</div>'+l.slice(1).join("")}).join("")+'</div>'}
// Une page A4 = un bloc dessiné séparément : aucune ligne coupée, et pas d'image géante (un iPhone refuse au-delà d'environ 16 millions de points).
function mtPages(w){var src=w.firstChild,H=980,P=[],pg=null,top=0;Array.from(src.children).map(function(x){var r=x.getBoundingClientRect();return{x:x,h:r.top,b:r.bottom}}).forEach(function(o){
  if(!pg||o.b-top>H&&pg.children.length){pg=document.createElement("div");pg.className="pdf-s mt-pdf";P.push(pg);top=o.h}pg.appendChild(o.x)});src.remove();P.forEach(function(g){w.appendChild(g)});return P}
async function mtFabriquer(){await chargerPdfLib();if(document.fonts&&document.fonts.ready)await document.fonts.ready;var w=document.createElement("div");w.style.cssText="position:fixed;left:0;top:0;z-index:-1000;width:672px;background:#fff;pointer-events:none";w.innerHTML=mtHtml();document.body.appendChild(w);
 try{await Promise.all(Array.from(w.querySelectorAll("img")).map(function(i){return i.decode?i.decode().catch(function(){}):0}));
  var P=mtPages(w),t=html2pdf().set({margin:[14,16,16,16],image:{type:"jpeg",quality:.92},html2canvas:{scale:2,backgroundColor:"#ffffff",scrollX:0,scrollY:0},jsPDF:{unit:"mm",format:"a4",orientation:"portrait"}}).from(P[0]).toPdf();
  P.slice(1).forEach(function(g){t=t.get("pdf").then(function(p){p.addPage()}).from(g).toContainer().toCanvas().toPdf()});
  return await t.get("pdf").then(function(p){var n=p.internal.getNumberOfPages();for(var i=1;i<=n;i++){p.setPage(i);p.setFontSize(9);p.setTextColor(110);p.text("Page "+i+" / "+n,194,288,{align:"right"})}}).outputPdf("blob")}
 finally{w.remove()}}
// Paragraphe très long : coupé à la fin d'une phrase pour tenir sur une page
function mtCouper(x){var R=[];while(x.length>1500){var i=Math.max(x.lastIndexOf(". ",1500)+1,0)||x.lastIndexOf(" ",1500);if(i<200)i=1500;R.push(x.slice(0,i));x=x.slice(i).trim()}R.push(x);return R}
async function mtPdf(joindre,b){var r=$("mt_r"),tr=mtTrous();r.textContent="";
 if(!MTS.some(function(s){return(MT[s.k]||"").trim()})){r.textContent="Votre mémoire est vide.";return}
 if(tr.length){r.textContent="Il reste des […] à compléter ou à effacer dans : "+tr.map(function(s){return s.t}).join(", ")+".";var t=$("mt_"+tr[0].k),i=t.value.indexOf("[…]");t.focus();t.setSelectionRange(i,i+3);t.closest(".mt-s").scrollIntoView({block:"start"});return}
 var p=PC.filter(function(x){return x.code=="memoire"})[0],ds=DS;
 if(joindre&&p&&p.fichier_path&&!confirm("Remplacer le fichier déjà joint « "+(p.fichier_nom||"mémoire")+" » ?"))return;
 var fin=attente(b,"Préparation du PDF…");
 try{if(!await mtSauver()){r.textContent="Vos textes n’ont pas pu être enregistrés. Vérifiez votre connexion et réessayez.";return}
  var blob=await mtFabriquer(),nom="Memoire-technique.pdf";
  if(!joindre||!p){var u=URL.createObjectURL(blob),a=document.createElement("a");a.href=u;a.download=nom;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u)},30000);r.textContent="PDF téléchargé ✓";return}
  if(blob.size>10485760){r.textContent="Le PDF est trop lourd (10 Mo maximum). Raccourcissez le mémoire.";return}
  var path=E.id+"/"+ds.id+"/memoire-"+Date.now()+"-"+nom,old=p.fichier_path,x=await SB.storage.from("dossiers").upload(path,blob,{contentType:"application/pdf"});if(x.error)throw x.error;
  x=await SB.from("dossier_pieces").update({fichier_path:path,fichier_nom:nom,fait:true}).eq("id",p.id);if(x.error){await SB.storage.from("dossiers").remove([path]);throw x.error}
  if(old)SB.storage.from("dossiers").remove([old]).then(function(){},function(){});
  p.fichier_path=path;p.fichier_nom=nom;p.fait=true;if(await fermerMemoire())dmsg("Mémoire technique joint au dossier ✓")}
 catch(e){r.textContent="Le PDF n’a pas pu être créé ou joint. Vérifiez votre connexion et réessayez."}finally{fin()}}
$("d_c").addEventListener("click",function(e){var b=e.target.closest("[data-mto]");if(!b)return;var fin=attente(b,"Ouverture…");ouvrirMemoire().finally(fin)});
// Retour du navigateur : on enregistre et on ferme
addEventListener("hashchange",function(){if(MT&&location.hash!="#dossier"){if(mtT)mtSauver();var o=$("mt");o.hidden=true;o.innerHTML="";MT=null;document.body.classList.remove("mt-on")}});
addEventListener("visibilitychange",function(){if(document.visibilityState=="hidden"&&MT&&mtT)mtSauver()});
addEventListener("keydown",function(e){if(e.key=="Escape"&&MT)fermerMemoire()});
