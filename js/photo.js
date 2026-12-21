// Kazdom — dépense depuis la photo d'une facture de fournisseur (dossier « Dépenses » de « Mes documents »).
// La photo est réduite dans le navigateur (JPEG, 1600 px au plus), lue SUR LE TÉLÉPHONE par tesseract.js 5.1.1 (jsDelivr,
// chargé au premier usage, langue française ; aucune image envoyée à un service de lecture), puis gardée dans le bucket privé
// `justificatifs` (chemin « entreprise/uuid.jpg », colonne `depenses.justificatif`). Les montants proposés sont à vérifier.
var TESS="https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js",PHOTO=null;
// Import d'une facture en PDF (21/12/2026) : la 1re page est dessinée en image dans le navigateur par pdf.js (jsDelivr, chargé au
// premier usage), puis traitée comme une photo (lecture sur l'appareil, image JPEG gardée avec la dépense).
var PDFJS="https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/";
function chargerPdfJs(){return new Promise(function(ok,ko){if(window.pdfjsLib)return ok();var s=document.createElement("script");s.src=PDFJS+"pdf.min.js";s.onload=function(){pdfjsLib.GlobalWorkerOptions.workerSrc=PDFJS+"pdf.worker.min.js";ok()};s.onerror=function(){ko(new Error("chargement"))};document.head.appendChild(s)})}
async function pdfEnImage(f){await chargerPdfJs();var doc=await pdfjsLib.getDocument({data:await f.arrayBuffer()}).promise,pg=await doc.getPage(1),v0=pg.getViewport({scale:1}),k=Math.min(3,1600/Math.max(v0.width,v0.height)),v=pg.getViewport({scale:k}),c=document.createElement("canvas");
 c.width=Math.round(v.width);c.height=Math.round(v.height);var x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);await pg.render({canvasContext:x,viewport:v}).promise;
 return await new Promise(function(ok,ko){c.toBlob(function(b){b?ok(b):ko(new Error("image"))},"image/jpeg",0.85)})}
