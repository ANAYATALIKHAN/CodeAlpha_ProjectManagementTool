const {Server}=require('socket.io'),jwt=require('jsonwebtoken'),log=require('../utils/events');
module.exports=server=>{
  const io=log.io=new Server(server);
  io.use((s,next)=>{try{s.user=jwt.verify(s.handshake.auth.token,process.env.JWT_SECRET,{algorithms:['HS256']}).id;next()}catch{next(new Error('Please sign in'))}});
  io.on('connection',s=>s.join(s.user));
  return io;
};
