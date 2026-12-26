const {Project,Task,Activity,Notification}=require('../models'),bcrypt=require('bcryptjs');
module.exports=(app,access)=>{
  app.put('/api/auth/me',async(req,res)=>{
    const {name,password}=req.body||{};
    if(typeof name==='string')req.user.name=name;
    if(password){if(typeof password!=='string'||password.length<8||Buffer.byteLength(password)>72)return res.status(400).json({error:'Password must be 8 to 72 characters'});req.user.password=await bcrypt.hash(password,12)}
    await req.user.save();res.json({name:req.user.name,email:req.user.email});
  });
  app.get('/api/projects/:id/activity',async(req,res)=>{
    const p=await access(req,req.params.id),q={project:p.id};
    if(req.query.task)q.task=String(req.query.task);
    res.json(await Activity.find(q).sort('-createdAt').limit(30).populate('actor','name'));
  });
  app.get('/api/notifications',async(req,res)=>res.json(await Notification.find({user:req.user.id}).sort('-createdAt').limit(50)));
  app.patch('/api/notifications/:id/read',async(req,res)=>{
    const n=await Notification.findOneAndUpdate({_id:req.params.id,user:req.user.id},{read:true},{returnDocument:'after'});
    n?res.json(n):res.status(404).json({error:'Not found'});
  });
  app.get('/api/dashboard/stats',async(req,res)=>{
    const projects=await Project.find({'members.user':req.user.id}),ids=projects.map(p=>p._id);
    const tasks=await Task.find({project:{$in:ids}}).sort('dueDate'),today=new Date(new Date().toISOString().slice(0,10));
    const open=tasks.filter(t=>t.status!=='done');
    res.json({counts:{'Projects':projects.length,'Active projects':projects.filter(p=>!p.archived).length,'Tasks':tasks.length,'Completed':tasks.length-open.length,'Pending':open.length,'In progress':tasks.filter(t=>t.status==='progress').length,'Overdue':open.filter(t=>t.dueDate&&t.dueDate<today).length},
      mine:open.filter(t=>String(t.assignee)===req.user.id),upcoming:open.filter(t=>t.dueDate>=today).slice(0,5),
      progress:projects.map(p=>{const all=tasks.filter(t=>t.project.equals(p._id));return{id:p.id,name:p.name,total:all.length,done:all.filter(t=>t.status==='done').length}}),
      activity:await Activity.find({project:{$in:ids}}).sort('-createdAt').limit(10).populate('actor','name')});
  });
};
