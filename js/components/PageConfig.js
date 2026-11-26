window.App=window.App||{};
(function(){
  var A=App,U=window.OrcUI;
  A.PageConfig=function PageConfig(props){
    var page=props.page,st=U.useState(false),open=st[0],setOpen=st[1],es=U.useState(''),error=es[0],setError=es[1];
    var button=U.useRef(null),panel=U.useRef(null),field=U.useRef(null),previous=U.useRef(null);
    var pos=U.useState({left:8,top:8}),position=pos[0],setPosition=pos[1];
    function close(restore){setOpen(false);setError('');if(restore){var target=previous.current||button.current;if(target&&target.isConnected)target.focus({preventScroll:true});}}
    function show(left,top){
      previous.current=document.activeElement;A.menu.close();setError('');
      setPosition({left:Math.max(8,Math.min(left,innerWidth-308)),top:Math.max(8,Math.min(top+6,innerHeight-210))});setOpen(true);
    }
    U.useEffect(function(){
      function request(event){var d=event.detail||{};if(d.pageId&&d.pageId!==page.id)return;var r=button.current&&button.current.getBoundingClientRect();show(d.left!=null?d.left:r?r.left:8,d.top!=null?d.top:r?r.bottom:8);}
      window.addEventListener('notes:page-config',request);return function(){window.removeEventListener('notes:page-config',request);};
    },[page.id]);
    U.useEffect(function(){
      if(!open)return;if(field.current)field.current.focus({preventScroll:true});
      function down(event){if(panel.current&&!panel.current.contains(event.target)&&!(button.current&&button.current.contains(event.target)))close(false);}
      function key(event){
        if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();close(true);return;}
        if(event.key!=='Tab'||!panel.current)return;
        var nodes=panel.current.querySelectorAll('button:not(:disabled),select'),first=nodes[0],last=nodes[nodes.length-1];
        if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
      }
      function resize(){close(false);}
      document.addEventListener('mousedown',down);document.addEventListener('keydown',key,true);window.addEventListener('resize',resize);
      return function(){document.removeEventListener('mousedown',down);document.removeEventListener('keydown',key,true);window.removeEventListener('resize',resize);};
    },[open]);
    return U.html`<${U.Fragment}><button ref=${button} type='button' class='btn icon page-config-button' aria-label='Page configuration' title='Page configuration' aria-haspopup='dialog' aria-expanded=${String(open)} onClick=${function(event){if(open){close(true);return;}var r=event.currentTarget.getBoundingClientRect();show(r.right-300,r.bottom);}}><svg viewBox='0 0 24 24' aria-hidden='true'><path d='M4 6h16M4 12h16M4 18h16'/><path d='M8 3v6M16 9v6M10 15v6'/></svg></button>${open?U.html`<section ref=${panel} class='timer-pop page-config-dialog' role='dialog' aria-modal='true' aria-label='Page configuration' style=${{left:position.left+'px',top:position.top+'px'}}><div class='timer-pop-head'><h2>Page configuration</h2><button type='button' class='timer-pop-close' aria-label='Close page configuration' onClick=${function(){close(true);}}>×</button></div><label>Default component<select ref=${field} aria-label='Default component' value=${A.pageDefaults.get(page)} onChange=${function(event){try{A.pageDefaults.set(page,event.target.value);setError('');}catch(err){event.target.value=A.pageDefaults.get(page);setError(err.message||String(err));}}}>${A.pageDefaults.choices().map(function(item){return U.html`<option key=${item.type} value=${item.type}>${item.label}</option>`;})}</select></label><p>Saved for this page. Enter creates this component. Code and multiline blocks keep their line breaks.</p>${error?U.html`<p class='config-error' role='alert'>${error}</p>`:null}</section>`:null}<//>`;
  };
})();