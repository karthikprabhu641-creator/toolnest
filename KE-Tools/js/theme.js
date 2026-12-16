/* ============================================
   KE Tools — Light-only theme handling
   ============================================ */
window.KE = window.KE || {};

KE.Theme = (function(){
  function apply(){ document.documentElement.setAttribute("data-theme", "light"); }
  function get(){ return "light"; }
  function set(){ apply(); return "light"; }
  function init(){ apply(); KE.Storage.set("theme", "light"); }

  return { init, get, set, apply };
})();
