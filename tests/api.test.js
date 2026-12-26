const {test,before,after}=require('node:test'),assert=require('node:assert');
process.env.JWT_SECRET='test-only-secret-not-for-production';
const app=require('../backend/app');let s,url;
before(()=>new Promise(r=>{s=app.listen(0,()=>{url='http://localhost:'+s.address().port;r()})}));
after(()=>s.close());
test('protected route rejects anonymous users',async()=>assert.equal((await fetch(url+'/api/projects')).status,401));
test('login rejects injected objects',async()=>assert.equal((await fetch(url+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:'{"email":{"$ne":null},"password":"x"}'})).status,400));
test('frontend carries developer credit',async()=>assert.match(await (await fetch(url)).text(),/Anayat Ali Khan/));
