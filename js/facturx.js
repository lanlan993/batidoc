// BatiDoc — facture électronique, format Factur-X (profil EN 16931).
// Le PDF d'une facture ou d'un avoir ÉMIS contient un fichier « factur-x.xml » (norme CII) que les logiciels
// comptables et les plateformes agréées lisent tout seuls. Le PDF devient un PDF/A-3 (archivage).
// Bibliothèque pdf-lib 1.17.1 (jsDelivr), chargée seulement au premier usage.
// Si une information obligatoire manque (SIRET, n° de TVA…), on garde un PDF simple et on dit quoi compléter.
var FXLIB="https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js";
// Profil de couleurs sRGB (obligatoire pour un PDF/A)
var FXICC="AAACTGxjbXMEQAAAbW50clJHQiBYWVogB+oADAATAAoAIgAnYWNzcEFQUEwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPbWAAEAAAAA0y1sY21zAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAALZGVzYwAAAQgAAAA2Y3BydAAAAUAAAABMd3RwdAAAAYwAAAAUY2hhZAAAAaAAAAAsclhZWgAAAcwAAAAUYlhZWgAAAeAAAAAUZ1hZWgAAAfQAAAAUclRSQwAAAggAAAAgZ1RSQwAAAggAAAAgYlRSQwAAAggAAAAgY2hybQAAAigAAAAkbWx1YwAAAAAAAAABAAAADGVuVVMAAAAaAAAAHABzAFIARwBCACAAYgB1AGkAbAB0AC0AaQBuAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAADAAAAAcAE4AbwAgAGMAbwBwAHkAcgBpAGcAaAB0ACwAIAB1AHMAZQAgAGYAcgBlAGUAbAB5WFlaIAAAAAAAAPbWAAEAAAAA0y1zZjMyAAAAAAABDEIAAAXe///zJQAAB5MAAP2Q///7of///aIAAAPcAADAblhZWiAAAAAAAABvoAAAOPUAAAOQWFlaIAAAAAAAACSfAAAPhAAAtsNYWVogAAAAAAAAYpcAALeHAAAY2XBhcmEAAAAAAAMAAAACZmYAAPKnAAANWQAAE9AAAApbY2hybQAAAAAAAwAAAACj1wAAVHsAAEzNAACZmgAAJmYAAA9c";
function fxEsc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[c]}).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,"")}
function fxN(x){return(Math.round(x*100)/100).toFixed(2)}
function fxP(x){return String(Math.round(x*10000)/10000)}
function fxD(d){return String(d||"").slice(0,10).replace(/-/g,"")}
function fxPlus(d,n){var x=new Date(String(d).slice(0,10)+"T12:00:00Z");x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)}
// Adresse « 12 rue X, 97200 Fort-de-France » -> rue, code postal, ville
function fxAdr(a){a=String(a||"").replace(/\s+/g," ").trim();var m=a.match(/^(.*?)[,\s]*\b(\d{5})\s+(.+)$/);
 var o=m?{l:m[1].trim(),cp:m[2],v:m[3].trim()}:{l:a,cp:"",v:""};
 return"<ram:PostalTradeAddress>"+(o.cp?"<ram:PostcodeCode>"+o.cp+"</ram:PostcodeCode>":"")+(o.l?"<ram:LineOne>"+fxEsc(o.l)+"</ram:LineOne>":"")+(o.v?"<ram:CityName>"+fxEsc(o.v)+"</ram:CityName>":"")+"<ram:CountryID>FR</ram:CountryID></ram:PostalTradeAddress>"}
