(() => {
  if (document.getElementById('page-lens-host')) return;
  const host = document.createElement('div');
  host.id = 'page-lens-host';
  // Виджет расположен вне body, поэтому его слова не попадают в innerText страницы.
  document.documentElement.append(host);
  const root = host.attachShadow({mode:'open'});
  const style = document.createElement('style');
  style.textContent = `:host{all:initial!important;position:fixed!important;right:14px!important;bottom:14px!important;z-index:2147483647!important;display:block!important;direction:ltr!important}:host([hidden]){display:none!important}
  section{box-sizing:border-box;width:min(290px,90vw);max-height:85vh;overflow:auto;background:white;color:#163d40;border:1px solid #aac4c3;border-radius:12px;box-shadow:0 4px 20px #0003;font:14px/1.45 system-ui,sans-serif}
  section:has(main[hidden]){width:auto}header{display:flex;align-items:center;justify-content:space-between;gap:12px;background:#19474a;color:white;padding:8px 12px}main{padding:10px 12px}label,textarea{display:block}button,textarea{font:inherit}button{cursor:pointer}textarea{width:100%;box-sizing:border-box}p{margin:6px 0}label{margin-top:5px}`;
  root.append(style);
  function node(parent,tag,text='') {
    const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;
  }
  const panel=node(root,'section'), header=node(panel,'header');
  node(header,'strong','Page Lens');
  const collapse=node(header,'button','Свернуть'), main=node(panel,'main');
  collapse.onclick=()=>{main.hidden=!main.hidden;collapse.textContent=main.hidden?'Развернуть':'Свернуть'};
  const statsView=node(main,'p'), refresh=node(main,'button','Обновить');
  const targets={headings:'h1,h2,h3',images:'img'};
  const checks={};
  const highlightStyle=document.createElement('style');
  document.documentElement.append(highlightStyle);
  const marker='data-page-lens-'+crypto.getRandomValues(new Uint32Array(1))[0];
  function missingAlt(img){return !img.alt.trim()}
  function applyHighlights(){
    for(const el of document.querySelectorAll('['+marker+']'))el.removeAttribute(marker);
    for(const [kind,selector] of Object.entries(targets)){
      if(!checks[kind].checked)continue;
      for(const el of document.querySelectorAll(selector)){
        if(kind==='headings'||missingAlt(el))el.setAttribute(marker,kind);
      }
    }
    highlightStyle.textContent='['+marker+'="headings"]{outline:2px solid #2563eb!important}['+marker+'="images"]{outline:3px solid #dc2626!important}';
  }
  for(const [kind,label] of [['headings','Подсветить заголовки (H1–H3)'],['images','Показать img без alt']]){
    const wrap=node(main,'label'), box=node(wrap,'input');box.type='checkbox';wrap.append(' '+label);
    checks[kind]=box;box.onchange=applyHighlights;
  }
  const noteLabel=node(main,'label','Заметка для '+location.hostname);
  const note=node(noteLabel,'textarea');note.rows=3;
  const save=node(main,'button','Сохранить'), status=node(main,'p');status.setAttribute('role','status');
  async function message(type,extra={}){
    const r=await chrome.runtime.sendMessage({type,payload:{hostname:location.hostname,...extra}});
    if(r.error)throw Error(r.error);return r.data;
  }
  let revision=0;
  note.oninput=()=>{revision++;status.textContent=''};
  message('GET_DOMAIN_NOTE').then(n=>{if(!revision)note.value=n?.text||''}).catch(e=>status.textContent=e.message);
  save.onclick=async()=>{try{await message('SAVE_DOMAIN_NOTE',{text:note.value});status.textContent='Сохранено'}catch(e){status.textContent=e.message}};
  chrome.storage.onChanged.addListener((changes,area)=>{
    const change=changes['note:'+location.hostname];
    if(area==='local' && change){revision++;note.value=change.newValue?.text||'';}
  });
  function collectPageStats(){
    const wordCount=(document.body?.innerText.trim().match(/\S+/g)||[]).length;
    const links=[...document.querySelectorAll('a[href]')];
    return {title:document.title,hostname:location.hostname,wordCount,readingTimeMin:Math.max(1,Math.ceil(wordCount/200)),
      headingsCount:document.querySelectorAll(targets.headings).length,linksCount:links.length,
      externalLinksCount:links.filter(a=>/^https?:$/.test(a.protocol)&&a.hostname!==location.hostname).length,
      imagesWithoutAlt:[...document.images].filter(missingAlt).length};
  }
  function update(){
    const s=collectPageStats();
    statsView.textContent=`Слов: ${s.wordCount} · Чтение: ${s.readingTimeMin} мин · Заголовков: ${s.headingsCount} · Ссылок: ${s.linksCount} (внешних: ${s.externalLinksCount}) · Изображений без alt: ${s.imagesWithoutAlt}`;
    return {...s,visible:!host.hidden,headings:checks.headings.checked,images:checks.images.checked};
  }
  refresh.onclick=()=>{applyHighlights();update()};update();
  chrome.runtime.onMessage.addListener(({type,payload},sender,reply)=>{
    if(type==='TOGGLE_WIDGET')host.hidden=!host.hidden;
    else if(type==='SET_HIGHLIGHT' && Object.hasOwn(checks,payload.kind)){
      checks[payload.kind].checked=payload.enabled;applyHighlights();
    }else if(type==='SYNC_NOTE'){
      if(payload.hostname===location.hostname){revision++;note.value=payload.text;}
    }else if(type!=='GET_STATS')return;
    reply(update());
  });
})();

