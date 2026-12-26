let refresh=()=>{};
const line=a=>el('p',{},(a.actor?.name||'Former user')+' '+a.text+', '+new Date(a.createdAt).toLocaleString());
const go=id=>{location.href='projects.html#'+id};
function tools(id,tasks,people,card,reload){
  refresh=reload;
  const view=el('div'),q=input('q','Search tasks','search',false),pr=select('priority filter',[['','Any priority'],...['urgent','high','medium','low'].map(x=>[x,x])]),who=select('member filter',[['','Anyone'],...people.slice(1)]),st=select('status filter',[['','Any status'],...states]);
  const rank=['urgent','high','medium','low'];
  const draw=()=>{
    const shown=tasks.filter(t=>(t.title+' '+t.description).toLowerCase().includes(q.value.toLowerCase())&&(!pr.value||t.priority===pr.value)&&(!who.value||t.assignee===who.value)&&(!st.value||t.status===st.value)).sort((a,b)=>rank.indexOf(a.priority)-rank.indexOf(b.priority));
    const list=sessionStorage.mode==='list';view.className=list?'list':'board';
    view.replaceChildren(...(list?(shown.length?shown.map(card):[el('p',{},'No matching tasks.')]):states.map(([s,n])=>el('section',{className:'col',ondragover:e=>e.preventDefault(),ondrop:run(async e=>{await api('/tasks/'+e.dataTransfer.getData('text')+'/status','PATCH',{status:s});await reload()})},el('h3',{},n),...shown.filter(t=>t.status===s).map(card)))));
  };
  for(const f of [q,pr,who,st])f.oninput=draw;
  draw();
  const activity=el('div');
  api('/projects/'+id+'/activity').then(a=>activity.append(el('h3',{},'Project timeline'),...a.map(line)));
  return [el('form',{onsubmit:e=>e.preventDefault()},q,pr,who,st,button('Switch board or list',()=>{sessionStorage.mode=sessionStorage.mode==='list'?'':'list';draw()})),view,activity];
}
home=async function(archived=false){
  refresh=()=>home(archived);
  const [all,stats]=await Promise.all([api('/projects'),api('/dashboard/stats')]);
  const list=all.filter(p=>p.archived===archived);
  const color=input('color','Project color','color');color.value='#155e75';
  root.replaceChildren(el('h2',{},archived?'Archived projects':'Projects'),button(archived?'Show active':'Show archived',()=>home(!archived)),
    form('Create project',[input('name','Project name'),input('description','Description','text',false),input('deadline','Deadline','date',false),color],async d=>{await api('/projects','POST',{...d,deadline:d.deadline||null});await home()}),
    ...(list.length?list.map(p=>{const s=stats.progress.find(x=>x.id===p._id);const c=el('div',{className:'card'},button(p.name,()=>go(p._id)),el('p',{},p.description+(p.deadline?' Due '+p.deadline.slice(0,10):'')),el('progress',{max:s.total||1,value:s.done}),' '+s.done+' of '+s.total+' done');c.style.borderTop='5px solid '+p.color;return c}):[el('p',{},'No projects here yet.')]));
};
async function dashboard(){
  refresh=dashboard;
  const s=await api('/dashboard/stats');
  const tasks=(title,l)=>[el('h3',{},title),...(l.length?l.map(t=>el('div',{className:'card'},button(t.title,()=>go(t.project)),t.dueDate?' due '+t.dueDate.slice(0,10):'')):[el('p',{},'Nothing here.')])];
  root.replaceChildren(el('h2',{},'Dashboard'),el('div',{className:'stats'},...Object.entries(s.counts).map(([k,v])=>el('div',{className:'card'},el('strong',{},String(v)),el('div',{},k)))),
    ...tasks('Assigned to me',s.mine),...tasks('Upcoming deadlines',s.upcoming),el('h3',{},'Recent activity'),...s.activity.map(line));
}
async function notifications(){
  refresh=notifications;
  const l=await api('/notifications');
  root.replaceChildren(el('h2',{},'Notifications'),...(l.length?l.map(n=>el('div',{className:'card'+(n.read?'':' unread')},n.text+' ',button('Open project',()=>go(n.project)),n.read?'':button('Mark read',async()=>{await api('/notifications/'+n._id+'/read','PATCH');await notifications()}))):[el('p',{},'No notifications yet.')]));
}
async function profile(){
  const me=await api('/auth/me'),name=input('name','Name');name.value=me.name;
  root.replaceChildren(el('h2',{},'Profile'),el('p',{},me.email),form('Save profile',[name,input('password','New password (optional)','password',false)],async d=>{await api('/auth/me','PUT',d);$('#msg').textContent='Profile saved'}),
    el('h3',{},'About'),el('p',{},'TaskFlow is a collaborative project management platform developed by Anayat Ali Khan as part of the CodeAlpha Full Stack Development Internship – Task 3.'));
}
const theme=t=>{document.documentElement.dataset.theme=t;try{localStorage.theme=t}catch{}};
try{if(localStorage.theme)theme(localStorage.theme)}catch{}
$('#theme').onclick=()=>theme((document.documentElement.dataset.theme||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'))==='dark'?'light':'dark');
run(async()=>{
  if(!sessionStorage.token)return auth();
  $('nav').hidden=$('#out').hidden=false;
  io({auth:{token:sessionStorage.token}}).on('changed',run(async()=>{if(document.activeElement.matches('input,select')||$('.panel'))$('#msg').textContent='New activity. Reload to see it.';else await refresh()}));
  const page=location.pathname,id=location.hash.slice(1);
  if(page.includes('projects'))await(id?board(id):home());
  else if(page.includes('notifications'))await notifications();
  else if(page.includes('profile'))await profile();
  else await dashboard();
})();
onhashchange=()=>location.reload();
