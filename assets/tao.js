(function(){
  var root=document.querySelector('[data-tao]');if(!root)return;
  var tabs=[].slice.call(root.querySelectorAll('[data-tao-tab]'));
  var panels=[].slice.call(root.querySelectorAll('[data-tao-panel]'));
  var menu=root.querySelector('.tao-menu');
  menu.setAttribute('role','tablist');
  tabs.forEach(function(t,i){t.setAttribute('role','tab');t.id='tao-tab-'+i;t.setAttribute('aria-controls','tao-'+i);});
  panels.forEach(function(p,i){p.setAttribute('role','tabpanel');p.setAttribute('aria-labelledby','tao-tab-'+i);});
  function show(i,focus){
    tabs.forEach(function(t,j){var on=j===i;t.setAttribute('aria-selected',on);t.tabIndex=on?0:-1;});
    panels.forEach(function(p,j){p.hidden=j!==i;});
    if(focus){tabs[i].focus();}
    tabs[i].scrollIntoView&&menu.scrollWidth>menu.clientWidth&&menu.scrollTo({left:tabs[i].offsetLeft-12,behavior:'smooth'});
  }
  tabs.forEach(function(t,i){
    t.addEventListener('click',function(e){e.preventDefault();show(i);});
    t.addEventListener('keydown',function(e){
      var k=e.key,n=null;
      if(k==='ArrowDown'||k==='ArrowRight')n=(i+1)%tabs.length;
      else if(k==='ArrowUp'||k==='ArrowLeft')n=(i-1+tabs.length)%tabs.length;
      else if(k==='Home')n=0;else if(k==='End')n=tabs.length-1;
      if(n!==null){e.preventDefault();show(n,true);}
    });
  });
  show(0);
})();
