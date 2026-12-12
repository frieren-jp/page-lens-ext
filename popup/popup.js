const $=s=>document.querySelector(s);
const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
async function command(type,payload={}){
  try{
    const s=await chrome.tabs.sendMessage(tab.id,{type,payload});
    $('#controls').hidden=false;$('#title').textContent=s.title;
    $('#stats').textContent=`${s.hostname} · Слов: ${s.wordCount} · Чтение: ${s.readingTimeMin} мин · Заголовков: ${s.headingsCount} · Ссылок: ${s.linksCount} (внешних: ${s.externalLinksCount}) · Изображений без alt: ${s.imagesWithoutAlt}`;
    $('#toggle').textContent=s.visible?'Скрыть виджет на странице':'Показать виджет на странице';
    $('#headings').checked=s.headings;$('#images').checked=s.images;
  }catch{ $('#controls').hidden=true;$('#status').textContent='На этой странице инспектор недоступен'; }
}
$('#toggle').onclick=()=>command('TOGGLE_WIDGET');
for(const kind of ['headings','images'])$('#'+kind).onchange=e=>command('SET_HIGHLIGHT',{kind,enabled:e.target.checked});
async function notes(){
  const {data,error}=await chrome.runtime.sendMessage({type:'GET_ALL_NOTES',payload:{}});
  if(error)throw Error(error);
  const list=$('#notes');list.replaceChildren();
  for(const n of data){
    const card=document.createElement('article'), link=document.createElement('a'), text=document.createElement('p'), del=document.createElement('button');
    link.textContent=n.hostname;link.href='https://'+n.hostname;link.target='_blank';text.textContent=n.text;del.textContent='Удалить';
    del.onclick=async()=>{
      try{
        const payload={hostname:n.hostname,text:''};
        const response=await chrome.runtime.sendMessage({type:'SAVE_DOMAIN_NOTE',payload});
        if(response.error)throw Error(response.error);
        await command('SYNC_NOTE',payload);await notes();
      }catch(e){$('#status').textContent=e.message}
    };
    card.append(link,text,del);list.append(card);
  }
  if(!data.length)list.textContent='Сохранённых заметок пока нет';
}
chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local')notes().catch(e=>$('#status').textContent=e.message)});
await command('GET_STATS');await notes().catch(e=>$('#status').textContent=e.message);

