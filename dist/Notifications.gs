/** Save this file with Code.gs and ExternalNews.gs; existing trigger names are preserved. */
function ensureNotificationTables(){['notifications','mailQueue'].forEach(sheet);}
function enableClubNotifications(){requestRows={};ensureNotificationTables();if(!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==='deliverClubEmails'))ScriptApp.newTrigger('deliverClubEmails').timeBased().everyMinutes(1).create();return 'Club notifications enabled';}
function publishClubNotification(kind,record){
 if(!record||!record.id||!record.title)throw Error('ข้อมูลแจ้งเตือนไม่ครบ');
 const id=kind+':'+record.id;if(rows('notifications').some(n=>n.id===id))return;
 // Queue fan-out runs in the existing minute trigger instead of blocking a CMS post.
 put('notifications',{id,title:record.title,body:record.body||'',kind,recordId:record.id,createdAt:now(),path:kind==='event'?'events.html':'news.html',date:record.date||null,location:record.location||'',sourceUrl:record.sourceUrl||'',mailStatus:'pending'});
}
function clubEmailOptOut(member){return [true,'true','1',1].includes(member.newsEmailOptOut);}
function prepareClubEmails(){
 const queue=rows('mailQueue'),ids=new Set(queue.map(j=>j.id));const members=rows('members');
 for(const n of rows('notifications').filter(n=>n.mailStatus==='pending').slice(0,10)){
  const site=prop('CLUB_SITE_URL').replace(/\/$/,'');let body=n.title+'\n\n'+(n.body||'');
  if(n.kind==='event')body+='\nวันเวลา: '+new Date(n.date).toLocaleString('th-TH',{timeZone:'Asia/Bangkok'})+'\nสถานที่: '+n.location;
  if(n.sourceUrl)body+='\n\nข่าวต้นทาง: '+n.sourceUrl;
  body+='\n\nเปิดเว็บไซต์ชมรมเพื่อดูรายละเอียด'+(site?'\n'+site+'/'+n.path:'');
  const jobs=members.filter(m=>m.email&&!clubEmailOptOut(m)&&(!m.createdAt||m.createdAt<=n.createdAt)).map(m=>({id:'club:'+n.id+':'+m.id,memberId:m.id,email:m.email,title:n.title,subject:'KMUTNB VC · '+(n.kind==='event'?'กิจกรรมใหม่: ':'ข่าวสารใหม่: ')+n.title,body,createdAt:now(),status:'pending'})).filter(j=>!ids.has(j.id));
  putMany('mailQueue',jobs);jobs.forEach(j=>ids.add(j.id));n.mailStatus='queued';n.queuedAt=now();put('notifications',n);
 }
}
function deliverClubEmails(){
 const lock=LockService.getScriptLock();if(!lock.tryLock(1000))return;
 try{requestRows={};ensureNotificationTables();prepareClubEmails();const members=rows('members');const available=Math.max(0,MailApp.getRemainingDailyQuota()-20);let sent=0,failed=0;
  // Pre-moderation RSS jobs are deliberately cancelled: only approved club posts are mailed.
  for(const job of rows('mailQueue').filter(j=>j.status==='pending')){
   const member=members.find(m=>job.memberId?m.id===job.memberId:m.email===job.email);
   if(!String(job.id).startsWith('club:')||!member||clubEmailOptOut(member)){job.status='cancelled';put('mailQueue',job);continue;}
   if(sent+failed>=Math.min(available,20))continue;
   job.status='sending';job.attemptedAt=now();put('mailQueue',job);
   try{MailApp.sendEmail({to:job.email,subject:job.subject||'KMUTNB VC · ข่าวสารใหม่',body:job.body||job.title});job.status='sent';job.sentAt=now();delete job.error;sent++;}
   catch(error){job.status='failed';job.error=String(error.message).slice(0,200);failed++;}put('mailQueue',job);
  }console.log('ส่งสำเร็จ: '+sent+' / ไม่สำเร็จ: '+failed);
 }finally{lock.releaseLock();}
}
function checkNotificationSystem(){requestRows={};const queue=rows('mailQueue');console.log('สมาชิกที่รับอีเมลได้: '+rows('members').filter(m=>m.email&&!clubEmailOptOut(m)).length);console.log('ข่าวสารทั้งหมด: '+rows('posts').filter(p=>p.type==='news').length);console.log('รายการแจ้งเตือน: '+rows('notifications').length);console.log('รายการรอสร้างคิว: '+rows('notifications').filter(n=>n.mailStatus==='pending').length);console.log('คิวอีเมลทั้งหมด: '+queue.length);['pending','sending','sent','failed','cancelled'].forEach(status=>console.log(status+': '+queue.filter(j=>j.status===status).length));console.log('โควตาอีเมลเหลือ: '+MailApp.getRemainingDailyQuota());console.log('มีตัวตั้งเวลาส่งอีเมล: '+ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==='deliverClubEmails'));}
