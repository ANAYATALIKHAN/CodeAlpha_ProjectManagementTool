const $=s=>document.querySelector(s),root=$('#app');
const el=(tag,props={},...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids);return n};
async function api(url,method='GET',body){
  const r=await fetch('/api'+url,{method,headers:{'Content-Type':'application/json',Authorization:'Bearer '+(sessionStorage.token||'')},body:body&&JSON.stringify(body)});
  const d=r.status===204?null:await r.json();
  if(r.status===401&&sessionStorage.token){sessionStorage.clear();location.reload()}
  if(!r.ok)throw new Error(d.error);return d;
}
const run=fn=>async e=>{e?.preventDefault?.();$('#msg').textContent='';try{await fn(e)}catch(x){$('#msg').textContent=x.message}};
const input=(name,placeholder,type='text',required=true)=>el('input',{name,placeholder,type,required,ariaLabel:placeholder});
const select=(name,options,value)=>{const s=el('select',{name,ariaLabel:name},...options.map(([v,t])=>el('option',{value:v},t)));if(value!==undefined)s.value=value;return s};
const form=(label,fields,send)=>el('form',{onsubmit:run(e=>send(Object.fromEntries(new FormData(e.target))))},...fields,el('button',{},label));
const button=(label,fn)=>el('button',{type:'button',onclick:run(fn)},label);
function auth(){
  const go=path=>async d=>{sessionStorage.token=(await api('/auth/'+path,'POST',d)).token;await home()};
  root.replaceChildren(el('h2',{},'Sign in'),form('Sign in',[input('email','Email','email'),input('password','Password','password')],go('login')),
   el('h2',{},'Create account'),form('Create account',[input('name','Name'),input('email','Email','email'),input('password','Password (8+ characters)','password')],go('register')));
}
async function home(){
  $('#out').hidden=false;
  const list=await api('/projects');
  root.replaceChildren(el('h2',{},'Your projects'),form('Create project',[input('name','Project name'),input('description','Description','text',false)],async d=>{await api('/projects','POST',d);await home()}),
   ...(list.length?list.map(p=>el('div',{className:'card'},button(p.name,()=>board(p._id)),' '+p.description)):[el('p',{},'No projects yet. Create your first one above.')]));
}
const states=[['todo','To Do'],['progress','In Progress'],['review','Review'],['done','Done']];
async function board(id){
  const [p,tasks,me]=await Promise.all([api('/projects/'+id),api('/tasks?project='+id),api('/auth/me')]);
  const people=[['','Unassigned'],...p.members.map(m=>[m.user._id,m.user.name])];
  const reload=()=>board(id);
  const card=t=>el('div',{draggable:true,ondragstart:e=>e.dataTransfer.setData('text',t._id),className:'card'+(t.status!=='done'&&t.dueDate&&t.dueDate.slice(0,10)<new Date().toLocaleDateString('en-CA')?' late':'')},
    el('strong',{},t.title),el('div',{},t.priority+(t.dueDate?', due '+t.dueDate.slice(0,10):'')),
    ...[select('status',states,t.status),select('assignee',people,t.assignee||'')].map(s=>{s.onchange=run(async()=>{await api('/tasks/'+t._id,'PUT',{[s.name]:s.value||null});await reload()});return s}),
    button('Details and comments',async e=>details(t,e.target.parentNode)),
    button('Delete',async()=>{if(confirm('Delete this task?')){await api('/tasks/'+t._id,'DELETE');await reload()}}));
  async function details(t,box){
    const list=await api('/tasks/'+t._id+'/comments'),old=box.querySelector('.panel');old?.remove();
    const again=()=>details(t,box),history=await api('/projects/'+id+'/activity?task='+t._id);
    const title=input('title','Title'),desc=input('description','Description','text',false),due=input('dueDate','Due date','date',false);
    title.value=t.title;desc.value=t.description;due.value=t.dueDate?.slice(0,10)||'';
    box.append(el('div',{className:'panel'},
      form('Save task',[title,desc,select('priority',['low','medium','high','urgent'].map(x=>[x,x]),t.priority),due],async d=>{await api('/tasks/'+t._id,'PUT',{...d,dueDate:d.dueDate||null});await reload()}),
      ...list.map(c=>el('div',{},el('p',{},(c.author?.name||'Former user')+', '+new Date(c.createdAt).toLocaleString()+': '+c.body),
        ...(c.author?._id===me._id?[button('Edit comment',async()=>{const body=prompt('Edit comment',c.body);if(body){await api('/comments/'+c._id,'PUT',{body});await again()}}),button('Delete comment',async()=>{await api('/comments/'+c._id,'DELETE');await again()})]:[]))),
      form('Add comment',[input('body','Write a comment')],async d=>{await api('/tasks/'+t._id+'/comments','POST',d);await again()}),el('h4',{},'History'),...history.map(line)));
  }
  const mine=p.members.find(m=>m.user._id===me._id).role;
  const manage=mine==='member'?[]:[form('Save project',[Object.assign(input('name','Project name'),{value:p.name}),Object.assign(input('description','Description','text',false),{value:p.description})],async d=>{await api('/projects/'+id,'PUT',d);await reload()}),
    ...p.members.filter(m=>m.role!=='owner').map(m=>button('Remove '+m.user.name,async()=>{if(confirm('Remove this member?')){await api('/projects/'+id+'/members/'+m.user._id,'DELETE');await (m.user._id===me._id?home():reload())}}))];
  if(mine!=='member')manage.push(button(p.archived?'Restore project':'Archive project',async()=>{await api('/projects/'+id,'PUT',{archived:!p.archived});await home()}));
  if(mine==='owner')manage.push(button('Delete project',async()=>{if(confirm('Delete this project and its tasks?')){await api('/projects/'+id,'DELETE');await home()}}));
  root.replaceChildren(button('All projects',home),...manage,el('h2',{},p.name),el('p',{},'Team: '+p.members.map(m=>m.user.name+' ('+m.role+')').join(', ')),
    form('Add member',[input('email','Member email','email'),select('role',[['member','Member'],['admin','Admin']])],async d=>{await api('/projects/'+id+'/members','POST',d);await reload()}),
    form('Add task',[input('title','Task title'),select('priority',['low','medium','high','urgent'].map(x=>[x,x]),'medium'),select('assignee',people),input('dueDate','Due date','date',false)],async d=>{await api('/tasks','POST',{...d,project:id,assignee:d.assignee||null,dueDate:d.dueDate||null});await reload()}),
    ...tools(id,tasks,people,card,reload));
}
$('#out').onclick=()=>{sessionStorage.clear();location.reload()};
