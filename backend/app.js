const express=require('express'),cors=require('cors'),limit=require('express-rate-limit'),bcrypt=require('bcryptjs'),jwt=require('jsonwebtoken'),path=require('path');
const {User,Project,Task,Comment}=require('./models');
const log=require('./utils/events');
const app=express();
app.use(cors({origin:process.env.CLIENT_ORIGIN||false}),express.json({limit:'50kb'}));
const fail=(status,message)=>{throw Object.assign(new Error(message),{status})};
const pick=(o={},keys)=>Object.fromEntries(keys.filter(k=>o[k]!==undefined).map(k=>[k,o[k]]));
const session=u=>({token:jwt.sign({id:u.id},process.env.JWT_SECRET,{expiresIn:'1d'}),user:{id:u.id,name:u.name,email:u.email}});
const authLimit=limit({windowMs:9e5,limit:30});
app.post('/api/auth/register',authLimit,async(req,res)=>{
  const {name,email,password}=req.body||{};
  if(![name,email,password].every(v=>typeof v==='string')||password.length<8||Buffer.byteLength(password)>72)fail(400,'Enter a name, email and password of 8 to 72 characters');
  res.status(201).json(session(await User.create({name,email,password:await bcrypt.hash(password,12)})));
});
app.post('/api/auth/login',authLimit,async(req,res)=>{
  const {email,password}=req.body||{};
  if(typeof email!=='string'||typeof password!=='string')fail(400,'Email and password are required');
  const u=await User.findOne({email:email.toLowerCase().trim()}).select('+password');
  if(!u||!await bcrypt.compare(password,u.password))fail(401,'Email or password is incorrect');
  res.json(session(u));
});
app.use('/api',limit({windowMs:6e4,limit:200}),async(req,res,next)=>{
  try{const t=(req.headers.authorization||'').replace('Bearer ','');req.user=await User.findById(jwt.verify(t,process.env.JWT_SECRET,{algorithms:['HS256']}).id)}catch{}
  if(!req.user)fail(401,'Please sign in');next();
});
app.get('/api/auth/me',(req,res)=>res.json(req.user));
// Loads a project only if the user belongs to it (and holds an allowed role)
async function access(req,pid,roles){
  const p=await Project.findById(pid);
  const m=p?.members.find(m=>m.user.equals(req.user.id));
  if(!m)fail(404,'Project not found');
  if(roles&&!roles.includes(m.role))fail(403,'Your role does not allow this');
  return p;
}
require('./routes/extras')(app,access);
const full=p=>p.populate('members.user','name email');
app.route('/api/projects')
 .get(async(req,res)=>res.json(await Project.find({'members.user':req.user.id}).sort('-updatedAt')))
 .post(async(req,res)=>{const p=await Project.create({...pick(req.body,['name','description','deadline','color']),members:[{user:req.user.id,role:'owner'}]});await log(p,req.user,'created project '+p.name);res.status(201).json(p)});
app.route('/api/projects/:id')
 .get(async(req,res)=>res.json(await full(await access(req,req.params.id))))
 .put(async(req,res)=>{const p=await access(req,req.params.id,['owner','admin']);await p.set(pick(req.body,['name','description','deadline','color','archived'])).save();await log(p,req.user,'updated project '+p.name);res.json(p)})
 .delete(async(req,res)=>{const p=await access(req,req.params.id,['owner']);await Comment.deleteMany({task:{$in:await Task.distinct('_id',{project:p.id})}});await Task.deleteMany({project:p.id});await log.purge(p);await p.deleteOne();res.status(204).end()});
