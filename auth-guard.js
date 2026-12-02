(() => {
 if(typeof VC_API==='undefined'){document.documentElement.classList.add('vc-load-failed');return;}
 const session=VC_API.session();
 if(!session?.token){try{VC_API.expire();}catch{location.replace('login.html');}window.VC_READY=Promise.resolve(false);return;}
 window.VC_READY=VC_API.call('load').then(data=>{const user=data.currentUser;
  if(!user||Number(data.apiVersion)!==4||Number(user.apiVersion)!==4)throw Error('กรุณาอัปเดต Apps Script ทั้ง 3 ไฟล์และ Deploy เวอร์ชันล่าสุดก่อนใช้งาน');
  if(['cms','cms.html'].includes(location.pathname.split('/').pop())&&user.role!=='admin'){location.replace('index.html');return false;}
  session.user=user;try{sessionStorage.setItem('vc-session',JSON.stringify(session));}catch{}document.documentElement.classList.remove('vc-locked');return true;
 }).catch(error=>{
  if(error.code==='AUTH_REQUIRED')return false;
  const show=()=>{const panel=document.createElement('main');panel.className='vc-access-error';const title=document.createElement('h1');title.textContent='ยังตรวจสอบสิทธิ์ไม่ได้';const message=document.createElement('p');message.textContent=error.message;const retry=document.createElement('button');retry.textContent='ลองอีกครั้ง';retry.onclick=()=>location.reload();const login=document.createElement('a');login.href='login.html';login.textContent='กลับหน้าเข้าสู่ระบบ';panel.append(title,message,retry,login);document.body.replaceChildren(panel);document.documentElement.classList.remove('vc-locked');};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',show,{once:true});else show();return false;
 });
})();
