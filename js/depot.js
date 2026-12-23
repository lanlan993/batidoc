// Kazdom — étape « Dépôt » d'un dossier de réponse (demande de l'utilisateur, 23/12/2026) : contrôle avant envoi, dossier complet en ZIP,
// guide du dépôt sur le site de l'acheteur, accusé de réception (fichier de la pièce « depot » : le dossier passe à « Déposé », voir dossiers.js).
var DPN={dc1:"DC1",dc2:"DC2",honneur:"Declaration-honneur",kbis:"Kbis",assur:"Assurances",ca:"Chiffre-affaires",refs:"References",qualif:"Qualifications",ae:"Acte-engagement",memoire:"Memoire-technique",prix:"Prix",planning:"Planning"},
DPZ={martinique:["America/Martinique","en Martinique"],guadeloupe:["America/Guadeloupe","en Guadeloupe"],guyane:["America/Cayenne","en Guyane"],saint_martin:["America/Marigot","à Saint-Martin"]};
function hLim(d,z){return d.toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit",timeZone:z}).replace(":"," h ")}
// Heure limite : limite_avis = heure écrite dans l'avis ; sans fuseau, on ne sait pas si c'est Paris ou l'heure locale
function limiteDepot(m,now){if(!m.date_limite)return{t:"Date limite : voir l’avis officiel.",n:"",u:1};
 var d=new Date(m.date_limite),ms=d-(now||Date.now()),z=DPZ[m.territoire],a=/^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)[\d:.]*(Z|[+-]\d\d:?\d\d)?$/.exec(m.limite_avis||""),h=Math.floor(ms/36e5),j=Math.floor(h/24),
 r=ms<=0?"Délai dépassé":j>=2?"Il reste "+j+" jours":h>=1?"Il reste "+h+" heure"+(h>1?"s":""):"Il reste moins d’une heure",t,n="";
 if(a&&!a[6]){t=a[3]+"/"+a[2]+"/"+a[1]+" à "+a[4]+" h "+a[5];n="L’avis ne dit pas si c’est l’heure de Paris ou l’heure locale. Kazdom compte avec celle de Paris, la plus tôt. Vérifiez dans le règlement (RC)."}
 else if(a&&z){t=d.toLocaleDateString("fr-FR",{timeZone:z[0]})+" à "+hLim(d,z[0])+" "+z[1]+", "+hLim(d,"Europe/Paris")+" à Paris";n="Vérifiez l’heure dans le règlement (RC)."}
 else{t=d.toLocaleDateString("fr-FR",{timeZone:"Europe/Paris"});n="Vérifiez l’heure dans le règlement (RC)."}
 return{t:"Avant le "+t+".",r:r,n:n,u:ms<1728e5}}
