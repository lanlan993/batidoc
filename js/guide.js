// Kazdom — guide « Bien démarrer » : les images apparaissent en douceur au fil du défilement (demande de l'utilisateur, 28/12/2026), comme sur l'accueil (js/apparition.js, mêmes classes).
// Sans JavaScript, sans IntersectionObserver ou avec « Réduire les animations » : tout est affiché tout de suite.
(function(){
 if(!("IntersectionObserver" in window)||(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches))return;
 function montrer(el){el.classList.add("vu");setTimeout(function(){el.classList.remove("ap","vu")},1100)}
 var o=new IntersectionObserver(function(l){
  var v=l.filter(function(e){return e.isIntersecting});if(!v.length)return;
  v.forEach(function(e){o.unobserve(e.target);montrer(e.target)});
  // Images sautées au-dessus (case du sommaire) : affichées sans attendre
  document.querySelectorAll(".ap:not(.vu)").forEach(function(el){if(el.getBoundingClientRect().bottom<0){o.unobserve(el);el.classList.remove("ap")}})
 },{rootMargin:"0px 0px -60px 0px"});
 document.querySelectorAll(".gd-i img").forEach(function(el){
  if(el.getBoundingClientRect().top<innerHeight)return; // déjà à l'écran à l'ouverture
  el.classList.add("ap");o.observe(el)})
})();
