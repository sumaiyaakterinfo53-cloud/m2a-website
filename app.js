import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js';
import {getAuth,RecaptchaVerifier,signInWithPhoneNumber,onAuthStateChanged,signOut} from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js';
import {getFirestore,collection,doc,getDoc,getDocs,setDoc,addDoc,query,where,serverTimestamp} from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js';
import {getStorage,ref,uploadBytes,getDownloadURL} from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-storage.js';
import {firebaseConfig} from './firebase-config.js';
const $=id=>document.getElementById(id), esc=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
if(firebaseConfig.apiKey==='PASTE_API_KEY'){$('configWarning').classList.remove('hide');$('courses').innerHTML='Firebase config বসানো হয়নি।';}
else start();
async function start(){
 const app=initializeApp(firebaseConfig),auth=getAuth(app),db=getFirestore(app),storage=getStorage(app);let confirmation,recaptcha,user,isAdmin=false;
 async function publicData(){
  const [c,r,v]=await Promise.all([getDocs(collection(db,'courses')),getDocs(collection(db,'resources')),getDocs(collection(db,'videos'))]);
  $('courses').innerHTML=c.empty?'এখনো কোর্স নেই':c.docs.map(x=>`<div class="card"><h3>${esc(x.data().title)}</h3><p>${esc(x.data().description)}</p></div>`).join('');
  const items=[...r.docs.map(x=>x.data()),...v.docs.map(x=>x.data())];$('resources').innerHTML=items.map(x=>`<div class="card"><b>${esc(x.title)}</b><p><a href="${esc(x.url)}" target="_blank">খুলুন ↗</a></p></div>`).join('')||'এখনো রিসোর্স নেই';
 } publicData().catch(console.error);
 $('send').onclick=async()=>{try{const p=$('phone').value.trim();if(!/^\+\d{10,15}$/.test(p))throw Error('দেশের কোডসহ সঠিক মোবাইল নম্বর লিখুন');if(!recaptcha)recaptcha=new RecaptchaVerifier(auth,'captcha',{size:'normal'});confirmation=await signInWithPhoneNumber(auth,p,recaptcha);$('otpBox').classList.remove('hide');$('msg').textContent='OTP পাঠানো হয়েছে';}catch(e){$('msg').textContent=e.message;}};
 $('verify').onclick=async()=>{try{await confirmation.confirm($('otp').value.trim());}catch(e){$('msg').textContent=e.message;}};
 $('logout').onclick=()=>signOut(auth);
 document.querySelectorAll('[data-panel]').forEach(b=>b.onclick=()=>{document.querySelectorAll('.tab').forEach(x=>x.classList.remove('active'));document.querySelectorAll('.panel').forEach(x=>x.classList.remove('active'));b.classList.add('active');$(b.dataset.panel).classList.add('active')});
 onAuthStateChanged(auth,async u=>{user=u;if(!u){$('out').classList.remove('hide');$('inside').classList.add('hide');return}
  $('out').classList.add('hide');$('inside').classList.remove('hide');$('phoneText').textContent=u.phoneNumber||u.uid;
  const ur=doc(db,'users',u.uid);let p=await getDoc(ur);if(!p.exists())await setDoc(ur,{phone:u.phoneNumber||'',name:''});p=await getDoc(ur);$('name').value=p.data().name||'';$('welcome').textContent='স্বাগতম, '+(p.data().name||'শিক্ষার্থী');
  isAdmin=(await getDoc(doc(db,'admins',u.uid))).exists();$('adminTab').classList.toggle('hide',!isAdmin);
  await studentData();if(isAdmin)await adminResults();
 });
 async function studentData(){
  const [es,rs]=await Promise.all([getDocs(collection(db,'exams')),getDocs(query(collection(db,'results'),where('uid','==',user.uid)))]);
  $('examList').innerHTML=es.empty?'এখনো পরীক্ষা নেই':es.docs.map(d=>{let e=d.data();return `<div class="item"><b>${esc(e.title)}</b><p>${esc(e.question)}</p>${e.options.map((o,i)=>`<label style="display:block;margin:7px"><input type="radio" name="q${d.id}" value="${i}"> ${'ABCD'[i]}. ${esc(o)}</label>`).join('')}<button class="btn" data-exam="${d.id}">জমা দিন</button></div>`}).join('');
  $('examList').querySelectorAll('[data-exam]').forEach(b=>b.onclick=async()=>{const id=b.dataset.exam,ch=document.querySelector(`input[name="q${id}"]:checked`);if(!ch)return alert('উত্তর নির্বাচন করুন');const e=(await getDoc(doc(db,'exams',id))).data(),score=+ch.value===+e.answer?1:0;await addDoc(collection(db,'results'),{uid:user.uid,phone:user.phoneNumber,examId:id,examTitle:e.title,score,total:1,submittedAt:serverTimestamp()});alert(`ফলাফল: ${score}/1`);studentData()});
  $('myResults').innerHTML=rs.empty?'এখনো ফলাফল নেই':rs.docs.map(d=>`<div class="item">${esc(d.data().examTitle)} — ${d.data().score}/${d.data().total}</div>`).join('');
 }
 $('saveName').onclick=async()=>{await setDoc(doc(db,'users',user.uid),{name:$('name').value.trim()},{merge:true});alert('প্রোফাইল সংরক্ষিত')};
 const admin=()=>{if(!isAdmin)throw Error('Admin permission required')};
 $('addCourse').onclick=async()=>{try{admin();await addDoc(collection(db,'courses'),{title:$('ct').value,description:$('cd').value,createdAt:serverTimestamp()});await publicData();alert('কোর্স প্রকাশ হয়েছে')}catch(e){alert(e.message)}};
 $('upload').onclick=async()=>{try{admin();const f=$('rf').files[0];if(!f||f.type!=='application/pdf')throw Error('PDF ফাইল নির্বাচন করুন');if(f.size>15*1024*1024)throw Error('১৫ MB-এর কম PDF দিন');const path=`resources/${user.uid}/${Date.now()}_${f.name.replace(/[^\w.-]/g,'_')}`;await uploadBytes(ref(storage,path),f,{contentType:'application/pdf'});const url=await getDownloadURL(ref(storage,path));await addDoc(collection(db,'resources'),{title:$('rt').value||f.name,url,path});await publicData();alert('PDF আপলোড হয়েছে')}catch(e){alert(e.message)}};
 $('addVideo').onclick=async()=>{try{admin();const url=$('vu').value;if(!/^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//.test(url))throw Error('সঠিক YouTube URL দিন');await addDoc(collection(db,'videos'),{title:$('vt').value,url});await publicData();alert('ভিডিও যোগ হয়েছে')}catch(e){alert(e.message)}};
 $('addExam').onclick=async()=>{try{admin();const opts=$('eo').value.split('\n').map(x=>x.trim()).filter(Boolean);if(opts.length!==4)throw Error('ঠিক চারটি অপশন দিন');await addDoc(collection(db,'exams'),{title:$('et').value,question:$('eq').value,options:opts,answer:+$('ea').value,createdAt:serverTimestamp()});alert('পরীক্ষা প্রকাশ হয়েছে');studentData()}catch(e){alert(e.message)}};
 async function adminResults(){const s=await getDocs(collection(db,'results'));$('allResults').innerHTML=s.empty?'এখনো ফলাফল নেই':s.docs.map(d=>{const r=d.data();return `<div class="item">${esc(r.examTitle)} · ${esc(r.phone)} · ${r.score}/${r.total}</div>`}).join('')}
}