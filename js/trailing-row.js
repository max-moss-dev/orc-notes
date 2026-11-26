window.App=window.App||{};
(function(){
  var A=App,S=A.store;
  function trailing(page){return A.pageDefaults.blank(page,A.pageDefaults.get(page))?page.blocks[page.blocks.length-1]:null;}
  function ensure(page){if(trailing(page))return false;page.blocks.push(A.pageDefaults.create(page));return true;}
  A.trailingRow=trailing;
  var emit=A.emit;
  A.emit=function(){if(S.loaded){var changed=false;S.pages.forEach(function(page){if(ensure(page))changed=true;});if(changed)A.save();}return emit();};
  var touch=A.act.touch;
  A.act.touch=function(page){ensure(page);return touch(page);};
  var keyDown=A.keys.onKeyDown;
  A.keys.onKeyDown=function(event){
    if(event.target===event.currentTarget&&event.key==='Enter'&&!event.isComposing&&!event.shiftKey&&!event.altKey&&!event.metaKey&&!event.ctrlKey&&!S.menu){
      var page=A.act.active(),span=A.sel.span(),type=A.pageDefaults.get(page);
      var block=span&&page.blocks.find(function(item){return item.id===span.a.id;});
      if(type!=='p'&&block&&span.a.id===span.z.id&&!A.isObj(block.type)&&['code','quote','callout'].indexOf(block.type)===-1){
        event.preventDefault();A.pageDefaults.enter(page,block,span.a.off,span.z.off);return;
      }
      var tail=trailing(page),previous=tail&&page.blocks[page.blocks.length-2];
      if(span&&span.collapsed&&previous&&span.a.id===previous.id&&['p','h1','h2','h3'].indexOf(previous.type)!==-1&&!previous.parentId&&span.a.off===previous.text.length&&!A.tree.descendants(page,previous.id).length){event.preventDefault();A.act.focus(tail.id,'start');return;}
    }
    return keyDown(event);
  };
  document.addEventListener('mousedown',function(event){
    if(!S.loaded||event.button!==0||event.detail>1||event.shiftKey||event.altKey||event.metaKey||event.ctrlKey)return;
    var target=event.target;if(!target||!(target.id==='blocks'||target.classList&&target.classList.contains('page')))return;
    var tail=trailing(A.act.active()),row=tail&&A.dom.byId(tail.id);
    if(!row||event.clientY<row.getBoundingClientRect().top)return;
    event.preventDefault();A.dom.focus(row,'start');
  });
})();