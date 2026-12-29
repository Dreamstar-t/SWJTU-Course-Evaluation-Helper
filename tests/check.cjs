const fs=require('fs'),assert=require('assert/strict'),path=require('path'),{chromium}=require('playwright');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/^\uFEFF/,'');
const origin='https://yhxt.swjtu.edu.cn',base='/study/teach/evaluation/stu-evaluation-',root=origin+base+'course';
const logic=read('../page.js'), fixture=read('fixture.html').replace("location.hash=base+p","history.pushState(null,'',base+p)").replace('const wait=100','const wait=0');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try {
 const page=await browser.newPage({viewport:{width:1100,height:690}});let errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html; charset=utf-8',body:fixture}):r.abort());
 await page.setContent(read('../home.html'));await page.screenshot({path:path.resolve(__dirname,'../../home-test.png')});
 assert(await page.locator('#go').isDisabled());
 await page.locator('#allow').click();assert(await page.locator('#go').isEnabled());
 await page.locator('#improve').fill('无');await page.locator('#review').click();assert(await page.locator('#go').isDisabled());
 console.log('PASS consent and home');
 const params={auto:true,comments:['课程内容安排有条理，老师讲解清晰，重点突出。','无']};
 let s,last;
 const reset=async()=>{s=structuredClone(params);await page.goto(root)};
 const tick=async(debug=false)=>{let r=await page.evaluate(logic+'('+JSON.stringify(s)+')');last=r;s=r.state;if(debug)console.log(r.mode,r.msg);return r};
 const advance=async()=>{await page.evaluate(()=>new Promise(resolve=>setTimeout(resolve,10)));if(s.stable)s.stable-=5000;if(s.ready)s.ready-=5000;return tick()};
 await reset();
 for(let i=0;i<58;i++){let r=await advance();if(r.mode==='finish'||r.mode==='pause'){console.log(i,r.msg);break}}
 assert.equal(last.mode,'finish',last.msg);assert.equal(s.done.length,2);assert.deepEqual(await page.evaluate(()=>[submitted,attempts,completed]),[2,2,[3,0,1]]);
 console.log('PASS 2 courses, alternate score order, comments, confirm, skip closed & completed');
 await reset();s.auto=false;
 for(let i=0;i<24&&!s.review;i++)await advance();assert(s.review);assert.equal(await page.evaluate(()=>attempts),0);
 console.log('PASS manual review');
 await reset();await advance();await advance();await page.evaluate(()=>{document.querySelector('label').classList.add('is-disabled')});await tick();
 assert.equal(await page.evaluate(()=>count),0);await page.evaluate(()=>document.querySelector('label').classList.remove('is-disabled'));await advance();assert.equal(await page.evaluate(()=>count),1);
 await page.evaluate(()=>{document.querySelector('input[value="1"]').checked=true;document.querySelector('label').classList.remove('is-checked')});assert.equal((await tick()).mode,'pause');
 console.log('PASS disabled and preserve existing');
 await reset();await advance();await advance();await page.evaluate(()=>document.querySelector('h2').innerText='其他类型');assert.equal((await tick()).mode,'pause');
 await reset();await advance();await advance();await page.evaluate(()=>document.body.innerHTML=document.body.innerHTML.replace('TEST000','OTHER000'));assert.equal((await tick()).mode,'pause');
 console.log('PASS wrong form and wrong course');
 await reset();await page.evaluate(()=>history.pushState(null,'','/login'));await tick();assert(!s.job);assert(!s.term);console.log('PASS login ignored');
 await reset();for(let i=0;i<22&&!s.submit;i++)await advance();
 assert(s.submit);await page.evaluate(()=>document.querySelector('.el-message-box').remove());await advance();await advance();assert.equal(await page.evaluate(()=>attempts),1);console.log('PASS no retry on missing receipt');
 assert.deepEqual(errors,[]);
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
