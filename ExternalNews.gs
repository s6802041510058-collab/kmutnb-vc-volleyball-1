/** Student Affairs RSS synchronization. Run enableExternalNews once. */
const SA_FEED = 'https://sa.op.kmutnb.ac.th/feed/';
function saURL(value) {
  return /^https:\/\/sa\.op\.kmutnb\.ac\.th\//i.test(String(value || '')) ? String(value) : '';
}
function saPlain(value) {
  return String(value || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0*39;/g, "'").replace(/\s+/g, ' ').trim();
}
function parseStudentAffairs(xml) {
  const root = XmlService.parse(xml).getRootElement();
  const channel = root.getChild('channel');
  if (!channel) throw Error('RSS channel missing');
  const contentNS = XmlService.getNamespace('http://purl.org/rss/1.0/modules/content/');
  return channel.getChildren('item').map(item => {
    const url = saURL(item.getChildText('link'));
    const html = item.getChildText('encoded', contentNS) || item.getChildText('description') || '';
    const image = html.match(/<img\b[^>]*\bsrc=["']([^"']+)["']/i);
    const date = new Date(item.getChildText('pubDate'));
    return {id:hash(url),url,title:saPlain(item.getChildText('title')).slice(0,300),summary:saPlain(item.getChildText('description') || html).slice(0,350),image:saURL(image && image[1]),publishedAt:isNaN(+date)?null:date.toISOString()};
  }).filter(item => item.url && item.title && item.publishedAt);
}
function externalNewsData() {
 const published=new Set(rows('posts').map(p=>p.id));
 return {items:rows('externalNews').map(item=>({...item,imported:!!item.importedPostId||published.has('sa:'+item.id)})).sort((a,b)=>new Date(b.publishedAt)-new Date(a.publishedAt)).slice(0,100),syncedAt:prop('SA_SYNCED_AT')||null};
}
function enableExternalNews(){syncStudentAffairs();if(!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==='syncStudentAffairs'))ScriptApp.newTrigger('syncStudentAffairs').timeBased().everyMinutes(15).create();return 'Candidate news synchronization enabled';}
function syncStudentAffairs(){
 const response=UrlFetchApp.fetch(SA_FEED,{muteHttpExceptions:true});if(response.getResponseCode()!==200)throw Error('RSS fetch failed');
 const items=parseStudentAffairs(response.getContentText());if(!items.length)throw Error('RSS is empty');
 const lock=LockService.getScriptLock();if(!lock.tryLock(1000))return;
 try{requestRows={};const existing=new Set(rows('externalNews').map(x=>x.id));putMany('externalNews',items.filter(x=>!existing.has(x.id)));PropertiesService.getScriptProperties().setProperty('SA_SYNCED_AT',now());}finally{lock.releaseLock();}
}
