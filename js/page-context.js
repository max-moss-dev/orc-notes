window.App=window.App||{};
(function(){
  var A=App,U=window.OrcUI,root=document.createElement('div');root.className='page-context-root';document.body.appendChild(root);
  function MenuHost(){
    var state=U.useState(null),menu=state[0],setMenu=state[1],ref=U.useRef(null),saved=U.useRef(null);
    function close(restore){setMenu(null);if(restore&&saved.current&&saved.current.isConnected)saved.current.focus({preventScroll:true});}
    U.useEffect(function(){
      function context(event){
        event.preventDefault();if(!A.store.loaded)return;
        var target=event.target&&event.target.nodeType===3?event.target.parentElement:event.target;
        if(target&&target.closest&&target.closest('#blocks > .block')){setMenu(null);return;}
        event.stopImmediatePropagation();A.menu.close();saved.current=document.activeElement;
        setMenu({left:event.clientX,top:event.clientY});
      }
      function outside(event){if(ref.current&&!ref.current.contains(event.target))close(false);}
      document.addEventListener('contextmenu',context,true);document.addEventListener('mousedown',outside);
      return function(){document.removeEventListener('contextmenu',context,true);document.removeEventListener('mousedown',outside);};
    },[]);
    U.useLayoutEffect(function(){if(!menu||!ref.current)return;var el=ref.current;el.style.left=Math.max(8,Math.min(menu.left,innerWidth-el.offsetWidth-8))+'px';el.style.top=Math.max(8,Math.min(menu.top,innerHeight-el.offsetHeight-8))+'px';var first=el.querySelector('button');if(first)first.focus({preventScroll:true});},[menu]);
    U.useEffect(function(){if(!menu)return;
      function key(event){
        if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();close(true);return;}
        if(['ArrowDown','ArrowUp','Home','End','Tab'].indexOf(event.key)===-1||!ref.current)return;
        event.preventDefault();event.stopImmediatePropagation();var buttons=Array.prototype.slice.call(ref.current.querySelectorAll('button:not(:disabled)')),i=buttons.indexOf(document.activeElement);
        if(!buttons.length)return;var next=event.key==='Home'?0:event.key==='End'?buttons.length-1:(i+(event.key==='ArrowUp'||event.key==='Tab'&&event.shiftKey?-1:1)+buttons.length)%buttons.length;buttons[next].focus();
      }
      function dismiss(){close(false);}
      document.addEventListener('keydown',key,true);document.addEventListener('scroll',dismiss,true);window.addEventListener('resize',dismiss);
      return function(){document.removeEventListener('keydown',key,true);document.removeEventListener('scroll',dismiss,true);window.removeEventListener('resize',dismiss);};
    },[menu]);
    if(!menu)return null;
    var page=A.act.active(),notes=A.store.view==='notes';
    function run(fn){close(false);try{fn();}catch(error){A.setStatus(error.message||String(error),true);}}
    return U.html`<div ref=${ref} class='menu page-context-menu' role='menu' aria-label='Notes actions' style=${{left:menu.left+'px',top:menu.top+'px'}}>
      ${notes&&page?U.html`<button type='button' role='menuitem' onClick=${function(){run(function(){var tail=A.trailingRow(page);if(!tail){tail=A.pageDefaults.create(page);page.blocks.push(tail);A.act.touch(page);}A.act.focus(tail.id,'start');});}}>Add ${A.pageDefaults.label(page).toLowerCase()}</button><button type='button' role='menuitem' onClick=${function(){var position=menu;run(function(){window.dispatchEvent(new CustomEvent('notes:page-config',{detail:{pageId:page.id,left:position.left,top:position.top}}));});}}>Page configuration…</button>`:null}
      <button type='button' role='menuitem' onClick=${function(){run(function(){if(A.newPage)A.newPage();else A.act.newPage('',null);});}}>New page</button>
      <button type='button' role='menuitem' onClick=${function(){run(function(){A.act.showView(notes?'tasks':'notes');});}}>${notes?'Show tasks':'Show notes'}</button>
    </div>`;
  }
  U.render(U.html`<${MenuHost}/>`,root);
})();