// Unités BatiDoc -> codes UN/ECE (recommandation 20)
function fxUnite(u){u=String(u||"").toLowerCase().trim();return{"m²":"MTK","m2":"MTK","ml":"MTR","m":"MTR","m³":"MTQ","m3":"MTQ","h":"HUR","heure":"HUR","j":"DAY","jour":"DAY","t":"TNE","kg":"KGM","l":"LTR","forfait":"LS","ens":"LS"}[u]||"C62"}
// Vérifie qu'on peut faire un Factur-X valide et prépare le XML. Renvoie {xml} ou {manque:[…]}.
function fxDonnees(f){var e=E||{},c=f.clients||{},manque=[];
 var sir=String(e.siret||"").replace(/\D/g,"").slice(0,9),tvi=String(e.tva_intra||"").replace(/\s/g,"").toUpperCase(),csir=String(c.siren||"").replace(/\D/g,"");
 var terr=f.territoire,t=+f.taux_tva||0,al=!!f.autoliquidation,cat,raison="";
 if(al){cat="AE";raison="Autoliquidation"}
 else if(terr=="guyane"){cat="O";raison="TVA non applicable, article 294 du CGI"}
 else if(terr=="saint_martin"){cat="O";raison="TVA non applicable à Saint-Martin"}
 else if(t==0){cat="E";raison="TVA non applicable"}
 else cat="S";
 if(!e.nom)manque.push("nom de l’entreprise");if(sir.length!=9)manque.push("SIRET de l’entreprise");if(!e.adresse)manque.push("adresse de l’entreprise");
 if(cat!="O"&&!/^FR[0-9A-Z]{2}\d{9}$/.test(tvi))manque.push("n° de TVA intracommunautaire de l’entreprise (FR + 11 caractères)");
 if(!c.nom)manque.push("nom du client");if(cat=="AE"&&csir.length!=9)manque.push("SIREN du client (obligatoire en autoliquidation)");
 if(!f.date_emission||/^BR-/.test(f.numero||""))manque.push("émission de la facture");
 if(manque.length)return{manque:manque};
 var ls=(f.lignes_document||[]).slice().sort(function(a,b){return a.position-b.position}).map(function(l){var o={l:l.designation,u:l.unite,q:+l.quantite,p:+l.prix_unitaire};if(l.avancement!=null){o.a=+l.avancement;o.df=+l.deja_facture||0}return o});
 var tf=f.type=="facture"&&f.type_facture||"normale",sit=tf=="situation"||tf=="solde";
 var k=montants(ls,+f.remise_pct||0,t,f.type=="avoir"||tf!="normale"?0:+f.acompte_pct||0,sit?+f.acompte_deduit||0:0,sit?+f.retenue_pct||0:0),av=f.type=="avoir",tx=cat=="S"?t:0,dl=f.delai_paiement==null?0:+f.delai_paiement;
 var taxe=function(lig){return"<ram:"+(lig?"ApplicableTradeTax":"CategoryTradeTax")+"><ram:TypeCode>VAT</ram:TypeCode><ram:CategoryCode>"+cat+"</ram:CategoryCode>"+(cat=="O"?"":"<ram:RateApplicablePercent>"+fxN(tx)+"</ram:RateApplicablePercent>")+"</ram:"+(lig?"ApplicableTradeTax":"CategoryTradeTax")+">"};
 var notes=[];
 if(!av){notes.push(["AAB","Pas d’escompte pour paiement anticipé."]);
  notes.push(["PMD","En cas de retard de paiement, pénalités au taux de trois fois le taux d’intérêt légal (article L441-10 du Code de commerce)."]);
  notes.push(["PMT","Indemnité forfaitaire pour frais de recouvrement de 40 € due par les clients professionnels en cas de retard de paiement (article D441-5 du Code de commerce)."])}
 if(al)notes.push(["REG","Autoliquidation : TVA due par le preneur assujetti (article 283-2 nonies du Code général des impôts)."]);
 notes.push(["AAI","Nature de l’opération : "+({services:"prestation de services",biens:"livraison de biens",mixte:"livraison de biens et prestation de services"}[f.nature_operation]||"prestation de services")+"."]);
 if(f.devis&&f.devis.numero)notes.push(["AAI",({acompte:"Facture d’acompte",situation:"Situation de travaux n° "+(f.situation_numero||1),solde:"Facture de solde"}[tf]||"Facture")+" selon le devis n° "+f.devis.numero+"."]);
 if(k.rg)notes.push(["AAI","Retenue de garantie de "+k.rgp+" % du montant TTC (loi n° 71-584 du 16 juillet 1971) : "+fxN(k.rg)+" EUR, payable à l’expiration du délai d’un an à compter de la réception des travaux, sauf réserves. Montant à payer après retenue : "+fxN(k.net)+" EUR."]);
 if(f.periode_travaux)notes.push(["AAI","Date d’exécution des travaux : "+f.periode_travaux+"."]);
 if(f.notes)notes.push(["AAI",f.notes]);
 var x='<?xml version="1.0" encoding="UTF-8"?>\n<rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100" xmlns:qdt="urn:un:unece:uncefact:data:standard:QualifiedDataType:100" xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100" xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100">'
 +"<rsm:ExchangedDocumentContext><ram:GuidelineSpecifiedDocumentContextParameter><ram:ID>urn:cen.eu:en16931:2017</ram:ID></ram:GuidelineSpecifiedDocumentContextParameter></rsm:ExchangedDocumentContext>"
 +"<rsm:ExchangedDocument><ram:ID>"+fxEsc(f.numero)+"</ram:ID><ram:TypeCode>"+(av?"381":tf=="acompte"?"386":"380")+"</ram:TypeCode><ram:IssueDateTime><udt:DateTimeString format=\"102\">"+fxD(f.date_emission)+"</udt:DateTimeString></ram:IssueDateTime>"
 +notes.map(function(n){return"<ram:IncludedNote><ram:Content>"+fxEsc(n[1])+"</ram:Content><ram:SubjectCode>"+n[0]+"</ram:SubjectCode></ram:IncludedNote>"}).join("")+"</rsm:ExchangedDocument>"
 +"<rsm:SupplyChainTradeTransaction>"
 +ls.map(function(l,i){var m=mtl(l);if(l.a!=null)l={l:l.l+" (avancement cumulé "+l.a+" %)",u:"forfait",q:m<0?-1:1,p:Math.abs(m)};return"<ram:IncludedSupplyChainTradeLineItem><ram:AssociatedDocumentLineDocument><ram:LineID>"+(i+1)+"</ram:LineID></ram:AssociatedDocumentLineDocument><ram:SpecifiedTradeProduct><ram:Name>"+fxEsc(l.l||"Prestation")+"</ram:Name></ram:SpecifiedTradeProduct>"
  +"<ram:SpecifiedLineTradeAgreement><ram:NetPriceProductTradePrice><ram:ChargeAmount>"+fxP(l.p)+"</ram:ChargeAmount></ram:NetPriceProductTradePrice></ram:SpecifiedLineTradeAgreement>"
  +"<ram:SpecifiedLineTradeDelivery><ram:BilledQuantity unitCode=\""+fxUnite(l.u)+"\">"+fxP(l.q)+"</ram:BilledQuantity></ram:SpecifiedLineTradeDelivery>"
  +"<ram:SpecifiedLineTradeSettlement>"+taxe(true)+"<ram:SpecifiedTradeSettlementLineMonetarySummation><ram:LineTotalAmount>"+fxN(m)+"</ram:LineTotalAmount></ram:SpecifiedTradeSettlementLineMonetarySummation></ram:SpecifiedLineTradeSettlement></ram:IncludedSupplyChainTradeLineItem>"}).join("")
 +"<ram:ApplicableHeaderTradeAgreement>"
 +"<ram:SellerTradeParty><ram:Name>"+fxEsc(e.nom)+"</ram:Name><ram:SpecifiedLegalOrganization><ram:ID schemeID=\"0002\">"+sir+"</ram:ID></ram:SpecifiedLegalOrganization>"+fxAdr(e.adresse)
 +(e.email?"<ram:URIUniversalCommunication><ram:URIID schemeID=\"EM\">"+fxEsc(e.email)+"</ram:URIID></ram:URIUniversalCommunication>":"")
 +(cat=="O"?"":"<ram:SpecifiedTaxRegistration><ram:ID schemeID=\"VA\">"+tvi+"</ram:ID></ram:SpecifiedTaxRegistration>")+"</ram:SellerTradeParty>"
 +"<ram:BuyerTradeParty><ram:Name>"+fxEsc(c.nom)+"</ram:Name>"+(csir.length==9?"<ram:SpecifiedLegalOrganization><ram:ID schemeID=\"0002\">"+csir+"</ram:ID></ram:SpecifiedLegalOrganization>":"")+fxAdr(c.adresse)+"</ram:BuyerTradeParty>"
 +"</ram:ApplicableHeaderTradeAgreement>"
 // Lieu des travaux : le chantier, sinon le client
 +"<ram:ApplicableHeaderTradeDelivery><ram:ShipToTradeParty><ram:Name>"+fxEsc(f.chantiers&&f.chantiers.nom||c.nom)+"</ram:Name>"+(f.chantiers&&f.chantiers.nom?"<ram:PostalTradeAddress><ram:CountryID>FR</ram:CountryID></ram:PostalTradeAddress>":fxAdr(c.adresse))+"</ram:ShipToTradeParty></ram:ApplicableHeaderTradeDelivery>"
 +"<ram:ApplicableHeaderTradeSettlement><ram:InvoiceCurrencyCode>EUR</ram:InvoiceCurrencyCode>"
 +"<ram:ApplicableTradeTax><ram:CalculatedAmount>"+fxN(k.tv)+"</ram:CalculatedAmount><ram:TypeCode>VAT</ram:TypeCode>"+(raison?"<ram:ExemptionReason>"+fxEsc(raison)+"</ram:ExemptionReason>":"")+"<ram:BasisAmount>"+fxN(k.ht)+"</ram:BasisAmount><ram:CategoryCode>"+cat+"</ram:CategoryCode>"
  +(cat=="AE"?"<ram:ExemptionReasonCode>VATEX-EU-AE</ram:ExemptionReasonCode>":"")+(cat=="S"?"<ram:DueDateTypeCode>"+(e.tva_debits?"5":f.nature_operation=="biens"?"29":"72")+"</ram:DueDateTypeCode>":"")+(cat=="O"?"":"<ram:RateApplicablePercent>"+fxN(tx)+"</ram:RateApplicablePercent>")+"</ram:ApplicableTradeTax>"
 +(k.rem?"<ram:SpecifiedTradeAllowanceCharge><ram:ChargeIndicator><udt:Indicator>false</udt:Indicator></ram:ChargeIndicator><ram:CalculationPercent>"+fxP(k.r)+"</ram:CalculationPercent><ram:BasisAmount>"+fxN(k.s)+"</ram:BasisAmount><ram:ActualAmount>"+fxN(k.rem)+"</ram:ActualAmount><ram:Reason>Remise</ram:Reason>"+taxe(false)+"</ram:SpecifiedTradeAllowanceCharge>":"")
 +"<ram:SpecifiedTradePaymentTerms>"+(av?"<ram:Description>Montant à déduire de la facture "+fxEsc(f.origine&&f.origine.numero||"")+" ou à rembourser au client.</ram:Description>":"<ram:Description>"+(dl?"Paiement à "+dl+" jours":"Paiement à réception de la facture")+"</ram:Description><ram:DueDateDateTime><udt:DateTimeString format=\"102\">"+fxD(fxPlus(f.date_emission,dl))+"</udt:DateTimeString></ram:DueDateDateTime>")+"</ram:SpecifiedTradePaymentTerms>"
 +"<ram:SpecifiedTradeSettlementHeaderMonetarySummation><ram:LineTotalAmount>"+fxN(k.s)+"</ram:LineTotalAmount><ram:ChargeTotalAmount>0.00</ram:ChargeTotalAmount><ram:AllowanceTotalAmount>"+fxN(k.rem)+"</ram:AllowanceTotalAmount><ram:TaxBasisTotalAmount>"+fxN(k.ht)+"</ram:TaxBasisTotalAmount><ram:TaxTotalAmount currencyID=\"EUR\">"+fxN(k.tv)+"</ram:TaxTotalAmount><ram:GrandTotalAmount>"+fxN(k.ttc)+"</ram:GrandTotalAmount><ram:TotalPrepaidAmount>"+fxN(rd(k.a+k.ded))+"</ram:TotalPrepaidAmount><ram:DuePayableAmount>"+fxN(rd(k.ttc-k.a-k.ded))+"</ram:DuePayableAmount></ram:SpecifiedTradeSettlementHeaderMonetarySummation>"
 +(av&&f.origine&&f.origine.numero?"<ram:InvoiceReferencedDocument><ram:IssuerAssignedID>"+fxEsc(f.origine.numero)+"</ram:IssuerAssignedID>"+(f.origine.date_emission?"<ram:FormattedIssueDateTime><qdt:DateTimeString format=\"102\">"+fxD(f.origine.date_emission)+"</qdt:DateTimeString></ram:FormattedIssueDateTime>":"")+"</ram:InvoiceReferencedDocument>":"")
 +"</ram:ApplicableHeaderTradeSettlement></rsm:SupplyChainTradeTransaction></rsm:CrossIndustryInvoice>";
 return{xml:x}}