app.post('/api/projects/:id/members',async(req,res)=>{
  const p=await access(req,req.params.id,['owner','admin']);
  const u=await User.findOne({email:String(req.body?.email).toLowerCase().trim()});
  if(!u)fail(404,'No account uses that email');
  if(p.members.some(m=>m.user.equals(u.id)))fail(409,'Already a member');
  p.members.push({user:u.id,role:req.body.role==='admin'?'admin':'member'});
  await p.save();await log(p,req.user,'added '+u.name+' to '+p.name,{notify:[u.id]});res.status(201).json(await full(p));
});
const fields=['title','description','assignee','status','priority','dueDate'];
const checkAssignee=(p,a)=>{if(a&&!p.members.some(m=>m.user.equals(String(a))))fail(400,'Assignee must be a project member')};
app.route('/api/tasks')
 .get(async(req,res)=>{const p=await access(req,String(req.query.project));res.json(await Task.find({project:p.id}).sort('dueDate'))})
 .post(async(req,res)=>{const p=await access(req,String(req.body?.project));const d=pick(req.body,fields);checkAssignee(p,d.assignee);const t=await Task.create({...d,project:p.id});await log(p,req.user,(t.assignee?'assigned new task ':'created task ')+t.title,{task:t.id,notify:[t.assignee]});res.status(201).json(t)});
async function loadTask(req){const t=await Task.findById(req.params.id);if(!t)fail(404,'Task not found');return [t,await access(req,t.project)]}
app.route('/api/tasks/:id')
 .get(async(req,res)=>res.json((await loadTask(req))[0]))
 .put(update)
 .delete(async(req,res)=>{const [t,p]=await loadTask(req);await access(req,p.id,['owner','admin']);await Comment.deleteMany({task:t.id});await t.deleteOne();await log(p,req.user,'deleted task '+t.title);res.status(204).end()});
app.delete('/api/projects/:id/members/:user',async(req,res)=>{
  const p=await access(req,req.params.id,['owner','admin']);
  const m=p.members.find(m=>m.user.equals(req.params.user));
  if(!m)fail(404,'Member not found');
  if(m.role==='owner')fail(403,'The owner cannot be removed');
  p.members.pull({user:m.user});await p.save();await log(p,req.user,'removed a member from '+p.name,{notify:[m.user]});
  await Task.updateMany({project:p.id,assignee:m.user},{assignee:null});
  res.status(204).end();
});
app.route('/api/tasks/:id/comments')
 .get(async(req,res)=>{const [t]=await loadTask(req);res.json(await Comment.find({task:t.id}).sort('createdAt').populate('author','name'))})
 .post(async(req,res)=>{const [t]=await loadTask(req);const [,p]=await loadTask(req);const c=await Comment.create({task:t.id,author:req.user.id,body:req.body?.body});await log(p,req.user,'commented on '+t.title,{task:t.id,notify:p.members.map(m=>m.user)});res.status(201).json(c)});
async function ownComment(req){
  const c=await Comment.findById(req.params.id),t=c&&await Task.findById(c.task);
  if(!t)fail(404,'Comment not found');
  await access(req,t.project);
  if(!c.author.equals(req.user.id))fail(403,'Only the author can change this comment');
  return c;
}
app.route('/api/comments/:id')
 .put(async(req,res)=>{const c=await ownComment(req);c.body=req.body?.body;res.json(await c.save())})
 .delete(async(req,res)=>{await (await ownComment(req)).deleteOne();res.status(204).end()});
async function update(req,res){
  const [t,p]=await loadTask(req),d=pick(req.body,fields),was=String(t.assignee),status=t.status;
  checkAssignee(p,d.assignee);await t.set(d).save();
  const moved=t.status!==status,given=t.assignee&&String(t.assignee)!==was;
  await log(p,req.user,(given?'assigned ':moved?'moved to '+t.status+': ':'updated ')+t.title,{task:t.id,notify:given||moved?[t.assignee]:[]});
  res.json(t);
}
const only=k=>(req,res,next)=>{req.body=pick(req.body,[k]);next()};
app.patch('/api/tasks/:id/status',only('status'),update);
app.patch('/api/tasks/:id/assign',only('assignee'),update);
app.use('/api',(req,res)=>res.status(404).json({error:'Not found'}));
app.use(express.static(path.join(__dirname,'../frontend')));
app.use((e,req,res,next)=>{
  const status=e.status||(['ValidationError','CastError'].includes(e.name)?400:e.code===11000?409:500);
  if(status===500)console.error(e);
  res.status(status).json({error:status===500?'Server error':e.code===11000?'Email already registered':e.message});
});
module.exports=app;