function estPdf(f){return f&&(f.type=="application/pdf"||/\.pdf$/i.test(f.name||""))}
function chargerTesseract(){return new Promise(function(ok,ko){if(window.Tesseract)return ok();var s=document.createElement("script");s.src=TESS;s.onload=function(){ok()};s.onerror=function(){ko(new Error("chargement"))};document.head.appendChild(s)})}
function reduirePhoto(f,max){return new Promise(function(ok,ko){var u=URL.createObjectURL(f),im=new Image();im.onload=function(){var k=Math.min(1,(max||1600)/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);var x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);c.toBlob(function(b){b?ok(b):ko(new Error("image"))},"image/jpeg",0.75)};im.onerror=function(){URL.revokeObjectURL(u);ko(new Error("image"))};im.src=u})}
// « 1 234,56 », « 1.234,56 », « 1234.56 » → 1234.56
function nombreLu(t){t=String(t).replace(/[\s\u00a0\u202f']/g,"");var m=t.match(/^(.*)[.,](\d{2})$/);return m?+(m[1].replace(/[.,]/g,"")+"."+m[2]):+t.replace(/[.,]/g,"")}
function montantsLigne(l){var r=[],re=/(\d{1,3}(?:[ .\u00a0\u202f']\d{3})+[.,]\d{2}|\d+[.,]\d{2})(?!\d)(\s*%)?/g,m;while((m=re.exec(l))){if(!m[2])r.push(nombreLu(m[1]))}return r}
function lireFacture(txt){var ls=String(txt||"").split(/\r?\n/).map(function(l){return l.trim()}).filter(Boolean),o={ht:null,ttc:null,tva:null,date:null,numero:null,fournisseur:null,ttcSeul:false};
 ls.forEach(function(l){var b=l.toLowerCase(),ms=montantsLigne(l);if(!ms.length)return;var v=ms[ms.length-1];
  if(/total\s*h\.?\s*t|montant\s*h\.?\s*t|total\s*hors\s*tax|net\s*h\.?\s*t|base\s*h\.?\s*t|sous[\s-]*total\s*h/.test(b))o.ht=v;
  else if(/t\.?\s*t\.?\s*c|net\s*[àa]\s*payer|total\s*[àa]\s*payer|montant\s*d[ûu]|total\s*g[ée]n[ée]ral/.test(b))o.ttc=v;
  else if(/\bt\.?\s*v\.?\s*a\b/.test(b)&&!/intra|n°|fr\s?\d/.test(b))o.tva=v});
 if(o.ht==null&&o.ttc!=null&&o.tva!=null&&o.tva<o.ttc)o.ht=rd(o.ttc-o.tva);
 if(o.ht==null&&o.ttc!=null){o.ht=o.ttc;o.ttcSeul=true}
 var an=new Date().getFullYear(),re=/\b(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4}|\d{2})\b/g,m,t=ls.join("\n");
 while(!o.date&&(m=re.exec(t))){var j=+m[1],mo=+m[2],y=+m[3];if(y<100)y+=2000;if(j>=1&&j<=31&&mo>=1&&mo<=12&&y>=2000&&y<=an+1)o.date=y+"-"+("0"+mo).slice(-2)+"-"+("0"+j).slice(-2)}
 var n=t.match(/fact(?:ure|\.)?\s*(?:n\s*[°o]\.?|num[ée]ro|no\.?)?\s*[:#]?\s*([A-Z0-9][A-Z0-9\-\/]{2,})/i);if(n&&/\d/.test(n[1]))o.numero=n[1];
 for(var i=0;i<Math.min(6,ls.length);i++){var x=ls[i];if((x.match(/[a-zà-ÿ]/gi)||[]).length>=3&&x.length<=60&&!/facture|date|page|client|devis|tél|tel\b|@|www|siret/i.test(x)){o.fournisseur=x.replace(/[^\wÀ-ÿ&'’ .\-]/g,"").trim();break}}
 return o}
function photoMsg(t){var m=$("rt_phm");if(m)m.textContent=t}
function retirerPhoto(){if(PHOTO&&PHOTO.url)URL.revokeObjectURL(PHOTO.url);PHOTO=null;var v=$("rt_phv");if(v)v.hidden=true;["rt_ph","rt_phf"].forEach(function(i){var f=$(i);if(f)f.value=""})}
async function photoChoisie(f){if(!f)return;retirerPhoto();photoMsg(estPdf(f)?"Ouverture du PDF…":"Préparation de la photo…");
 if(estPdf(f)){try{f=await pdfEnImage(f)}catch(e){photoMsg("Ce PDF ne peut pas être ouvert. Faites plutôt une photo ou une capture d’écran de la facture.");return}}
 try{var b=await reduirePhoto(f,1600)}catch(e){photoMsg("Cette image ne peut pas être lue. Prenez une autre photo.");return}
 PHOTO={blob:b,url:URL.createObjectURL(b)};$("rt_phi").src=PHOTO.url;$("rt_phv").hidden=false;
 photoMsg("Lecture de la facture… (la première fois, cela peut prendre une minute)");
 var txt="";try{await chargerTesseract();var w=await Tesseract.createWorker("fra");var r=await w.recognize(b);txt=r.data.text||"";await w.terminate()}
 catch(e){photoMsg("Lecture automatique impossible : saisissez le montant. La photo sera gardée avec la dépense.");return}
 if(!PHOTO||PHOTO.blob!==b)return;remplirDepuisFacture(lireFacture(txt))}
function remplirDepuisFacture(o){var ok=[];
 if(o.ht!=null){$("rt_m").value=String(o.ht);ok.push("montant")}
 if(o.date&&o.date<=aujourdhui()){$("rt_date").value=o.date;ok.push("date")}
 var lib=[o.fournisseur,o.numero?"facture "+o.numero:""].filter(Boolean).join(" — ");if(lib&&!$("rt_lib").value.trim()){$("rt_lib").value=lib.slice(0,200);ok.push("fournisseur")}
 photoMsg(ok.length?"Lu sur la photo : "+ok.join(", ")+". Vérifiez avant d’ajouter"+(o.ttcSeul?" : seul le total TTC a été trouvé, indiquez le montant HT.":"."):"Montant non trouvé sur la photo : saisissez-le. La photo sera gardée avec la dépense.")}
document.addEventListener("change",function(e){if(e.target.id=="rt_ph"||e.target.id=="rt_phf")photoChoisie(e.target.files&&e.target.files[0])});
document.addEventListener("click",async function(e){var t=e.target.closest&&e.target.closest("button");if(!t||!t.closest("#rt,#dl"))return;var d=t.dataset;
 if(d.ph){$(d.ph=="f"?"rt_phf":"rt_ph").click();return}
 if(d.phX!=null){retirerPhoto();photoMsg("");return}
 if(d.phVoir){var r=await SB.storage.from("justificatifs").createSignedUrl(d.phVoir,300);if(r.data&&r.data.signedUrl)ouvrirLien(r.data.signedUrl,true);else alert("La photo n’a pas pu être ouverte.")}});
// Envoi de la photo avant l'ajout de la dépense : renvoie le chemin, ou null s'il n'y a pas de photo
async function envoyerPhoto(){if(!PHOTO)return null;var ch=E.id+"/"+crypto.randomUUID()+".jpg",r=await SB.storage.from("justificatifs").upload(ch,PHOTO.blob,{contentType:"image/jpeg",upsert:false});if(r.error)throw r.error;return ch}
