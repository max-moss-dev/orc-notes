window.App = window.App || {};
(function () {
  var A=App,U=window.OrcUI,h=U.html,Original=A.Block;
  A.TYPES.push({type:'link',label:'Link'});A.OBJ_TYPES.push('link');
  function parse(text){var lines=String(text||'').split('\n');return{url:lines.shift()||'',label:lines.join('\n')};}
  function valid(value){var url=new URL(value);if(['https:','http:','mailto:','tel:'].indexOf(url.protocol)===-1)throw new Error('Use an https, http, mailto or tel link.');return url.href;}
  A.LinkBlock=function LinkBlock(props){
    var b=props.b,page=props.page,data=parse(b.text),ref=U.useRef(null),input=U.useRef(null),editButton=U.useRef(null);
    var os=U.useState(!data.url),open=os[0],setOpen=os[1],us=U.useState(data.url),url=us[0],setUrl=us[1],ls=U.useState(data.label),label=ls[0],setLabel=ls[1],es=U.useState(''),error=es[0],setError=es[1];
    U.useLayoutEffect(function(){var row=ref.current;if(!row)return;var depth=A.tree.ancestors(b,A.tree.index(page)).length;row.setAttribute('data-depth',String(depth));row.style.setProperty('--nest-depth',String(depth));});
    U.useEffect(function(){if(open && input.current)input.current.focus();},[open]);
    U.useEffect(function(){var d=parse(b.text);setUrl(d.url);setLabel(d.label);},[b.rev]);
    function edit(){var d=parse(b.text);setUrl(d.url);setLabel(d.label);setError('');setOpen(true);}
    function close(){setOpen(false);setError('');requestAnimationFrame(function(){if(editButton.current)editButton.current.focus();});}
    function save(e){e.preventDefault();try{var value=valid(url.trim());b.text=value+'\n'+label.trim();b.rev=(b.rev||0)+1;A.act.touch(page);close();}catch(err){setError(err.message==='Invalid URL'?'Enter a complete URL, such as https://example.com.':err.message);}}
    function down(e){if(e.button!==0)return;var target=e.target;if(target && target.closest && target.closest('button,input,textarea,select,form'))return;e.preventDefault();}
    var href='';try{href=data.url?valid(data.url):'';}catch(err){href='';}
    return h`<div ref=${ref} class='obj link-block' contenteditable='false' data-id=${b.id} tabindex='-1' role='group' aria-label='Link block' onMouseDown=${down} onKeyDown=${function(e){if(e.target===e.currentTarget)A.objKey(e,page,b,edit);}}>
      <div class='link-block-row'><svg viewBox='0 0 24 24' aria-hidden='true'><path d='m10 13 4-4M8 15l-2 2a4 4 0 0 1-6-6l5-5a4 4 0 0 1 6 0M16 9l2-2a4 4 0 0 1 6 6l-5 5a4 4 0 0 1-6 0' transform='translate(2 0) scale(.85)'/></svg>
      ${href?h`<a href=${href} target='_blank' rel='noopener noreferrer'>${data.label || data.url}</a>`:h`<span class='link-empty'>${data.url?'Invalid link. Edit to fix it.':'Add a link'}</span>`}
      <button ref=${editButton} type='button' class='btn link-edit-button' aria-label='Edit link' aria-expanded=${open?'true':'false'} onClick=${edit}>Edit</button></div>
      ${open?h`<form class='link-edit' onSubmit=${save} onKeyDown=${function(e){if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}}}>
      <label>URL<input ref=${input} type='text' autocomplete='off' placeholder='https://example.com' value=${url} onInput=${function(e){setUrl(e.target.value);setError('');}} /></label>
      <label>Display text (optional)<input type='text' value=${label} onInput=${function(e){setLabel(e.target.value);}} /></label>
      ${error?h`<p role='alert'>${error}</p>`:null}<div class='link-edit-actions'><button type='submit' class='btn'>Save link</button><button type='button' class='btn' onClick=${close}>Cancel</button></div></form>`:null}
    </div>`;
  };
  A.Block=function BlockWithLink(props){return props.b.type==='link'?h`<${A.LinkBlock} ...${props}/>`:h`<${Original} ...${props}/>`;};
})();
