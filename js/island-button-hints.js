(function () {
  function followLabel(buttonId,labelId) {
    var button=document.getElementById(buttonId),label=document.getElementById(labelId);
    if(!button||!label)return;
    function update(){var title=label.textContent.trim();if(button.title!==title)button.title=title;}
    update();
    var observer=new MutationObserver(update);
    observer.observe(label,{childList:true,characterData:true,subtree:true});
    window.addEventListener('pagehide',function(){observer.disconnect();});
    window.addEventListener('pageshow',function(event){if(event.persisted){update();observer.observe(label,{childList:true,characterData:true,subtree:true});}});
  }
  followLabel('edit-limit','edit-limit-label');
  followLabel('pause-task','pause-task-label');
})();
