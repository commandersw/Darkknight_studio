(() => {
'use strict';
const SUPABASE_URL='https://eiofkondgzhiravpjcid.supabase.co';
const SUPABASE_KEY='sb_publishable_oCm-RjwuJvN2fEmLITk9BQ_LCMb3pIt';
const db=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY);
const BASE=location.pathname.startsWith('/Darkknight_studio')?'/Darkknight_studio':'';
const $=s=>document.querySelector(s), app=$('#app');
let user=null,admin=false,settings=null,newsCache=[],toastTimer=null,authReadyPromise=Promise.resolve(),authReturnTo='/profile',cardViewObserver=null,scrollRevealObserver=null;
const fa=new Intl.DateTimeFormat('fa-IR',{dateStyle:'medium'});
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function renderInline(value){
 let s=esc(value);
 s=s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,(_,label,url)=>'<a class="rich-link" href="'+url+'" target="_blank" rel="noopener noreferrer">'+label+'</a>');
 s=s.replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>');
 s=s.replace(/\*([^*\n]+)\*/g,'<em>$1</em>');
 s=s.replace(/~~([^~\n]+)~~/g,'<del>$1</del>');
 s=s.replace(/\{\{(blue|red|green|gold|gray)\}\}([\s\S]*?)\{\{\/\1\}\}/g,'<span class="rich-color-$1">$2</span>');
 const tick=String.fromCharCode(96);
 s=s.replace(new RegExp(tick+'([^'+tick+']+)'+tick,'g'),'<code class="rich-inline-code">$1</code>');
 return s;
}
function renderRichText(value){
 const lines=String(value??'').replace(/\r/g,'').split('\n');
 const out=[];let para=[],listType='',listItems=[],quote=[],codeLines=[],inCode=false;
 const flushPara=()=>{if(para.length){out.push('<p>'+para.map(renderInline).join('<br>')+'</p>');para=[]}};
 const flushList=()=>{if(listItems.length){out.push('<'+listType+' class="rich-list">'+listItems.map(x=>'<li>'+renderInline(x)+'</li>').join('')+'</'+listType+'>');listItems=[];listType=''}};
 const flushQuote=()=>{if(quote.length){out.push('<blockquote class="rich-quote">'+quote.map(renderInline).join('<br>')+'</blockquote>');quote=[]}};
 const flushBlocks=()=>{flushPara();flushList();flushQuote()};
 const cells=line=>line.trim().replace(/^\|/,'').replace(/\|$/,'').split('|').map(x=>x.trim());
 const separator=line=>/^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line);
 for(let i=0;i<lines.length;i++){
  const line=lines[i],trim=line.trim(),fence=String.fromCharCode(96).repeat(3);
  if(inCode){if(trim.startsWith(fence)){out.push('<pre class="rich-code"><code>'+esc(codeLines.join('\n'))+'</code></pre>');codeLines=[];inCode=false}else codeLines.push(line);continue}
  if(trim.startsWith(fence)){flushBlocks();inCode=true;continue}
  if(trim.startsWith('|')&&i+1<lines.length&&separator(lines[i+1])){
   flushBlocks();const head=cells(line);i++;
   const rows=[];while(i+1<lines.length&&lines[i+1].trim().startsWith('|')){rows.push(cells(lines[++i]))}
   out.push('<div class="rich-table-wrap"><table class="rich-table"><thead><tr>'+head.map(c=>'<th>'+renderInline(c)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+head.map((_,j)=>'<td>'+renderInline(row[j]||'')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>');continue;
  }
  if(/^>\s?/.test(trim)){flushPara();flushList();quote.push(trim.replace(/^>\s?/,''));continue}else flushQuote();
  const item=trim.match(/^([-*]|\d+\.)\s+(.+)$/);
  if(item){flushPara();const type=/^\d/.test(item[1])?'ol':'ul';if(listType&&listType!==type)flushList();listType=type;listItems.push(item[2]);continue}else flushList();
  const heading=trim.match(/^(#{1,3})\s+(.+)$/);
  if(heading){flushPara();const level=heading[1].length;out.push('<h'+level+' class="rich-heading">'+renderInline(heading[2])+'</h'+level+'>');continue}
  if(/^([-*_])\1{2,}$/.test(trim)){flushPara();out.push('<hr class="rich-divider">');continue}
  if(!trim){flushBlocks();continue}
  para.push(line);
 }
 if(inCode)out.push('<pre class="rich-code"><code>'+esc(codeLines.join('\n'))+'</code></pre>');
 flushBlocks();return out.join('');
}

const routeUrl=p=>BASE+(p==='/'?'/':p);
const go=p=>{history.pushState({},'',routeUrl(p));render()};
const slugify=s=>String(s||'').trim().toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/g,'-').replace(/^-|-$/g,'')||('news-'+Date.now());
function toast(title,message='',type='info'){const host=$('#toast-host');host.innerHTML='<div class="toast '+type+'"><strong>'+esc(title)+'</strong><p>'+esc(message)+'</p><div class="toast-progress"><i></i></div></div>';clearTimeout(toastTimer);toastTimer=setTimeout(()=>{host.innerHTML=''},5000)}
function link(p,label,cls=''){return '<a class="'+cls+'" data-link="'+esc(p)+'" href="'+esc(routeUrl(p))+'">'+label+'</a>'}
function date(v){return v?fa.format(new Date(v)):'—'}
function setTheme(t){document.documentElement.dataset.theme=t;localStorage.setItem('dk-theme',t);$('#theme-icon').textContent=t==='dark'?'☼':'☾'}
function pathNow(){let p=location.pathname;if(BASE&&p.startsWith(BASE))p=p.slice(BASE.length)||'/';if(!p.startsWith('/'))p='/'+p;return decodeURIComponent(p.replace(/\/$/,'')||'/')}
function shellTitle(title,desc,eyebrow='DARKKNIGHT STUDIO'){return '<header class="page-head"><span class="eyebrow">'+esc(eyebrow)+'</span><h1>'+esc(title)+'</h1><p>'+esc(desc)+'</p></header>'}
function empty(text){return '<div class="empty-state">'+esc(text)+'</div>'}
function newsCard(n,stats={}){const p='/news/'+(n.slug||n.id);return '<article class="news-card" data-content-card data-content-type="news" data-content-id="'+n.id+'">'+(n.cover_url?'<img class="news-cover" src="'+esc(n.cover_url)+'" alt="'+esc(n.title)+'" loading="lazy">':'<div class="news-cover placeholder">DK</div>')+'<div class="news-content"><div class="news-meta"><span>اخبار استودیو</span><time>'+date(n.published_at||n.created_at)+'</time></div><h3>'+esc(n.title)+'</h3><p>'+renderInline(n.excerpt||String(n.body||'').slice(0,140))+'</p>'+link(p,'ادامه خبر ←','news-read')+engagementBar('news',n.id,stats)+'</div></article>'}
async function loadNews(limit=30){const r=await db.from('dk_news').select('id,title,excerpt,body,cover_url,slug,is_published,published_at,created_at').eq('is_published',true).order('published_at',{ascending:false,nullsFirst:false}).order('created_at',{ascending:false}).limit(limit);if(r.error)throw r.error;newsCache=r.data||[];return newsCache}

const guestViews=new Set();
const guestLikes=new Set();
const engagementNumber=value=>new Intl.NumberFormat('fa-IR').format(Number(value||0));
async function loadEngagement(type,ids){
 const result={};if(!ids?.length)return result;
 const metrics=await db.from('dk_content_metrics').select('content_id,views_count,likes_count').eq('content_type',type).in('content_id',ids);
 if(metrics.error)throw metrics.error;
 for(const row of metrics.data||[])result[row.content_id]={views_count:row.views_count,likes_count:row.likes_count,liked:false};
 if(!user){for(const id of ids)result[id]={...(result[id]||{}),liked:guestLikes.has(type+':'+id)}}
 if(user){
  const actions=await db.from('dk_content_actions').select('content_id').eq('content_type',type).eq('action_type','like').eq('user_id',user.id).in('content_id',ids);
  if(actions.error)throw actions.error;
  for(const row of actions.data||[])result[row.content_id]={...(result[row.content_id]||{}),liked:true};
 }
 return result;
}
function engagementBar(type,id,stats={},placement='card'){
 const liked=!!stats.liked;
 return '<div class="engagement-bar '+(placement==='detail'?'engagement-detail':'')+'" data-engagement="'+type+':'+id+'"><button type="button" class="engagement-like'+(liked?' is-liked':'')+'" data-engage="like" data-content-type="'+type+'" data-content-id="'+id+'" aria-pressed="'+(liked?'true':'false')+'"><span class="engagement-heart">♥</span><span class="engagement-like-count">'+engagementNumber(stats.likes_count)+'</span><span>لایک</span></button><span class="engagement-views"><span class="engagement-eye">◉</span><span class="engagement-view-count">'+engagementNumber(stats.views_count)+'</span><span>بازدید</span></span></div>';
}
async function recordContentView(type,id){
 const key=type+':'+id;
 if(!user&&guestViews.has(key))return (await loadEngagement(type,[id]))[id]||{};
 if(!user)guestViews.add(key);
 const response=await db.rpc('dk_engage_content',{p_content_type:type,p_content_id:id,p_action:'view'});
 if(response.error){if(!user)guestViews.delete(key);throw response.error}
 return (await loadEngagement(type,[id]))[id]||{views_count:response.data?.[0]?.views_count||0,likes_count:response.data?.[0]?.likes_count||0,liked:false};
}
function updateEngagementDisplay(type,id,stats={},likedState){
 document.querySelectorAll('[data-engagement="'+type+':'+id+'"]').forEach(host=>{
  const likes=host.querySelector('.engagement-like-count');if(likes)likes.textContent=engagementNumber(stats.likes_count);
  const views=host.querySelector('.engagement-view-count');if(views)views.textContent=engagementNumber(stats.views_count);
  if(typeof likedState==='boolean'){
   const button=host.querySelector('[data-engage="like"]');
   if(button){button.disabled=false;button.classList.toggle('is-liked',likedState);button.setAttribute('aria-pressed',likedState?'true':'false')}
  }
 });
}
function observeScrollReveal(){
 if(scrollRevealObserver)scrollRevealObserver.disconnect();
 const targets=Array.from(app.children);
 if(!targets.length)return;
 if(!('IntersectionObserver' in window)){
  targets.forEach(target=>target.classList.add('is-revealed'));
  return;
 }
 targets.forEach(target=>target.classList.add('dk-scroll-reveal'));
 scrollRevealObserver=new IntersectionObserver(entries=>{
  for(const entry of entries){
   if(!entry.isIntersecting)continue;
   entry.target.classList.add('is-revealed');
   scrollRevealObserver.unobserve(entry.target);
  }
 },{threshold:0.08,rootMargin:'0px 0px -35px 0px'});
 targets.forEach(target=>scrollRevealObserver.observe(target));
}
function observeContentCards(){
 if(cardViewObserver)cardViewObserver.disconnect();
 const cards=document.querySelectorAll('[data-content-card]');
 if(!cards.length||!('IntersectionObserver' in window))return;
 cardViewObserver=new IntersectionObserver(entries=>{
  for(const entry of entries){
   const card=entry.target;
   if(entry.isIntersecting&&entry.intersectionRatio>=0.6){
    if(card.dataset.viewTimer)continue;
    card.dataset.viewTimer=String(setTimeout(async()=>{
     delete card.dataset.viewTimer;
     if(!card.isConnected)return;
     const type=card.dataset.contentType,id=card.dataset.contentId;
     try{const stats=await recordContentView(type,id);updateEngagementDisplay(type,id,stats)}
     catch(err){console.warn('content view',err)}
    },1000));
   }else if(card.dataset.viewTimer){
    clearTimeout(Number(card.dataset.viewTimer));delete card.dataset.viewTimer;
   }
  }
 },{threshold:[0,0.6,0.8]});
 cards.forEach(card=>cardViewObserver.observe(card));
}

function projectStatusLabel(status){return ({soon:'بزودی',active:'فعال',inactive:'غیرفعال'}[status]||status)}
function projectCategoryLabel(category){return category==='bot'?'ربات':'سایت'}
function safeHttpUrl(value){try{const u=new URL(String(value||''));return ['http:','https:'].includes(u.protocol)?u.href:''}catch{return ''}}
async function loadProjects(limit=100,includeHidden=false){
 let query=db.from('dk_projects').select('id,title,description,cover_url,project_url,status,sort_order,is_visible,created_at,updated_at,category,version').order('created_at',{ascending:false}).limit(limit);
 if(!includeHidden)query=query.eq('is_visible',true);
 const result=await query;if(result.error)throw result.error;
 const projects=result.data||[],ids=projects.map(x=>x.id);let updates=[];
 if(ids.length){const u=await db.from('dk_project_updates').select('id,project_id,version,description,content_format,created_at').in('project_id',ids).order('created_at',{ascending:false});if(u.error)throw u.error;updates=u.data||[]}
 const latest={};for(const item of updates)if(!latest[item.project_id])latest[item.project_id]=item;
 return {projects,updates,latest};
}
function projectCard(project,latest,stats={}){
 const cover=safeHttpUrl(project.cover_url);
 const last=latest?'<div class="project-last-update"><span>آخرین آپدیت</span><strong>ورژن '+esc(latest.version)+'</strong><time>'+date(latest.created_at)+'</time></div>':'<div class="project-last-update"><span>آخرین آپدیت</span><strong>ورژن '+esc(project.version||'1.0.0')+'</strong><time>هنوز آپدیتی ثبت نشده</time></div>';
 return '<article class="project-card" data-content-card data-content-type="project" data-content-id="'+project.id+'">'+(cover?'<img class="project-cover" src="'+esc(cover)+'" alt="'+esc(project.title)+'" loading="lazy">':'<div class="project-cover project-cover-placeholder"><span>DK</span><small>'+projectCategoryLabel(project.category)+'</small></div>')+'<div class="project-content"><div class="project-badges"><span class="project-pill category">'+projectCategoryLabel(project.category)+'</span><span class="project-pill status-'+esc(project.status)+'">'+projectStatusLabel(project.status)+'</span></div><h3>'+esc(project.title)+'</h3><div class="project-description rich-content">'+renderRichText(project.description||'توضیحی برای این پروژه ثبت نشده است.')+'</div><div class="project-version">ورژن فعلی: <b>'+esc(project.version||'1.0.0')+'</b></div>'+last+link('/projects/'+project.id,'مشاهده پروژه و تاریخچه آپدیت‌ها ←','project-read')+engagementBar('project',project.id,stats)+'</div></article>';
}
function updateBody(update){
 if(update.content_format==='code')return '<pre class="rich-code"><code>'+esc(update.description||'')+'</code></pre>';
 if(update.content_format==='quote')return '<blockquote class="rich-quote">'+renderInline(update.description||'')+'</blockquote>';
 return renderRichText(update.description||'');
}
async function renderProjects(){
 const {projects,latest}=await loadProjects(100);
 const stats=await loadEngagement('project',projects.map(p=>p.id));
 return shellTitle('پروژه‌های استودیو','محصولات و پروژه‌های رسمی DarkKnight Studio؛ همراه با وضعیت و تاریخچه به‌روزرسانی‌ها.','OUR PROJECTS')+'<div class="projects-grid">'+(projects.length?projects.map(p=>projectCard(p,latest[p.id],stats[p.id])).join(''):empty('هنوز پروژه‌ای برای نمایش منتشر نشده است.'))+'</div>';
}
async function renderProjectDetail(id){
 const r=await db.from('dk_projects').select('*').eq('id',id).eq('is_visible',true).maybeSingle();
 if(r.error||!r.data)return shellTitle('پروژه پیدا نشد','این پروژه وجود ندارد یا در حال حاضر منتشر نیست.','404')+link('/projects','بازگشت به پروژه‌ها','btn');
 const project=r.data,u=await db.from('dk_project_updates').select('id,project_id,version,description,content_format,created_at').eq('project_id',id).order('created_at',{ascending:false});
 if(u.error)throw u.error;
 const cover=safeHttpUrl(project.cover_url),url=safeHttpUrl(project.project_url),stats=await recordContentView('project',id);
 return '<div class="breadcrumb">'+link('/','خانه')+' / '+link('/projects','پروژه‌ها')+' / '+esc(project.title)+'</div><section class="project-detail">'+(cover?'<img class="project-detail-cover" src="'+esc(cover)+'" alt="'+esc(project.title)+'">':'')+'<div class="project-detail-head"><div class="project-badges"><span class="project-pill category">'+projectCategoryLabel(project.category)+'</span><span class="project-pill status-'+esc(project.status)+'">'+projectStatusLabel(project.status)+'</span></div><h1>'+esc(project.title)+'</h1><p class="project-version">ورژن فعلی: <b>'+esc(project.version||'1.0.0')+'</b></p></div>'+engagementBar('project',id,stats,'detail')+'<div class="project-detail-description rich-content">'+renderRichText(project.description||'توضیحی ثبت نشده است.')+'</div>'+(url?'<a class="btn btn-primary" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">مشاهده پروژه ↗</a>':'')+'</section><section class="section-block"><div class="section-title"><div><h2>تاریخچه به‌روزرسانی‌ها</h2><p>تمام نسخه‌ها و تغییراتی که برای این پروژه ثبت شده‌اند.</p></div></div><div class="project-history">'+(u.data?.length?u.data.map(x=>'<article class="project-update"><div class="project-update-head"><strong>ورژن '+esc(x.version)+'</strong><time>'+date(x.created_at)+'</time></div><div class="project-update-body rich-content">'+updateBody(x)+'</div></article>').join(''):empty('هنوز به‌روزرسانی‌ای برای این پروژه ثبت نشده است.'))+'</div></section><div class="actions" style="margin-top:25px">'+link('/projects','← بازگشت به همه پروژه‌ها','btn')+'</div>';
}
async function renderHome(){const [items,projectData]=await Promise.all([loadNews(3),loadProjects(1)]);const latestProject=projectData.projects[0];const [newsStats,projectStats]=await Promise.all([loadEngagement('news',items.map(n=>n.id)),loadEngagement('project',latestProject?[latestProject.id]:[])]);return '<section class="hero"><div class="hero-label"><span class="status-dot"></span> INDEPENDENT DIGITAL STUDIO</div><h1>DarkKnight <span>Studio</span></h1><p>ایده‌ها را به تجربه‌های دیجیتال تبدیل می‌کنیم.</p><div class="actions">'+link('/projects','مشاهده پروژه‌ها','btn btn-primary')+link('/news','مشاهده اخبار','btn')+link('/ticket/create','ارتباط با پشتیبانی','btn')+'</div></section>'+(latestProject?'<section class="section-block"><div class="section-title"><div><h2>تازه‌ترین پروژه</h2><p>آخرین پروژه‌ای که مالک استودیو منتشر کرده است.</p></div>'+link('/projects','همه پروژه‌ها ←','text-link')+'</div><div class="projects-grid">'+projectCard(latestProject,projectData.latest[latestProject.id],projectStats[latestProject.id])+'</div></section>':'<section class="section-block"><div class="section-title"><div><h2>پروژه‌های استودیو</h2><p>پروژه‌ها و محصولات رسمی دارکنایت</p></div>'+link('/projects','مشاهده پروژه‌ها ←','text-link')+'</div>'+empty('هنوز پروژه‌ای منتشر نشده است.')+'</section>')+'<section class="section-block"><div class="section-title"><div><h2>تازه‌ترین اخبار</h2><p>آخرین اطلاعیه‌ها و اتفاقات رسمی دارکنایت</p></div>'+link('/news','همه اخبار ←','text-link')+'</div><div class="news-grid">'+(items.length?items.map(n=>newsCard(n,newsStats[n.id])).join(''):empty('هنوز خبری منتشر نشده است.'))+'</div></section><section class="section-block"><div class="section-title"><div><h2>ارتباط با استودیو</h2><p>برای پشتیبانی یا ارسال پیشنهاد با ما در ارتباط باش.</p></div></div><div class="actions">'+link('/ticket','پیگیری تیکت‌ها','btn')+link('/ticket/create','ثبت تیکت جدید','btn btn-primary')+'</div></section>'}
async function renderNews(){const items=await loadNews(100);const stats=await loadEngagement('news',items.map(n=>n.id));return shellTitle('اخبار استودیو','تمام خبرها و اطلاعیه‌های رسمی DarkKnight Studio.','NEWSROOM')+'<div class="news-grid">'+(items.length?items.map(n=>newsCard(n,stats[n.id])).join(''):empty('هنوز خبری منتشر نشده است.'))+'</div>'}
async function renderArticle(slug){let r=await db.from('dk_news').select('*').eq('slug',slug).eq('is_published',true).maybeSingle();if(!r.data&&/^[0-9a-f-]{36}$/i.test(slug))r=await db.from('dk_news').select('*').eq('id',slug).eq('is_published',true).maybeSingle();if(r.error||!r.data)return shellTitle('خبر پیدا نشد','این خبر وجود ندارد یا دیگر منتشر نیست.','404')+link('/news','بازگشت به اخبار','btn');const n=r.data,stats=await recordContentView('news',n.id);return '<div class="article">'+ '<div class="breadcrumb">'+link('/','خانه')+' / '+link('/news','اخبار')+' / '+esc(n.title)+'</div><span class="eyebrow">DARKKNIGHT / NEWS</span><h1>'+esc(n.title)+'</h1><p class="form-hint">'+date(n.published_at||n.created_at)+'</p>'+engagementBar('news',n.id,stats,'detail')+(n.cover_url?'<img class="article-cover" src="'+esc(n.cover_url)+'" alt="'+esc(n.title)+'">':'')+'<div class="article-body rich-content">'+renderRichText(n.body||n.excerpt)+'</div><div style="margin-top:35px">'+link('/news','← بازگشت به همه اخبار','btn')+'</div></div>'}
async function requireAuth(){await authReadyPromise;if(user)return true;authReturnTo=pathNow();history.replaceState({},'',routeUrl('/auth'));return false}
async function renderAuth(){if(user)return renderProfile();return shellTitle('ورود یا ساخت حساب','برای ثبت تیکت و مدیریت پروفایل وارد حساب شو.','ACCOUNT')+'<section class="form-card"><form id="auth-form" data-mode="login" class="form-grid"><div class="field"><label>نام کاربری</label><input id="auth-username" required minlength="3" maxlength="24" pattern="[A-Za-z0-9_]+" autocomplete="username" placeholder="نام کاربری انگلیسی"></div><div class="field"><label>رمز عبور</label><input id="auth-password" type="password" required minlength="8" maxlength="128" autocomplete="current-password"></div><button class="btn btn-primary" id="auth-submit">ورود</button><button type="button" class="text-link" id="auth-switch">حساب نداری؟ ساخت حساب</button><p class="form-hint">نام کاربری باید ۳ تا ۲۴ حرف انگلیسی، عدد یا زیرخط باشد.</p></form></section>'}
async function usernameAuth(action,username,password){
 const response=await fetch(SUPABASE_URL+'/functions/v1/auth-username',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json','apikey':SUPABASE_KEY},body:JSON.stringify({action,username,password})});
 let data={};try{data=await response.json()}catch{}
 const messages={
  username_taken:'این نام کاربری قبلاً ثبت شده است.',
  invalid_credentials:'نام کاربری یا رمز عبور اشتباه است.',
  rate_limited:'تعداد تلاش‌ها زیاد است؛ کمی بعد دوباره امتحان کن.',
  invalid_input:'نام کاربری یا رمز عبور معتبر نیست.',
  signup_failed:'ساخت حساب انجام نشد؛ دوباره تلاش کن.',
  temporarily_unavailable:'سرویس ورود موقتاً در دسترس نیست.',
  server_misconfigured:'تنظیمات سرویس ورود مشکل دارد؛ به مالک اطلاع بده.',
  profile_setup_failed:'پروفایل حساب ساخته نشد؛ دوباره تلاش کن.'
 };
 if(!response.ok)throw new Error(messages[data.error]||'ورود یا ثبت‌نام ناموفق بود.');
 if(!data.access_token||!data.refresh_token)throw new Error('پاسخ سرویس ورود ناقص بود؛ دوباره تلاش کن.');
 const {data:sessionData,error}=await db.auth.setSession({access_token:data.access_token,refresh_token:data.refresh_token});
 if(error)throw new Error('ساخت نشست کاربری ناموفق بود؛ دوباره تلاش کن.');
 if(!sessionData?.session)throw new Error('نشست کاربری ایجاد نشد؛ دوباره تلاش کن.');
}
async function renderProfile(){if(!await requireAuth())return renderAuth();const r=await db.from('dk_profiles').select('username,display_name,created_at').eq('id',user.id).maybeSingle();const p=r.data||{};return shellTitle('پروفایل من','اطلاعات حساب کاربری و دسترسی‌هایت.','PROFILE')+'<div class="profile-card"><div class="avatar">'+esc((p.display_name||p.username||'U').slice(0,1).toUpperCase())+'</div><div><h2>'+esc(p.display_name||p.username||'کاربر')+'</h2><p>@'+esc(p.username||'')+' · '+(admin?'مالک سایت':'کاربر')+'</p></div></div><section class="form-card" style="margin-top:15px"><form id="profile-form" class="form-grid"><div class="field"><label>نام نمایشی</label><input id="profile-name" maxlength="60" value="'+esc(p.display_name||'')+'"></div><button class="btn btn-primary">ذخیره تغییرات</button></form><button class="btn btn-danger" id="logout" style="margin-top:12px">خروج از حساب</button></section>'}
async function renderTickets(){if(!await requireAuth())return renderAuth();const r=await db.from('dk_tickets').select('id,subject,category,status,created_at,updated_at').order('updated_at',{ascending:false}).limit(50);return shellTitle('تیکت‌های من','درخواست‌های پشتیبانی و پاسخ‌های تیم را از اینجا پیگیری کن.','SUPPORT CENTER')+'<div class="actions" style="margin-bottom:17px">'+link('/ticket/create','+ ثبت تیکت جدید','btn btn-primary')+'</div><div class="ticket-list">'+(r.error?empty('دریافت تیکت‌ها ناموفق بود.'):r.data?.length?r.data.map(t=>'<a class="ticket-card" data-link="/ticket/'+t.id+'" href="'+routeUrl('/ticket/'+t.id)+'"><div><h3>'+esc(t.subject)+'</h3><p>'+esc(t.category)+' · '+date(t.created_at)+'</p></div><span class="status-pill">'+({open:'باز',answered:'پاسخ داده شده',closed:'بسته'}[t.status]||t.status)+'</span></a>').join(''):empty('هنوز تیکتی ثبت نکرده‌ای.'))+'</div>'}
async function renderCreateTicket(){if(!await requireAuth())return renderAuth();return shellTitle('ثبت تیکت جدید','موضوع را مشخص کن و پیام خودت را برای تیم پشتیبانی بفرست.','NEW SUPPORT TICKET')+'<section class="form-card"><form id="ticket-form" class="form-grid"><div class="field"><label>دسته‌بندی</label><select id="ticket-category"><option value="support">پشتیبانی عمومی</option><option value="report">گزارش مشکل</option><option value="suggestion">پیشنهاد</option><option value="business">همکاری</option><option value="other">سایر</option></select></div><div class="field"><label>موضوع</label><input id="ticket-subject" minlength="3" maxlength="120" required></div><div class="field"><label>متن پیام</label><textarea id="ticket-body" minlength="5" maxlength="5000" required></textarea></div><button class="btn btn-primary">ارسال تیکت</button></form></section>'}
async function renderTicketDetail(id){if(!await requireAuth())return renderAuth();const r=await db.from('dk_tickets').select('*').eq('id',id).maybeSingle();if(r.error||!r.data)return shellTitle('تیکت پیدا نشد','این تیکت در دسترس نیست.','404')+link('/ticket','بازگشت به تیکت‌ها','btn');const t=r.data,m=await db.from('dk_ticket_messages').select('id,author_id,body,created_at').eq('ticket_id',id).order('created_at');return '<div class="breadcrumb">'+link('/ticket','تیکت‌های من')+' / '+esc(t.subject)+'</div>'+shellTitle(t.subject,'وضعیت: '+({open:'باز',answered:'پاسخ داده شده',closed:'بسته'}[t.status]||t.status),'TICKET')+'<div class="message-list">'+(m.data||[]).map(x=>'<div class="message rich-content '+(x.author_id===user.id?'mine':'')+'">'+renderRichText(x.body)+'<small>'+(x.author_id===user.id?'شما':'پشتیبانی')+' · '+date(x.created_at)+'</small></div>').join('')+'</div>'+(t.status!=='closed'?'<section class="form-card"><form id="reply-form" class="form-grid"><div class="field"><label>پاسخ شما</label><textarea id="reply-body" required maxlength="5000"></textarea></div><button class="btn btn-primary">ارسال پاسخ</button></form></section>':'<p class="form-hint">این تیکت بسته شده است.</p>')}
async function renderOwner(){if(!admin)return shellTitle('دسترسی محدود است','این بخش فقط برای مالک سایت در دسترس است.','403')+link('/','بازگشت به خانه','btn');const p=pathNow(),tab=p.split('/')[2]||'dashboard';const nav=[['dashboard','داشبورد','/owner'],['news','مدیریت اخبار','/owner/news'],['projects','مدیریت پروژه‌ها','/owner/projects'],['announcements','اطلاعیه همگانی','/owner/announcements'],['ads','تبلیغات','/owner/ads'],['maintenance','حالت تعمیرات','/owner/maintenance'],['tickets','تیکت‌ها','/owner/tickets'],['guide','راهنمای نگارش','/owner/guide']];let content='';
if(tab==='dashboard'){const [n,t,u]=await Promise.all([db.from('dk_news').select('id',{count:'exact',head:true}),db.from('dk_tickets').select('id',{count:'exact',head:true}),db.from('dk_profiles').select('id',{count:'exact',head:true})]);content='<div class="stats-grid"><div class="stat"><b>'+((n.count)||0)+'</b><span>اخبار</span></div><div class="stat"><b>'+((t.count)||0)+'</b><span>تیکت‌ها</span></div><div class="stat"><b>'+((u.count)||0)+'</b><span>حساب‌ها</span></div></div><div class="owner-card"><h2>مدیریت سریع</h2><div class="actions">'+link('/owner/news','مدیریت اخبار','btn')+link('/owner/projects','مدیریت پروژه‌ها','btn')+link('/owner/announcements','ارسال اطلاعیه','btn')+link('/owner/ads','مدیریت تبلیغات','btn')+link('/owner/maintenance','حالت تعمیرات','btn')+link('/owner/tickets','مدیریت تیکت‌ها','btn')+link('/owner/guide','راهنمای نگارش','btn')+'</div></div>'}
if(tab==='news'){const r=await db.from('dk_news').select('*').order('created_at',{ascending:false}).limit(60);content='<div class="owner-card"><h2>انتشار خبر جدید</h2><form id="owner-news-form" class="form-grid"><div class="field"><label>عنوان خبر</label><input id="n-title" maxlength="160" required></div><div class="field"><label>خلاصه خبر</label><textarea id="n-excerpt" rows="2" maxlength="500"></textarea></div><div class="field"><label>متن کامل خبر</label><textarea id="n-body" rows="9" required></textarea><span class="form-hint">از لینک، بولد، ایتالیک، رنگ، نقل‌قول، فهرست، کد و جدول پشتیبانی می‌شود. <a class="text-link" href="'+routeUrl('/owner/guide')+'" data-link="/owner/guide">مشاهده راهنمای کامل ←</a></span></div><div class="field"><label>تصویر خبر</label><input id="n-image" type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif"><span class="form-hint">حداکثر 10 مگابایت؛ JPG، PNG، WEBP، GIF یا AVIF.</span></div><label class="toggle-row"><span><strong>انتشار فوری</strong><p>در صورت خاموش بودن، خبر به‌صورت پیش‌نویس ذخیره می‌شود.</p></span><input id="n-published" class="switch" type="checkbox" checked></label><button class="btn btn-primary">انتشار خبر</button></form></div><div class="owner-card"><h2>خبرهای ثبت‌شده</h2>'+(r.data||[]).map(x=>'<div class="owner-news-row"><div><strong>'+esc(x.title)+'</strong><small>'+(x.is_published?'منتشر شده':'پیش‌نویس')+' · '+date(x.created_at)+'</small></div><div class="row-actions"><button class="btn" data-toggle-news="'+x.id+'" data-published="'+x.is_published+'">'+(x.is_published?'پیش‌نویس':'انتشار')+'</button><button class="btn btn-danger" data-delete-news="'+x.id+'">حذف</button></div></div>').join('')+'</div>'}

if(tab==='projects'){
 const result=await loadProjects(100,true);
 content='<div class="owner-card"><h2>ثبت پروژه جدید</h2><form id="owner-project-form" class="form-grid"><div class="field"><label>نام پروژه</label><input id="p-title" maxlength="140" required placeholder="مثلاً DarkKnight Website"></div><div class="field"><label>دسته‌بندی پروژه</label><select id="p-category"><option value="website">سایت</option><option value="bot">ربات</option></select></div><div class="field"><label>وضعیت پروژه</label><select id="p-status"><option value="soon">بزودی</option><option value="active" selected>فعال</option><option value="inactive">غیرفعال</option></select></div><div class="field"><label>ورژن فعلی</label><input id="p-version" maxlength="40" required value="1.0.0" placeholder="1.0.0"></div><div class="field"><label>توضیحات پروژه</label><textarea id="p-description" rows="5" maxlength="8000" required placeholder="توضیح کامل پروژه..."></textarea></div><div class="field"><label>لینک پروژه (اختیاری)</label><input id="p-url" type="url" maxlength="500" placeholder="https://example.com"></div><div class="field"><label>تصویر پروژه</label><input id="p-image" type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif"><span class="form-hint">برای هر پروژه فقط یک تصویر شاخص؛ حداکثر ۱۰ مگابایت، JPG، PNG، WEBP، GIF یا AVIF.</span></div><button class="btn btn-primary">ثبت پروژه</button></form></div><div class="owner-card"><h2>پروژه‌های ثبت‌شده</h2>'+(result.projects.length?result.projects.map(x=>'<div class="project-manage"><div class="project-manage-head"><div><strong>'+esc(x.title)+'</strong><small>'+projectCategoryLabel(x.category)+' · ورژن '+esc(x.version)+' · '+(x.is_visible?'نمایش عمومی':'مخفی')+'</small></div><div class="row-actions"><select data-project-status="'+x.id+'" aria-label="وضعیت پروژه"><option value="soon" '+(x.status==='soon'?'selected':'')+'>بزودی</option><option value="active" '+(x.status==='active'?'selected':'')+'>فعال</option><option value="inactive" '+(x.status==='inactive'?'selected':'')+'>غیرفعال</option></select><button class="btn" data-toggle-project="'+x.id+'" data-visible="'+x.is_visible+'">'+(x.is_visible?'مخفی‌کردن':'نمایش')+'</button><button class="btn btn-danger" data-delete-project="'+x.id+'">حذف</button></div></div><form class="project-update-form" data-project-update="'+x.id+'"><strong>ثبت آپدیت جدید</strong><div class="project-update-fields"><div class="field"><label>ورژن جدید</label><input name="version" maxlength="40" required placeholder="مثلاً 1.1.0"></div><div class="field"><label>قالب توضیحات</label><select name="format"><option value="plain">متن معمولی</option><option value="markdown">قالب‌بندی متن</option><option value="list">فهرست</option><option value="quote">نقل‌قول</option><option value="code">کد</option></select></div></div><div class="field"><label>توضیحات تغییرات</label><textarea name="description" rows="3" maxlength="8000" required placeholder="چه چیزهایی در این نسخه تغییر کرده؟"></textarea></div><button class="btn btn-primary">ثبت آپدیت</button></form></div>').join(''):empty('هنوز پروژه‌ای ثبت نشده است.'))+'</div>';
}
if(tab==='announcements'){content='<div class="owner-card"><h2>اطلاعیه همگانی</h2><form id="notice-form" class="form-grid"><div class="field"><label>متن اطلاعیه</label><textarea id="notice-text" maxlength="500" required>'+esc(settings?.announcement_text||'')+'</textarea></div><div class="field"><label>جهت حرکت متن</label><select id="notice-direction"><option value="rtl" '+(settings?.announcement_direction==='rtl'?'selected':'')+'>راست به چپ</option><option value="ltr" '+(settings?.announcement_direction==='ltr'?'selected':'')+'>چپ به راست</option></select></div><label class="toggle-row"><span><strong>نمایش اطلاعیه برای همه کاربران</strong><p>پس از ذخیره، نوار متحرک بالای سایت نمایش داده می‌شود.</p></span><input id="notice-active" class="switch" type="checkbox" '+(settings?.announcement_active?'checked':'')+'></label><button class="btn btn-primary">ذخیره اطلاعیه</button></form></div>'}
if(tab==='guide'){content='<div class="owner-card"><h2>راهنمای کامل قالب‌بندی متن</h2><p class="guide-intro">این قالب‌ها را می‌توانی در متن کامل خبرها استفاده کنی. خروجی در صفحه خبر به‌صورت امن و با ظاهر هماهنگ با سایت نمایش داده می‌شود.</p><div class="guide-grid"><section class="guide-item"><h3>لینک</h3><code>[عنوان لینک](https://example.com)</code><p>برای ساخت لینک قابل کلیک. فقط نشانی‌های https و http پذیرفته می‌شوند.</p></section><section class="guide-item"><h3>بولد و ایتالیک</h3><code>**متن ضخیم**</code><code>*متن مورب*</code><p>برای برجسته‌کردن کلمه‌ها یا عبارت‌ها.</p></section><section class="guide-item"><h3>رنگ متن</h3><code>{{blue}}آبی{{/blue}}</code><code>{{red}}قرمز{{/red}}</code><code>{{green}}سبز{{/green}}</code><code>{{gold}}طلایی{{/gold}}</code><code>{{gray}}خاکستری{{/gray}}</code><p>عبارت را بین تگ باز و بسته قرار بده.</p></section><section class="guide-item"><h3>نقل‌قول</h3><code>&gt; متن نقل‌قول</code><p>هر خطی که با علامت &gt; شروع شود داخل کادر نقل‌قول قرار می‌گیرد.</p></section><section class="guide-item"><h3>فهرست</h3><code>- مورد اول</code><code>- مورد دوم</code><code>1. مورد شماره‌دار</code><p>برای فهرست نشانه‌دار از خط تیره و برای فهرست شماره‌دار از عدد و نقطه استفاده کن.</p></section><section class="guide-item"><h3>کد کوتاه</h3><code>&#96;متن کد&#96;</code><p>برای نمایش دستور یا عبارت کوتاه با فونت کدنویسی.</p></section><section class="guide-item"><h3>بلوک کد</h3><code>&#96;&#96;&#96;</code><code>print("DarkKnight")</code><code>&#96;&#96;&#96;</code><p>متن بین سه بک‌تیک در کادر کد نمایش داده می‌شود.</p></section><section class="guide-item"><h3>جدول خاکستری</h3><code>| نام | وضعیت |</code><code>| --- | --- |</code><code>| سایت | فعال |</code><p>ردیف اول عنوان ستون‌ها و خط دوم جداکننده است.</p></section><section class="guide-item"><h3>عنوان و جداکننده</h3><code># عنوان بزرگ</code><code>## عنوان متوسط</code><code>### عنوان کوچک</code><code>---</code><p>برای مرتب‌کردن بخش‌های متن.</p></section><section class="guide-item"><h3>خط‌خورده</h3><code>~~متن حذف‌شده~~</code><p>برای نمایش متن خط‌خورده.</p></section></div></div><div class="owner-card"><h2>نمونه ترکیبی</h2><div class="guide-preview rich-content"><h2>به‌روزرسانی DarkKnight</h2><p>این یک متن <strong>بولد</strong> و <em>ایتالیک</em> با <span class="rich-color-blue">رنگ آبی</span> است و <a href="https://example.com" target="_blank" rel="noopener">یک لینک نمونه</a> دارد.</p><blockquote class="rich-quote">این یک نقل‌قول نمونه است.</blockquote><div class="rich-table-wrap"><table class="rich-table"><thead><tr><th>بخش</th><th>وضعیت</th></tr></thead><tbody><tr><td>وب‌سایت</td><td>فعال</td></tr><tr><td>ربات</td><td>به‌زودی</td></tr></tbody></table></div></div></div>'}
if(tab==='ads'){const clicks=await db.from('dk_ad_clicks').select('id',{count:'exact',head:true});content='<div class="owner-card"><h2>مدیریت تبلیغات</h2><p class="form-hint">این پیام هنگام ورود کاربران به سایت نمایش داده می‌شود و تا زمان بستن دستی باقی می‌ماند.</p><div class="stats-grid"><div class="stat"><b>'+((clicks.count)||0)+'</b><span>کلیک روی دکمه تبلیغ</span></div></div><form id="ad-form" class="form-grid"><div class="field"><label>متن تبلیغ (حداکثر ۳۰ کاراکتر)</label><input id="ad-text" maxlength="30" required value="'+esc(settings?.ad_text||'')+'" placeholder="مثلاً نسخه جدید منتشر شد"></div><div class="field"><label>متن دکمه (حداکثر ۳۰ کاراکتر)</label><input id="ad-button" maxlength="30" required value="'+esc(settings?.ad_button_text||'')+'" placeholder="مشاهده جزئیات"></div><div class="field"><label>لینک مقصد</label><input id="ad-url" type="url" maxlength="1000" required value="'+esc(settings?.ad_url||'')+'" placeholder="https://example.com"><span class="form-hint">فقط لینک‌های http و https پذیرفته می‌شوند.</span></div><label class="toggle-row"><span><strong>فعال‌سازی تبلیغ</strong><p>با خاموش‌کردن این گزینه، تبلیغ برای کاربران نمایش داده نمی‌شود.</p></span><input id="ad-active" class="switch" type="checkbox" '+(settings?.ad_active?'checked':'')+'></label><button class="btn btn-primary">ذخیره تبلیغ</button></form></div>'}
if(tab==='maintenance'){content='<div class="owner-card"><h2>حالت تعمیرات</h2><form id="maintenance-form" class="form-grid"><label class="toggle-row"><span><strong>فعال‌سازی حالت تعمیرات</strong><p>کاربران عادی پیام تعمیرات را می‌بینند؛ مالک همچنان به پنل دسترسی دارد.</p></span><input id="maintenance-active" class="switch" type="checkbox" '+(settings?.maintenance_enabled?'checked':'')+'></label><div class="field"><label>پیام نمایش داده‌شده به کاربران</label><textarea id="maintenance-message" maxlength="500">'+esc(settings?.maintenance_message||'سایت در حال به‌روزرسانی است. لطفاً بعداً دوباره مراجعه کنید.')+'</textarea></div><button class="btn btn-primary">ذخیره وضعیت</button></form></div>'}
if(tab==='tickets'){const r=await db.from('dk_tickets').select('id,user_id,subject,category,status,created_at').order('updated_at',{ascending:false}).limit(100);content='<div class="owner-card"><h2>درخواست‌های پشتیبانی</h2>'+(r.data||[]).map(t=>'<div class="owner-news-row"><div><strong>'+esc(t.subject)+'</strong><small>'+esc(t.category)+' · '+esc(t.status)+' · '+date(t.created_at)+'</small><small>شناسه فرستنده: <code dir="ltr">'+esc(t.user_id||'نامشخص')+'</code></small></div><div class="row-actions"><a class="btn" href="'+routeUrl('/ticket/'+t.id)+'" data-link="/ticket/'+t.id+'">مشاهده</a><select data-ticket-status="'+t.id+'"><option value="open" '+(t.status==='open'?'selected':'')+'>باز</option><option value="answered" '+(t.status==='answered'?'selected':'')+'>پاسخ داده شده</option><option value="closed" '+(t.status==='closed'?'selected':'')+'>بسته</option></select></div></div>').join('')+'</div>'}
return shellTitle('پنل مالک','کنترل و مدیریت بخش‌های مختلف دارک‌نایت.','OWNER CONTROL PANEL')+'<div class="owner-layout"><nav class="owner-nav">'+nav.map(x=>link(x[2],x[1],(tab===x[0]?'active':''))).join('')+'</nav><div class="owner-content">'+content+'</div></div>'}
async function getSettings(){const r=await db.from('dk_site_settings').select('*').eq('id',true).maybeSingle();settings=r.data||{maintenance_enabled:false,announcement_active:false,ad_active:false,ad_text:'',ad_button_text:'',ad_url:''};if(r.error)console.warn('settings',r.error)}
function drawAnnouncement(){
 const host=$('#announcement-host');
 const active=!!(settings?.announcement_active&&settings?.announcement_text);
 const signature=JSON.stringify([active,settings?.announcement_text||'',settings?.announcement_direction||'rtl']);
 if(host.dataset.noticeSignature===signature)return;
 const firstPageDraw=host.dataset.noticeInitialized!=='1';
 host.dataset.noticeInitialized='1';
 host.dataset.noticeSignature=signature;
 if(!active){host.innerHTML='';return}
 const txt=renderInline(settings.announcement_text);
 host.innerHTML='<div class="notice-banner '+(settings.announcement_direction==='ltr'?'ltr':'')+(firstPageDraw?' initial-enter':'')+'"><strong class="notice-label">توجه: اطلاعیه از طرف مالک</strong><div class="notice-track"><span>'+txt+'</span><span>'+txt+'</span><span>'+txt+'</span><span>'+txt+'</span></div></div>';
 const track=host.querySelector('.notice-track');
 if(track){
  const distance=track.scrollWidth/2;
  const duration=Math.max(8,distance/45);
  track.style.setProperty('--notice-duration',duration+'s');
 }
}
let adShown=false;
function drawAdvertisement(){
 const host=$('#ad-host');
 if(!host||adShown||!settings?.ad_active||!settings?.ad_text||!settings?.ad_button_text||!/^https?:\/\//i.test(settings?.ad_url||''))return;
 adShown=true;
 host.innerHTML='<aside class="dk-ad-promo" role="dialog" aria-label="تبلیغ"><button class="dk-ad-close" type="button" aria-label="بستن">×</button><span class="dk-ad-mark" aria-hidden="true">DK</span><div class="dk-ad-copy"><strong>'+esc(settings.ad_text)+'</strong><small>پیشنهاد ویژه از DarkKnight Studio</small></div><button class="dk-ad-action" type="button">'+esc(settings.ad_button_text)+'</button></aside>';
 const card=host.querySelector('.dk-ad-promo');
 card.querySelector('.dk-ad-close').addEventListener('click',()=>{card.classList.remove('is-visible');setTimeout(()=>{host.innerHTML=''},260)});
 card.querySelector('.dk-ad-action').addEventListener('click',async buttonEvent=>{
  const button=buttonEvent.currentTarget, destination=settings.ad_url;
  button.disabled=true;
  try{const tracked=await db.from('dk_ad_clicks').insert({});if(tracked.error)console.warn('ad click tracking',tracked.error)}
  finally{window.location.assign(destination)}
 });
 void card.offsetWidth;requestAnimationFrame(()=>requestAnimationFrame(()=>card.classList.add('is-visible')));
}
function drawMaintenance(){const host=$('#maintenance-host');if(!settings?.maintenance_enabled||admin){host.innerHTML='';return}host.innerHTML='<div class="maintenance"><div class="maintenance-card"><span class="eyebrow">DARKKNIGHT STUDIO</span><h2>در حال تعمیرات</h2><p>'+esc(settings?.maintenance_message||'سایت در حال به‌روزرسانی است. لطفاً بعداً مراجعه کنید.')+'</p></div></div>'}
async function refreshAuth(){const r=await db.auth.getSession();user=r.data.session?.user||null;admin=false;if(user){const a=await db.from('dk_site_admins').select('user_id').eq('user_id',user.id).maybeSingle();admin=!!a.data}$('#account-link').textContent=user?'حساب من':'ورود';$('#account-link').href=routeUrl(user?'/profile':'/auth');$('#owner-menu-link').hidden=!admin;getSettings().then(()=>{drawAnnouncement();drawAdvertisement();drawMaintenance()}).catch(err=>console.warn('settings init',err))}
function bindPage(){observeScrollReveal();observeContentCards();const authForm=$('#auth-form');if(authForm){
 const currentMode=()=>authForm.dataset.mode==='signup'?'signup':'login';
 const switchButton=$('#auth-switch');
 switchButton.onclick=()=>{
  const next=currentMode()==='login'?'signup':'login';
  authForm.dataset.mode=next;
  $('#auth-submit').textContent=next==='login'?'ورود':'ساخت حساب';
  switchButton.textContent=next==='login'?'حساب نداری؟ ساخت حساب':'حساب داری؟ ورود';
  $('#auth-password').autocomplete=next==='login'?'current-password':'new-password';
 };
 authForm.onsubmit=async e=>{
  e.preventDefault();
  const action=currentMode(),button=$('#auth-submit'),originalText=button.textContent;
  button.disabled=true;button.textContent=action==='login'?'در حال ورود…':'در حال ساخت حساب…';
  try{
   const username=$('#auth-username').value.trim().toLowerCase();
   const password=$('#auth-password').value;
   await usernameAuth(action,username,password);
   $('#auth-password').value='';
   await refreshAuth();
   toast(action==='signup'?(admin?'حساب ساخته شد و دسترسی مالک فعال شد.':'حساب ساخته شد.'):'ورود موفق بود.');
   const next=authReturnTo||'/profile';authReturnTo='/profile';go(next);
  }catch(err){toast('عملیات ناموفق بود',err.message,'error')}
  finally{button.disabled=false;button.textContent=originalText}
 };
}
const tf=$('#ticket-form');if(tf)tf.onsubmit=async e=>{e.preventDefault();const r=await db.from('dk_tickets').insert({user_id:user.id,subject:$('#ticket-subject').value.trim(),category:$('#ticket-category').value}).select('id').single();if(r.error){toast('ثبت تیکت ناموفق بود',r.error.message,'error');return}const m=await db.from('dk_ticket_messages').insert({ticket_id:r.data.id,author_id:user.id,body:$('#ticket-body').value.trim()});if(m.error){toast('تیکت ایجاد شد اما پیام ثبت نشد',m.error.message,'error');return}toast('تیکت با موفقیت ثبت شد');go('/ticket')}
const rf=$('#reply-form');if(rf)rf.onsubmit=async e=>{e.preventDefault();const id=pathNow().split('/')[2];const r=await db.from('dk_ticket_messages').insert({ticket_id:id,author_id:user.id,body:$('#reply-body').value.trim()});if(r.error){toast('ارسال پاسخ ناموفق بود',r.error.message,'error');return}await db.from('dk_tickets').update({updated_at:new Date().toISOString()}).eq('id',id);toast('پاسخ ارسال شد');render()}
const pf=$('#profile-form');if(pf)pf.onsubmit=async e=>{e.preventDefault();const r=await db.from('dk_profiles').update({display_name:$('#profile-name').value.trim(),updated_at:new Date().toISOString()}).eq('id',user.id);if(r.error)toast('ذخیره نشد',r.error.message,'error');else toast('پروفایل ذخیره شد')};const logout=$('#logout');if(logout)logout.onclick=async()=>{logout.disabled=true;const {error}=await db.auth.signOut();if(error){toast('خروج ناموفق بود',error.message,'error');logout.disabled=false;return}user=null;admin=false;authReturnTo='/profile';await refreshAuth();go('/')}

const projectForm=$('#owner-project-form');if(projectForm)projectForm.onsubmit=async e=>{e.preventDefault();const button=projectForm.querySelector('button');button.disabled=true;let uploadedPath=null;try{const project={title:$('#p-title').value.trim(),category:$('#p-category').value,status:$('#p-status').value,version:$('#p-version').value.trim(),description:$('#p-description').value.trim(),project_url:$('#p-url').value.trim()||null,cover_url:null,is_visible:true,sort_order:0};if(project.project_url&&!safeHttpUrl(project.project_url))throw new Error('لینک پروژه باید با http یا https شروع شود.');const file=$('#p-image')?.files?.[0];if(file){if(file.size>10*1024*1024)throw new Error('حجم تصویر بیشتر از ۱۰ مگابایت است.');if(!/^image\/(jpeg|png|webp|gif|avif)$/.test(file.type))throw new Error('فرمت تصویر پشتیبانی نمی‌شود.');const ext=(file.name.split('.').pop()||'jpg').toLowerCase().replace(/[^a-z0-9]/g,'')||'jpg';uploadedPath='projects/'+user.id+'/'+crypto.randomUUID()+'.'+ext;const up=await db.storage.from('site-media').upload(uploadedPath,file,{contentType:file.type,upsert:false});if(up.error)throw up.error;project.cover_url=db.storage.from('site-media').getPublicUrl(uploadedPath).data.publicUrl}const r=await db.from('dk_projects').insert(project);if(r.error){if(uploadedPath)await db.storage.from('site-media').remove([uploadedPath]);throw r.error}toast('پروژه ثبت شد');render()}catch(err){toast('ثبت پروژه ناموفق بود',err.message||'خطای ناشناخته','error')}finally{button.disabled=false}};
document.querySelectorAll('[data-project-update]').forEach(form=>form.onsubmit=async e=>{e.preventDefault();const button=form.querySelector('button'),projectId=form.dataset.projectUpdate,version=form.querySelector('[name="version"]').value.trim(),description=form.querySelector('[name="description"]').value.trim(),format=form.querySelector('[name="format"]').value;button.disabled=true;try{const ins=await db.from('dk_project_updates').insert({project_id:projectId,version,description,content_format:format,created_by:user.id}).select('id').single();if(ins.error)throw ins.error;const upd=await db.from('dk_projects').update({version,updated_at:new Date().toISOString()}).eq('id',projectId);if(upd.error){await db.from('dk_project_updates').delete().eq('id',ins.data.id);throw upd.error}toast('آپدیت جدید ثبت شد');render()}catch(err){toast('ثبت آپدیت ناموفق بود',err.message||'خطای ناشناخته','error')}finally{button.disabled=false}});
document.querySelectorAll('[data-project-status]').forEach(select=>select.onchange=async()=>{const r=await db.from('dk_projects').update({status:select.value,updated_at:new Date().toISOString()}).eq('id',select.dataset.projectStatus);if(r.error)toast('تغییر وضعیت ناموفق بود',r.error.message,'error');else toast('وضعیت پروژه به‌روز شد')});
document.querySelectorAll('[data-toggle-project]').forEach(button=>button.onclick=async()=>{const visible=button.dataset.visible!=='true';const r=await db.from('dk_projects').update({is_visible:visible,updated_at:new Date().toISOString()}).eq('id',button.dataset.toggleProject);if(r.error)toast('تغییر نمایش پروژه ناموفق بود',r.error.message,'error');else render()});
document.querySelectorAll('[data-delete-project]').forEach(button=>button.onclick=async()=>{if(!confirm('پروژه و تمام تاریخچه آپدیت‌های آن حذف شود؟'))return;const r=await db.from('dk_projects').delete().eq('id',button.dataset.deleteProject);if(r.error)toast('حذف پروژه ناموفق بود',r.error.message,'error');else{toast('پروژه حذف شد');render()}});
const nf=$('#owner-news-form');if(nf)nf.onsubmit=async e=>{e.preventDefault();const b=nf.querySelector('button[type="submit"]')||nf.querySelector('button');b.disabled=true;try{let cover=null;const file=$('#n-image').files[0];if(file){if(file.size>10*1024*1024)throw new Error('حجم تصویر بیشتر از ۱۰ مگابایت است.');if(!/^image\/(jpeg|png|webp|gif|avif)$/.test(file.type))throw new Error('فرمت تصویر پشتیبانی نمی‌شود.');const ext=file.name.split('.').pop().toLowerCase(),path='news/'+user.id+'/'+crypto.randomUUID()+'.'+ext;const up=await db.storage.from('site-media').upload(path,file,{contentType:file.type,upsert:false});if(up.error)throw up.error;cover=db.storage.from('site-media').getPublicUrl(path).data.publicUrl}const title=$('#n-title').value.trim(),published=$('#n-published').checked,slug=slugify(title)+'-'+Date.now().toString(36);const ins=await db.from('dk_news').insert({title,excerpt:$('#n-excerpt').value.trim(),body:$('#n-body').value.trim(),cover_url:cover,slug,is_published:published,published_at:published?new Date().toISOString():null,created_by:user.id});if(ins.error)throw ins.error;toast('خبر ذخیره شد');render()}catch(err){toast('انتشار خبر ناموفق بود',err.message||'خطای ناشناخته','error')}finally{b.disabled=false}}
document.querySelectorAll('[data-toggle-news]').forEach(b=>b.onclick=async()=>{const published=b.dataset.published!=='true';const r=await db.from('dk_news').update({is_published:published,published_at:published?new Date().toISOString():null}).eq('id',b.dataset.toggleNews);if(r.error)toast('تغییر وضعیت ناموفق بود',r.error.message,'error');else render()});
document.querySelectorAll('[data-delete-news]').forEach(b=>b.onclick=async()=>{if(!confirm('این خبر حذف شود؟'))return;const r=await db.from('dk_news').delete().eq('id',b.dataset.deleteNews);if(r.error)toast('حذف خبر ناموفق بود',r.error.message,'error');else render()});
const nf2=$('#notice-form');if(nf2)nf2.onsubmit=async e=>{e.preventDefault();const r=await db.from('dk_site_settings').update({announcement_text:$('#notice-text').value.trim(),announcement_direction:$('#notice-direction').value,announcement_active:$('#notice-active').checked,updated_at:new Date().toISOString(),updated_by:user.id}).eq('id',true);if(r.error)toast('ذخیره اطلاعیه ناموفق بود',r.error.message,'error');else{await getSettings();drawAnnouncement();toast('اطلاعیه به‌روزرسانی شد')}}
const adf=$('#ad-form');if(adf)adf.onsubmit=async e=>{e.preventDefault();const textValue=$('#ad-text').value.trim(),buttonValue=$('#ad-button').value.trim(),urlValue=$('#ad-url').value.trim();let parsed;try{parsed=new URL(urlValue)}catch{toast('لینک معتبر نیست','آدرس را با http:// یا https:// وارد کن.','error');return}if(textValue.length>30||buttonValue.length>30||!['http:','https:'].includes(parsed.protocol)){toast('اطلاعات تبلیغ معتبر نیست','متن‌ها حداکثر ۳۰ کاراکتر و لینک باید http یا https باشد.','error');return}const save=await db.from('dk_site_settings').update({ad_text:textValue,ad_button_text:buttonValue,ad_url:parsed.href,ad_active:$('#ad-active').checked,updated_at:new Date().toISOString(),updated_by:user.id}).eq('id',true);if(save.error)toast('ذخیره تبلیغ ناموفق بود',save.error.message,'error');else{await getSettings();toast('تنظیمات تبلیغ ذخیره شد');render()}}
const mf=$('#maintenance-form');if(mf)mf.onsubmit=async e=>{e.preventDefault();const r=await db.from('dk_site_settings').update({maintenance_enabled:$('#maintenance-active').checked,maintenance_message:$('#maintenance-message').value.trim(),updated_at:new Date().toISOString(),updated_by:user.id}).eq('id',true);if(r.error)toast('ذخیره وضعیت ناموفق بود',r.error.message,'error');else{await getSettings();drawMaintenance();toast('وضعیت تعمیرات ذخیره شد')}}
document.querySelectorAll('[data-ticket-status]').forEach(s=>s.onchange=async()=>{const r=await db.from('dk_tickets').update({status:s.value,updated_at:new Date().toISOString()}).eq('id',s.dataset.ticketStatus);if(r.error)toast('تغییر وضعیت تیکت ناموفق بود',r.error.message,'error');else toast('وضعیت تیکت تغییر کرد')})
}
async function render(){await authReadyPromise;const p=pathNow();document.title=(p==='/'?'خانه':p.startsWith('/owner')?'پنل مالک':p.startsWith('/projects')?'پروژه‌ها':p.startsWith('/news')?'اخبار':'دارک‌نایت')+' | DarkKnight Studio';document.querySelectorAll('.desktop-nav a').forEach(a=>a.classList.toggle('active',a.dataset.link===(p.startsWith('/news')?'/news':p.startsWith('/projects')?'/projects':p.startsWith('/ticket')?'/ticket':p==='/') ));app.innerHTML='<div class="loading-state"><span class="loader"></span><p>در حال بارگذاری…</p></div>';try{let out;if(p==='/')out=await renderHome();else if(p==='/news')out=await renderNews();else if(p.startsWith('/news/'))out=await renderArticle(p.split('/')[2]);else if(p==='/projects')out=await renderProjects();else if(p.startsWith('/projects/'))out=await renderProjectDetail(p.split('/')[2]);else if(p==='/auth')out=await renderAuth();else if(p==='/profile')out=await renderProfile();else if(p==='/ticket')out=await renderTickets();else if(p==='/ticket/create')out=await renderCreateTicket();else if(p.startsWith('/ticket/'))out=await renderTicketDetail(p.split('/')[2]);else if(p==='/owner'||p.startsWith('/owner/'))out=await renderOwner();else out=shellTitle('صفحه پیدا نشد','آدرسی که وارد کرده‌ای وجود ندارد.','404')+link('/','بازگشت به صفحه اصلی','btn btn-primary');app.innerHTML=out;bindPage()}catch(err){console.error(err);const detail=err?.code==='42501'?'دسترسی خواندن اطلاعات در پایگاه داده تنظیم نشده است. لطفاً تنظیمات دسترسی را بررسی کن.':(err?.message||'ارتباط با سرویس اطلاعات برقرار نشد.');app.innerHTML=shellTitle('خطا در دریافت اطلاعات',detail,'ERROR')+'<button class="btn" id="retry">تلاش دوباره</button>';$('#retry').onclick=render}}
setInterval(async()=>{await getSettings();drawAnnouncement();drawAdvertisement();drawMaintenance()},15000);$('#theme-toggle').onclick=()=>setTheme(document.documentElement.dataset.theme==='dark'?'light':'dark');setTheme(localStorage.getItem('dk-theme')||'dark');$('#year').textContent=new Date().getFullYear();const mobileMenu=$('#mobile-menu');
function setMobileMenu(open){
 mobileMenu.classList.toggle('open',open);
 document.body.classList.toggle('menu-open',open);
 $('#menu-button').setAttribute('aria-expanded',open?'true':'false');
}
$('#menu-button').onclick=()=>setMobileMenu(!mobileMenu.classList.contains('open'));
mobileMenu.addEventListener('click',e=>{if(e.target===mobileMenu||e.target.closest('.mobile-menu-close'))setMobileMenu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape')setMobileMenu(false)});document.addEventListener('click',async e=>{
 const like=e.target.closest('[data-engage="like"]');
 if(like){
  e.preventDefault();if(like.disabled||like.dataset.busy==='1')return;
  const type=like.dataset.contentType,id=like.dataset.contentId,key=type+':'+id;
  const wasLiked=like.getAttribute('aria-pressed')==='true';
  const action=wasLiked?'unlike':'like';
  like.dataset.busy='1';like.disabled=true;
  try{
   if(!user&&action==='like'&&!guestViews.has(key)){
    const viewed=await recordContentView(type,id);
    updateEngagementDisplay(type,id,viewed);
   }
   const response=await db.rpc('dk_engage_content',{p_content_type:type,p_content_id:id,p_action:action});
   if(response.error)throw response.error;
   const row=Array.isArray(response.data)?response.data[0]:response.data;
   if(!user){if(action==='like')guestLikes.add(key);else guestLikes.delete(key)}
   updateEngagementDisplay(type,id,row||{},action==='like');
   toast(action==='like'?'لایک ثبت شد':'لایک برداشته شد',action==='like'?'ممنون از نظرت!':'لایک این محتوا لغو شد.','success');
  }catch(err){
   toast(action==='like'?'ثبت لایک ناموفق بود':'لغو لایک ناموفق بود',err.message||'دوباره تلاش کن.','error');
  }finally{like.dataset.busy='0';like.disabled=false}
  return;
 }
 const a=e.target.closest('[data-link]');if(!a||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();history.pushState({},'',routeUrl(a.getAttribute('data-link')));setMobileMenu(false);render()
});window.addEventListener('popstate',render);
(async()=>{authReadyPromise=refreshAuth().catch(err=>{console.warn('auth init',err);user=null;admin=false});await render();if('serviceWorker'in navigator)navigator.serviceWorker.register(routeUrl('/sw.js')).catch(console.warn)})();

/* Compact app-install invitation: shown once on each website visit. */
let dkInstallPrompt=null;
const dkIsStandalone=()=>window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true||document.referrer.startsWith('android-app://');
const dkInstallCard=document.createElement('aside');
dkInstallCard.className='dk-install-promo';
dkInstallCard.id='dk-install-promo';
dkInstallCard.setAttribute('role','region');
dkInstallCard.setAttribute('aria-label','دریافت نسخه اپلیکیشن');
dkInstallCard.innerHTML='<button class="dk-install-close" type="button" aria-label="بستن">×</button><span class="dk-install-mark" aria-hidden="true">DK</span><div class="dk-install-copy"><strong>نمی‌خوای نسخه اپلیکیشن رو نصب کنی؟</strong><small>دسترسی سریع‌تر به DarkKnight Studio</small><span class="dk-install-status" aria-live="polite"></span></div><div class="dk-install-progress" aria-hidden="true"><span></span></div><button class="dk-install-action" type="button">دریافت نسخه اپلیکیشن</button>';
document.body.appendChild(dkInstallCard);
let dkInstallDismissed=false,dkInstallAutoClose=null,dkInstallExitTimer=null;
const dkDismissInstall=()=>{
 if(dkInstallDismissed)return;
 dkInstallDismissed=true;
 clearTimeout(dkInstallAutoClose);
 dkInstallCard.classList.remove('is-visible');
 dkInstallCard.classList.add('is-exiting');
 clearTimeout(dkInstallExitTimer);
 dkInstallExitTimer=setTimeout(()=>dkInstallCard.classList.add('is-dismissed'),760);
};
if(!dkIsStandalone())setTimeout(()=>{
 if(dkIsStandalone()||dkInstallDismissed)return;
 dkInstallCard.classList.add('is-visible');
 dkInstallAutoClose=setTimeout(dkDismissInstall,7000);
},420);
dkInstallCard.querySelector('.dk-install-close').addEventListener('click',dkDismissInstall);
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();dkInstallPrompt=event;dkInstallCard.querySelector('.dk-install-status').textContent='آماده نصب'});
window.addEventListener('appinstalled',()=>{dkInstallPrompt=null;dkDismissInstall()});
dkInstallCard.querySelector('.dk-install-action').addEventListener('click',async()=>{
 if(dkIsStandalone()){dkDismissInstall();return}
 if(!dkInstallPrompt){dkInstallCard.querySelector('.dk-install-status').textContent='از منوی مرورگر، «افزودن به صفحه اصلی» را انتخاب کن.';return}
 const promptEvent=dkInstallPrompt;dkInstallPrompt=null;
 try{await promptEvent.prompt();const choice=await promptEvent.userChoice;if(choice?.outcome==='accepted')dkDismissInstall();else dkInstallCard.querySelector('.dk-install-status').textContent='هر زمان خواستی دوباره امتحان کن.'}
 catch(error){dkInstallCard.querySelector('.dk-install-status').textContent='فعلاً نصب مستقیم در دسترس نیست.';console.warn('PWA install prompt',error)}
});
})();