function chargerFxLib(){if(window.PDFLib)return Promise.resolve();return new Promise(function(ok,ko){var s=document.createElement("script");s.src=FXLIB;s.onload=ok;s.onerror=function(){ko(new Error("pdf-lib"))};document.head.appendChild(s)})}
function fxDateXmp(d){return d.toISOString().replace(/\.\d{3}Z$/,"Z")}
// Transforme le PDF fabriqué par html2pdf en PDF/A-3 avec le fichier factur-x.xml joint.
async function fxPdf(blob,xml,f){await chargerFxLib();var P=PDFLib,doc=await P.PDFDocument.load(await blob.arrayBuffer(),{updateMetadata:false}),ctx=doc.context;
 var now=new Date(),titre=(f.type=="avoir"?"Avoir ":"Facture ")+f.numero,auteur=(E&&E.nom)||"BatiDoc";now.setMilliseconds(0);
 // Polices déclarées mais jamais utilisées (les pages sont des images) : retirées, sinon le PDF/A est refusé
 doc.getPages().forEach(function(p){var r=p.node.Resources();if(r)r.delete(P.PDFName.of("Font"))});
 await doc.attach(new TextEncoder().encode(xml),"factur-x.xml",{mimeType:"text/xml",description:"Factur-X",creationDate:now,modificationDate:now,afRelationship:P.AFRelationship.Alternative});
 doc.setTitle(titre);doc.setAuthor(auteur);doc.setCreator("BatiDoc");doc.setProducer("BatiDoc");doc.setCreationDate(now);doc.setModificationDate(now);
 ["Subject","Keywords"].forEach(function(k){doc.getInfoDict().delete(P.PDFName.of(k))});
 var xe=function(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")},dx=fxDateXmp(now);
 var xmp='<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>\n<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">'
  +'<rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/"><pdfaid:part>3</pdfaid:part><pdfaid:conformance>B</pdfaid:conformance></rdf:Description>'
  +'<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:format>application/pdf</dc:format><dc:title><rdf:Alt><rdf:li xml:lang="x-default">'+xe(titre)+'</rdf:li></rdf:Alt></dc:title><dc:creator><rdf:Seq><rdf:li>'+xe(auteur)+'</rdf:li></rdf:Seq></dc:creator></rdf:Description>'
  +'<rdf:Description rdf:about="" xmlns:pdf="http://ns.adobe.com/pdf/1.3/"><pdf:Producer>BatiDoc</pdf:Producer></rdf:Description>'
  +'<rdf:Description rdf:about="" xmlns:xmp="http://ns.adobe.com/xap/1.0/"><xmp:CreatorTool>BatiDoc</xmp:CreatorTool><xmp:CreateDate>'+dx+'</xmp:CreateDate><xmp:ModifyDate>'+dx+'</xmp:ModifyDate><xmp:MetadataDate>'+dx+'</xmp:MetadataDate></rdf:Description>'
  +'<rdf:Description rdf:about="" xmlns:fx="urn:factur-x:pdfa:CrossIndustryDocument:invoice:1p0#"><fx:DocumentType>INVOICE</fx:DocumentType><fx:DocumentFileName>factur-x.xml</fx:DocumentFileName><fx:Version>1.0</fx:Version><fx:ConformanceLevel>EN 16931</fx:ConformanceLevel></rdf:Description>'
  +'<rdf:Description rdf:about="" xmlns:pdfaExtension="http://www.aiim.org/pdfa/ns/extension/" xmlns:pdfaSchema="http://www.aiim.org/pdfa/ns/schema#" xmlns:pdfaProperty="http://www.aiim.org/pdfa/ns/property#"><pdfaExtension:schemas><rdf:Bag><rdf:li rdf:parseType="Resource">'
  +'<pdfaSchema:schema>Factur-X PDFA Extension Schema</pdfaSchema:schema><pdfaSchema:namespaceURI>urn:factur-x:pdfa:CrossIndustryDocument:invoice:1p0#</pdfaSchema:namespaceURI><pdfaSchema:prefix>fx</pdfaSchema:prefix><pdfaSchema:property><rdf:Seq>'
  +["DocumentFileName:name of the embedded XML invoice file","DocumentType:INVOICE","Version:The actual version of the Factur-X XML schema","ConformanceLevel:The conformance level of the embedded Factur-X data"].map(function(p){var a=p.split(":");return'<rdf:li rdf:parseType="Resource"><pdfaProperty:name>'+a[0]+'</pdfaProperty:name><pdfaProperty:valueType>Text</pdfaProperty:valueType><pdfaProperty:category>external</pdfaProperty:category><pdfaProperty:description>'+a[1]+'</pdfaProperty:description></rdf:li>'}).join("")
  +'</rdf:Seq></pdfaSchema:property></rdf:li></rdf:Bag></pdfaExtension:schemas></rdf:Description>'
  +'</rdf:RDF></x:xmpmeta>\n<?xpacket end="w"?>';
 var meta=ctx.stream(new TextEncoder().encode(xmp),{Type:"Metadata",Subtype:"XML"});doc.catalog.set(P.PDFName.of("Metadata"),ctx.register(meta));
 var icc=Uint8Array.from(atob(FXICC),function(c){return c.charCodeAt(0)}),iccRef=ctx.register(ctx.stream(icc,{N:3}));
 doc.catalog.set(P.PDFName.of("OutputIntents"),ctx.obj([ctx.obj({Type:"OutputIntent",S:"GTS_PDFA1",OutputConditionIdentifier:P.PDFString.of("sRGB"),Info:P.PDFString.of("sRGB IEC61966-2.1"),DestOutputProfile:iccRef})]));
 var id=Array.from(crypto.getRandomValues(new Uint8Array(16))).map(function(b){return("0"+b.toString(16)).slice(-2)}).join("");
 ctx.trailerInfo.ID=ctx.obj([P.PDFHexString.of(id),P.PDFHexString.of(id)]);
 return new Blob([await doc.save({useObjectStreams:false})],{type:"application/pdf"})}
