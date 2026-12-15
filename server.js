const http=require('http'),fs=require('fs'),crypto=require('crypto');
const rooms=new Map();
const rand=(a,b)=>crypto.randomInt(a,b+1);
function shuffle(a){a=[...a];for(let i=a.length-1;i>0;i--){let j=rand(0,i);[a[i],a[j]]=[a[j],a[i]]}return a}
function makeStages(){
const maps=['السجن المهجور','سجن الجزيرة','السجن تحت الأرض','سجن الصحراء','الحصن الجليدي'];
const map=maps[rand(0,maps.length-1)];
const stage=(title,desc,clues,answer,hint)=>({title:map+' • '+title,desc,clues:shuffle(clues),answer:String(answer),hint});
const digits=()=>shuffle([1,2,3,4,5,6,7,8,9]).slice(0,4);
const mapping=(title,items)=>{let d=digits(),order=shuffle(items);return stage(title,'حوّلا الترتيب السري إلى رمز رقمي.',[order.join(' ← '),items.map((x,i)=>x+' = '+d[i]).join('، ')],order.map(x=>d[items.indexOf(x)]).join(''),'اتبع ترتيب العناصر المكتوب في الدليل من اليمين لليسار، ثم استبدل كل عنصر برقمه.')};
let d=digits(),a=rand(3,12),b=rand(2,9),c=rand(5,29),x=rand(10,60),step=rand(2,9),m=rand(2,7),n=rand(3,9),z=rand(10,30),target=rand(20,90),k=rand(2,8),weight=rand(11,35),offset=rand(2,8);
let puzzles=[
stage('الزنزانة','قفل بأربع خانات. اجمعا الأدلة حسب مواقعها.',['الخانة الأولى '+d[0]+' والثالثة '+d[2],'الخانة الثانية '+d[1]+' والرابعة '+d[3]],d.join(''),'ضع الأرقام في الخانات من الأولى إلى الرابعة.'),
mapping('غرفة المراقبة',['نجمة','دائرة','مثلث','مربع']),
mapping('غرفة المفاتيح',['فضي','أحمر','أزرق','ذهبي']),
stage('الممر الغامض','حاسوب يطلب نتيجة معادلة.',['المعادلة A × B + C، حيث A = '+a,'B = '+b+' و C = '+c],a*b+c,'الضرب قبل الجمع.'),
stage('غرفة الأرشيف','أكمل المتتالية الرقمية.',['الأرقام الثلاثة الأولى: '+x+'، '+(x+step)+'، '+(x+2*step),'كل رقم يزيد بنفس المقدار. المطلوب الرقم السادس.'],x+5*step,'أوجد الفرق ثم أضفه ثلاث مرات إلى الرقم الثالث.'),
stage('غرفة الطاقة','حدد مجموع الطاقة في البطاريات.',['عدد البطاريات '+m+'، وكلها متساوية.','طاقة البطارية الواحدة '+n+'، وهناك مصدر إضافي قدره '+z],m*n+z,'اضرب عدد البطاريات في طاقتها ثم أضف المصدر الإضافي.'),
stage('غرفة الرسائل','فك شيفرة العدد المخبأ.',['العدد المشفر هو '+(target*k),'الشيفرة: العدد الأصلي مضروبًا في '+k+'. المطلوب العدد الأصلي.'],target,'اقسم العدد المشفر على معامل التشفير.'),
stage('غرفة الميزان','احسب وزن صندوقين متطابقين.',['وزن الصندوق الواحد مع القفل '+(weight+offset),'وزن القفل '+offset+'. المطلوب وزن صندوقين بدون أقفال.'],2*weight,'اطرح وزن القفل ثم اضرب في اثنين.'),
mapping('مخزن الأدوات',['مصباح','مطرقة','حبل','مفتاح']),
mapping('غرفة الخرائط',['شمال','جنوب','شرق','غرب']),
mapping('المختبر',['قطرة','لهب','ورقة','صخرة']),
mapping('غرفة الحراس',['نسر','أسد','ذئب','صقر'])
];
let chosen=shuffle(puzzles).slice(0,4);
let last=chosen.map(p=>p.answer.slice(-1)).join('');
let reverse=rand(0,1)===1;
chosen.push(stage('الباب الأخير','استعمل رموز المراحل الأربع السابقة.',['خذ آخر رقم من كل إجابة سابقة بالترتيب.',reverse?'اعكس ترتيب الأرقام الأربعة بالكامل.':'احتفظ بنفس ترتيب المراحل دون عكس.'],reverse?[...last].reverse().join(''):last,'استعمل قائمة الرموز السابقة، وخذ الرقم الأخير من كل رمز.'));
return chosen;
}
const token=()=>crypto.randomBytes(18).toString('hex');
function json(res,status,obj){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(obj));}
function state(r,p){const stages=r.stages;let left=r.start?Math.max(0,Math.ceil((r.start+900000-(r.finished||Date.now()))/1000)):900;let status=r.stage===stages.length?'won':r.start&&left===0?'lost':r.start?'playing':'lobby';let s=stages[r.stage];return {code:r.code,players:r.players.map(x=>x.name),me:p.name,host:r.players[0]===p,status,left,stage:r.stage,total:stages.length,mistakes:r.mistakes,history:r.history, messages:r.messages, puzzle:status==='playing'?{title:s.title,desc:s.desc,clue:s.clues[r.players.indexOf(p)],hint:r.hints.has(r.stage)?s.hint:null}:null};}
const server=http.createServer(async(req,res)=>{try{let url=new URL(req.url,'http://localhost');if(url.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(fs.readFileSync(__dirname+'/public/index.html'));}if(url.pathname==='/healthz')return json(res,200,{ok:true});if(url.pathname!='/api')return json(res,404,{error:'غير موجود'});if(req.method!=='POST')return json(res,405,{error:'طلب غير صالح'});let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>16000)return json(res,413,{error:'الطلب كبير'});}let b=JSON.parse(raw||'{}'),r,p;let name=String(b.name||'').trim().slice(0,24);if(b.action==='create'){if(!name)return json(res,400,{error:'اكتب اسمك'});let code;do{code=crypto.randomInt(100000,1000000).toString()}while(rooms.has(code));p={name,id:token()};r={code,players:[p],stages:makeStages(),stage:0,start:0,mistakes:0,history:[],messages:[],hints:new Set(),created:Date.now()};rooms.set(code,r);return json(res,200,{token:p.id,state:state(r,p)});}r=rooms.get(String(b.code));if(!r)return json(res,404,{error:'الغرفة غير موجودة أو انتهت'});if(b.action==='join'){if(!name||r.players.length>=2||r.start)return json(res,400,{error:'الغرفة ممتلئة أو الاسم فارغ'});p={name,id:token()};r.players.push(p);return json(res,200,{token:p.id,state:state(r,p)});}p=r.players.find(x=>x.id===b.token);if(!p)return json(res,403,{error:'الدخول غير صالح'});let st=state(r,p);if(b.action==='start'){if(r.players[0]!==p||r.players.length!==2||r.start)return json(res,400,{error:'انتظر اللاعب الثاني'});r.start=Date.now();}else if(b.action==='answer'){if(st.status!=='playing'||b.stage!==r.stage)return json(res,409,{error:'تغيرت المرحلة'});let a=String(b.answer||'').trim().replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c));if(a===r.stages[r.stage].answer){r.history.push(a);r.stage++;if(r.stage===r.stages.length)r.finished=Date.now();}else{r.mistakes++;r.start-=15000;return json(res,400,{error:'رمز خاطئ! خسرتم 15 ثانية',state:state(r,p)});}}else if(b.action==='hint'){if(st.status==='playing'&&b.stage===r.stage&&!r.hints.has(r.stage)){r.hints.add(r.stage);r.start-=30000;}}else if(b.action==='chat'){let msg=String(b.message||'').trim().slice(0,250);if(msg){r.messages.push({name:p.name,text:msg});r.messages=r.messages.slice(-40);}}else if(b.action!=='state')return json(res,400,{error:'طلب غير صالح'});return json(res,200,{state:state(r,p)});}catch(e){return json(res,400,{error:'حدث خطأ في الطلب'});}});
setInterval(()=>{for(const [k,r] of rooms)if(Date.now()-r.created>3*3600000)rooms.delete(k)},60000).unref();server.listen(process.env.PORT||3000,'0.0.0.0');