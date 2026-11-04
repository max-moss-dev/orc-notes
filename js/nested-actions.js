window.App = window.App || {};
(function () {
  var A=App,U=window.OrcUI,OriginalMarks=A.Marks;
  A.insertNestedChoice=function(page,parent,inside){
    if(inside && !A.tree.canContain(parent))return;
    var b=A.blk('p','');
    if(inside){b.parentId=parent.id;parent.collapsed=false;}else if(parent.parentId)b.parentId=parent.parentId;
    page.blocks.splice(A.tree.end(page,parent.id),0,b);
    A.store.menu=null;A.store.menuOff=null;
    A.store.focus={id:b.id,pos:'start',then:function(){var row=A.dom.byId(b.id);if(row)A.menu.open(b.id,row,'',true);}};
    A.act.touch(page);
  };
  A.Marks=function MarksWithChildren(props){
    return U.html`<${U.Fragment}><${OriginalMarks} ...${props}/>${A.tree.visible(props.page).filter(function(b){return b.type!=='todo';}).map(function(b){return U.html`<${A.TodoChildren} key=${b.id} page=${props.page} b=${b}/>`;})}<//>`;
  };
  document.addEventListener('keydown',function(e){
    if(!A.store.loaded || e.isComposing || e.repeat || e.key!=='Enter' || !e.shiftKey || e.metaKey || e.ctrlKey || e.altKey)return;
    var host=document.getElementById('blocks'),target=e.target;if(!host || !target || !host.contains(target))return;
    if(target.closest && target.closest('input,textarea,select,button,a'))return;
    var span=A.sel.span();if(!span || !span.collapsed)return;
    var page=A.act.active(),b=page && page.blocks.find(function(x){return x.id===span.a.id;});
    if(!A.tree.canContain(b))return;
    e.preventDefault();e.stopImmediatePropagation();
    try{A.insertNestedChoice(page,b,true);}catch(error){A.setStatus('Could not add nested block: '+error.message,true);}
  },true);
  /* A divider needs its following editable row at the same nesting level. */
  var choose=A.menu.choose;
  A.menu.choose=function(type){
    var m=A.store.menu,page=A.act.active(),b=m && page && page.blocks.find(function(x){return x.id===m.id;});
    if(type!=='hr' || !b || m.ctx)return choose(type);
    A.store.menu=null;b.type='hr';b.text='';b.checked=false;b.rev++;
    var next=A.blk('p','');if(b.parentId)next.parentId=b.parentId;
    page.blocks.splice(A.tree.end(page,b.id),0,next);A.store.focus={id:next.id,pos:'start'};A.act.touch(page);
  };
})();