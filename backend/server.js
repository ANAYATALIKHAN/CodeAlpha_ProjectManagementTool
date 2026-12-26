require('dotenv').config();
const mongoose=require('mongoose');
if(!process.env.JWT_SECRET||process.env.JWT_SECRET.length<24||process.env.JWT_SECRET.startsWith('replace'))throw new Error('Set a random JWT_SECRET (24+ characters) in .env');
mongoose.connect(process.env.MONGODB_URI).then(()=>{const s=require('./app').listen(process.env.PORT||5000,()=>console.log('TaskFlow running'));require('./sockets')(s)}).catch(e=>{console.error(e.message);process.exit(1)});
