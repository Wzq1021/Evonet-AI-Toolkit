<script>
(function(){
"use strict";
var $=function(s){return document.querySelector(s)};
var tt;function toast(m){var t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(function(){t.classList.remove('on')},1500)}
function copy(text){
  function fb(){var a=document.createElement('textarea');a.value=text;a.style.position='fixed';a.style.opacity='0';document.body.appendChild(a);a.select();try{document.execCommand('copy');toast('已复制')}catch(e){toast('复制失败，请手动选择')}document.body.removeChild(a)}
  if(navigator.clipboard&&window.isSecureContext){navigator.clipboard.writeText(text).then(function(){toast('已复制')},fb)}else fb()
}
document.addEventListener('click',function(e){var b=e.target.closest('.cb');if(b){copy(document.getElementById(b.dataset.copy).textContent)}});
/* 滚动渐显：落地页用 .rv 显式标注；文档页自动给正文块加上 */
if(!document.body.classList.contains('landing')){
  [].forEach.call(document.querySelectorAll('main > h2, main > .tw, main > .note, main > .cards, main > .code, main > .steps, main > details, main > .flow'),function(el){el.classList.add('rv')});
}
var rvs=[].slice.call(document.querySelectorAll('.rv'));
if('IntersectionObserver' in window&&!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)){
  var ro=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');ro.unobserve(e.target)}})},{rootMargin:'0px 0px -8% 0px'});
  rvs.forEach(function(el){ro.observe(el)});
}else rvs.forEach(function(el){el.classList.add('in')});
if('IntersectionObserver' in window){
  var links=[].slice.call(document.querySelectorAll('#tocl a'));
  var map={};links.forEach(function(a){map[a.getAttribute('href').slice(1)]=a});
  var so=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting&&map[e.target.id]){links.forEach(function(l){l.classList.remove('on')});map[e.target.id].classList.add('on')}})},{rootMargin:'-20% 0px -70% 0px'});
  Object.keys(map).forEach(function(id){var el=document.getElementById(id);if(el)so.observe(el)});
}
})();
</script>