function piecesDepot(){return PC.filter(function(p){var n=nomEt(p.categorie);return n=="Candidature"||n=="Offre"})}
function blocDepot(m){var P=piecesDepot(),M=P.filter(function(p){return p.obligatoire&&!p.fichier_path}),l=limiteDepot(m),en=DS.statut=="en_cours",s=okurl(m.url_depot)?m.url_depot:okurl(m.url_dce)?m.url_dce:"",
 h='<div class="dp-b">';
 if(en)h+='<div class="dp-c'+(l.u?" al":"")+'"><b>'+(l.r||"Date limite")+'</b><p>'+l.t+'</p>'+(l.n?'<p class="note">'+l.n+'</p>':"")+'</div>'
  +(M.length?'<div class="dp-m"><b>⚠️ '+M.length+' pièce'+(M.length>1?"s":"")+' sans fichier joint</b><ul>'+M.map(function(p){return'<li>'+esc(p.libelle)+(p.fait?' <small>(cochée)</small>':"")+'</li>'}).join("")+'</ul><p class="note">Toutes ne sont pas forcément demandées : comparez avec le règlement.</p></div>':'<div class="dp-m ok"><b>✅ Toutes les pièces principales sont jointes</b></div>');
 else h+='<div class="dp-m ok"><b>✅ Offre déposée</b></div>';
 if(en)h+='<details class="ds-lx dp-g"><summary>Comment déposer mon offre ?</summary><ol>'
  +'<li><b>Prenez un ordinateur, la veille au plus tard.</b> Une offre en retard est refusée, même d’une minute.</li>'
  +'<li><b>Téléchargez votre dossier</b> avec « Télécharger tout mon dossier », sous les 4 étapes, puis ouvrez le ZIP pour en sortir les fichiers.</li>'
  +'<li><b>Allez sur le site de l’acheteur</b>'+(s?' ('+esc(s.replace(/^https?:\/\/(www\.)?/,"").split(/[\/?#]/)[0])+')':"")+', connectez-vous et retrouvez le marché.</li>'
  +'<li><b>Choisissez « Déposer un pli » ou « Répondre »</b>, puis ajoutez les fichiers de la candidature et ceux de l’offre.</li>'
  +'<li><b>Validez et gardez l’accusé de réception.</b> Joignez-le ci-dessous avec 📎 : c’est votre preuve de dépôt.</li></ol>'
  +'<p class="note"><b>Signature :</b> souvent, on ne signe qu’une fois le marché gagné. Si le règlement demande une signature électronique dès le dépôt, prévoyez plusieurs jours pour l’obtenir. <b>Papier :</b> n’imprimez rien, sauf si le règlement le demande.</p></details>';
 return h+'</div>'}
// Cadre toujours visible sous les 4 étapes (23/12/2026 : l'utilisateur ne trouvait pas le bouton, caché dans l'étape Dépôt)
// Après le téléchargement (dossiers.zip_le) : « Et maintenant ? », 3 actions (demande de l'utilisateur, 23/12/2026), jusqu'à l'accusé de réception
function zipPerime(){var z=DS.zip_le?+new Date(DS.zip_le):0;return z&&piecesDepot().some(function(p){var a=/-(\d{13})-/.exec((p.fichier_path||"").split("/").pop());return a&&+a[1]>z})}
function carteZip(){var P=piecesDepot(),n=P.filter(function(p){return p.fichier_path}).length,s=n>1?"s":"",m=DS.marches||{},en=DS.statut=="en_cours",i=PC.map(function(p){return p.code}).indexOf("depot"),ac=i>-1&&PC[i].fichier_path,
 suite=en&&n&&DS.zip_le,per=suite&&zipPerime(),fini=!en&&DS.statut=="depose",
 joindre=i>-1&&!ac?'<label class="btn'+(en?"":" o")+' sm dp-j">📎 Joindre l’accusé<input type="file" class="vh" data-u="'+i+'" aria-label="Joindre l’accusé de réception"></label>':"",
 h='<div class="card dp-z"><h2>'+(fini?"✅ Offre déposée":"📦 Mon dossier complet")+'</h2>';
 if(fini)h+=ac?'<p>L’accusé de réception est gardé ici : c’est votre preuve de dépôt. Il reste à attendre la réponse de l’acheteur.</p><button type="button" class="ds-l" data-o="'+i+'">📎 '+esc(PC[i].fichier_nom||"Accusé de réception")+'</button>':'<p>Joignez l’accusé de réception donné par le site de l’acheteur : c’est votre preuve de dépôt.</p>'+joindre;
 else h+='<p><b>'+(n?n+" fichier"+s+" joint"+s:"Aucun fichier joint pour l’instant")+'</b></p>';
 h+='<div class="dp-zb"><button type="button" class="btn'+(suite&&!per||!en?" o sm":"")+'" data-dpz="1"'+(n?"":" disabled")+'>'+(suite?"Télécharger à nouveau":"Télécharger tout mon dossier")+'</button>'
 +'<p class="note" id="dp_n" role="status">'+(per?"⚠️ Vous avez joint des fichiers depuis le dernier téléchargement : téléchargez à nouveau avant de déposer.":n?"Un seul fichier ZIP, rangé en « Candidature » et « Offre ».":"Ouvrez les étapes 1 et 2, puis touchez 📎 pour joindre vos fichiers. Le bouton s’activera.")+'</p></div>';
 if(suite){var l=limiteDepot(m),lk=lienDce({url_dce:m.url_depot||m.url_dce,url_depot:m.url_dce}),av=okurl(m.url)?m.url:"";
  h+='<div class="dp-et"><h3>Et maintenant ?</h3><ol>'
  +'<li><b>Ouvrez le ZIP</b><p>Sur ordinateur : dossier Téléchargements, puis double-cliquez dessus. Sur téléphone : application Fichiers, puis Téléchargements.</p></li>'
  +'<li><b>Déposez votre offre</b><p class="dp-l'+(l.u?" al":"")+'">'+(l.r?"<strong>"+l.r+".</strong> ":"")+l.t+'</p>'+(l.n?'<p>'+l.n+'</p>':"")
  +(lk.u||av?'<a class="btn sm" href="'+esc(lk.u||av)+'" target="_blank" rel="noopener">'+(lk.u?"Ouvrir le site de l’acheteur":"Chercher le site dans l’avis officiel")+'</a>':"")
  +'<p>'+(lk.u?"Sur "+esc(lk.hote)+". ":"")+'Retrouvez le marché, touchez « Déposer un pli » ou « Répondre », puis ajoutez les fichiers du ZIP.</p></li>'
  +'<li><b>Joignez l’accusé de réception</b><p>Le site vous le donne après le dépôt. C’est votre preuve : le dossier passera à « Déposé ».</p>'+(ac?'<p>📎 '+esc(PC[i].fichier_nom||"Accusé joint")+'</p>':joindre)+'</li></ol></div>'}
 if(n&&en)h+='<button type="button" class="ds-l" data-dpo="1">'+(suite?"Voir le guide complet du dépôt":"Et après ? Comment déposer mon offre")+'</button>';
 return h+'</div>'}
// ZIP sans compression (les PDF et photos sont déjà compressés), noms en UTF-8
var CRCT;function crc32(b){if(!CRCT){CRCT=new Uint32Array(256);for(var n=0;n<256;n++){var c=n;for(var k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;CRCT[n]=c>>>0}}var r=0xFFFFFFFF;for(var i=0;i<b.length;i++)r=CRCT[(r^b[i])&255]^(r>>>8);return(r^0xFFFFFFFF)>>>0}
function faireZip(fs){var P=[],C=[],off=0,cl=0,d=new Date(),dt=(d.getFullYear()-1980<<9|d.getMonth()+1<<5|d.getDate())&65535,tm=d.getHours()<<11|d.getMinutes()<<5|d.getSeconds()>>1;
 fs.forEach(function(f){var n=new TextEncoder().encode(f.nom),c=crc32(f.data),s=f.data.length;
  function tete(central){var v=new DataView(new ArrayBuffer(central?46:30)),o=0,u2=function(x){v.setUint16(o,x,true);o+=2},u4=function(x){v.setUint32(o,x,true);o+=4};
   u4(central?0x02014b50:0x04034b50);if(central)u2(20);u2(20);u2(0x0800);u2(0);u2(tm);u2(dt);u4(c);u4(s);u4(s);u2(n.length);u2(0);if(central){u2(0);u2(0);u2(0);u4(0);u4(off)}return v.buffer}
  C.push(tete(true),n);cl+=46+n.length;P.push(tete(false),n,f.data);off+=30+n.length+s});
 var e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,fs.length,true);e.setUint16(10,fs.length,true);e.setUint32(12,cl,true);e.setUint32(16,off,true);
 return new Blob(P.concat(C,[e.buffer]),{type:"application/zip"})}
function nomsZip(){var n={Candidature:0,Offre:0};return piecesDepot().filter(function(p){return p.fichier_path}).map(function(p){var c=nomEt(p.categorie),i=++n[c],x=/\.([A-Za-z0-9]{1,8})$/.exec(p.fichier_nom||p.fichier_path);
  return{path:p.fichier_path,nom:(c=="Offre"?"2-Offre/":"1-Candidature/")+(i<10?"0":"")+i+"-"+(DPN[p.code]||"Piece")+(x?"."+x[1].toLowerCase():"")}})}
async function zipDossier(b){var F=nomsZip(),t=((DS.marches||{}).titre||"marche").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^A-Za-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,50),fin=attente(b,"Préparation du dossier…"),n=$("dp_n"),fait=0,deb=Date.now();if(!F.length){fin();return}
 try{var i=0,suite=async function(){while(i<F.length){var f=F[i++],r=await SB.storage.from("dossiers").download(f.path);if(r.error||!r.data)throw new Error(f.nom);f.data=new Uint8Array(await r.data.arrayBuffer());n.textContent=++fait+" fichier"+(fait>1?"s":"")+" sur "+F.length+"…"}};
  await Promise.all([suite(),suite(),suite()]);
  var u=URL.createObjectURL(faireZip(F)),a=document.createElement("a");a.href=u;a.download="Dossier-"+t+".zip";document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u)},60000);
  // Retenu en base pour revoir « Et maintenant ? » plus tard ou sur un autre appareil ; un échec ici ne gêne pas le téléchargement
  var ds=DS,q=new Date(deb).toISOString();try{await SB.from("dossiers").update({zip_le:q}).eq("id",ds.id)}catch(x){}
  ds.zip_le=q;if(DS===ds){rendu();$("dp_n").textContent="Dossier téléchargé ✓ ("+F.length+" fichier"+(F.length>1?"s":"")+")";var et=document.querySelector("#d_c .dp-et");if(et)et.scrollIntoView({block:"nearest",behavior:"smooth"})}}
 catch(e){n.textContent="Le dossier n’a pas pu être préparé. Vérifiez votre connexion et réessayez."}finally{fin()}}
$("d_c").addEventListener("click",function(e){var b=e.target.closest("[data-dpz]");if(b&&!b.disabled)zipDossier(b);
 if(e.target.closest("[data-dpo]")){var d=document.querySelector('#d_c [data-et="Dépôt"]');if(d){d.open=true;var g=d.querySelector(".dp-g");if(g)g.open=true;(g||d).scrollIntoView({block:"center",behavior:"smooth"})}}});
