const prefix = 'note:';
async function handle(type, payload, sender) {
  if (type === 'GET_ALL_NOTES') {
    const all = await chrome.storage.local.get(null);
    return Object.entries(all).filter(([key]) => key.startsWith(prefix)).map(([,note]) => note)
      .sort((a,b) => b.updatedAt.localeCompare(a.updatedAt));
  }
  const {hostname,text} = payload;
  if (!hostname || new URL('https://' + hostname).hostname !== hostname) throw Error('Некорректный домен');
  if (sender.tab && /^https?:/.test(sender.url) && new URL(sender.url).hostname !== hostname) throw Error('Домен не совпадает');
  const key = prefix + hostname;
  if (type === 'GET_DOMAIN_NOTE') return (await chrome.storage.local.get(key))[key] || null;
  if (!text.trim()) await chrome.storage.local.remove(key);
  else await chrome.storage.local.set({[key]:{hostname,text,updatedAt:new Date().toISOString()}});
  return true;
}
chrome.runtime.onMessage.addListener((message,sender,reply) => {
  if (!['GET_DOMAIN_NOTE','SAVE_DOMAIN_NOTE','GET_ALL_NOTES'].includes(message.type)) return;
  handle(message.type,message.payload || {},sender).then(data=>reply({data}),err=>reply({error:err.message}));
  return true;
});

