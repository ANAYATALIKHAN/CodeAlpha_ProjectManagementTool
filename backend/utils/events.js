const {Activity,Notification}=require('../models');
async function log(p,actor,text,{task,notify=[]}={}){
  const to=[...new Set(notify.filter(Boolean).map(String))].filter(u=>u!==actor.id);
  await Activity.create({project:p.id,task,actor:actor.id,text});
  await Notification.insertMany(to.map(user=>({user,project:p.id,text:actor.name+' '+text})));
  const rooms=[...new Set([...p.members.map(m=>String(m.user._id||m.user)),...to])].filter(u=>u!==actor.id);
  log.io?.to(rooms).emit('changed',{project:p.id});
}
log.purge=p=>Promise.all([Activity,Notification].map(M=>M.deleteMany({project:p.id})));
module.exports=log;
