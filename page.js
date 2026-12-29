(function courseStep(s) {
  'use strict';
  const root='https://yhxt.swjtu.edu.cn',base='/study/teach/evaluation/stu-evaluation-';
  const list=base+'course', paper=base+'paper';
  const path=location.pathname.replace(/\/$/,'');
  const say=(msg,mode='wait')=>({state:s,msg,mode});
  const pause=msg=>say(msg,'pause');
  const now=Date.now();
  if(window!==top||location.origin!==root||![list,paper].includes(path))
    return say('请在学校网页完成登录');
  const norm=x=>String(x||'').normalize('NFKC').replace(/[\s\u200b]+/g,'');
  const text=e=>norm(e?.innerText||e?.textContent);
  const all=(selector,el=document)=>Array.from(el.querySelectorAll(selector));
  const shown=e=>!!(e&&e.isConnected&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'&&!e.closest('[hidden],.is-hidden,[inert]'));
  const enabled=e=>shown(e)&&!e.closest('.is-disabled,.disabled,.is-loading,[aria-disabled=true],[disabled],fieldset[disabled]')&&!e.matches(':disabled,[readonly]')&&getComputedStyle(e).pointerEvents!=='none';
  const buttons=(el=document)=>all('button,[role=button],a.el-button,.el-button',el).filter(shown);
  const click=e=>{e.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});e.click()};
  const status=(msg,sec=60)=>{
    if(now-(s.last||now)>sec*1000)return pause(msg+'，等待超时，请检查网页。');
    return say(msg);
  };
  const act=(msg,mode='work')=>{s.last=now;return say(msg,mode)};
  const compact=text(document.body);
  if(!document.body||document.readyState==='loading')return say('等待页面加载');
  s.last=s.last||now;s.done=s.done||[];s.count=s.done.length;
  if(all('.el-loading-mask,.vxe-loading.is--visible,.ant-spin-spinning').some(shown))return status('正在加载课程信息');
  const dialogs=all('.el-message-box,.el-dialog,[role=dialog],[role=alertdialog],.ant-modal-content,.vxe-modal--box').filter(shown);
  const modal=dialogs.find(e=>!dialogs.some(f=>f!==e&&e.contains(f)))||null;
  const notices=all('.el-message,.el-notification,[role=alert],.ant-message-notice,.vxe-toast').filter(shown).map(text).join('|');
  const failed=/失败|有误|错误|不能提交|请先|未填|未答|必填|时间不足|过于频繁|不允许|不完整|已过期|未完成|超时|请重新|请检查|请填写|请至少|请完成|请稍后|请等待|不得|重复提交/;
  const success=/((提交|评价|评教|操作|保存)(问卷)?成功|成功提交|感谢您?的?评价|问卷已提交|评价已完成)/;
  if(failed.test(notices))return pause('网站提示需要处理，请核对后再继续。');
  if(modal){
    const t=text(modal);
    if(failed.test(t)&&!(/未填写.*(确认|确定|是否).*提交/.test(t)&&s.submit))return pause('请查看网站弹窗，助手已暂停。');
    if(!s.submit||!s.auto||!s.job)return pause('请先处理页面弹窗，再继续。');
    const ok=buttons(modal).filter(b=>enabled(b)&&/^(确认|确定|是|好的|知道了|确认提交|确定提交|提交|返回列表)$/.test(text(b)));
    if(success.test(t)&&!s.ack&&ok.length===1){
      s.ack=true;s.success=true;click(ok[0]);return act('网站已提示成功，等待返回课程列表');
    }
    if(!s.confirmed&&ok.length===1&&/(确认|确定|是否|一旦|您将|请问).{0,45}提交|提交.{0,45}(确认|确定|是否|不可修改|不能修改|无法修改|不可更改)/.test(t)&&!/删除|注销|退出|授权|协议|放弃|重置|离开|清空/.test(t)){
      s.confirmed=true;click(ok[0]);return act('已确认提交，等待学校回执');
    }
    if(s.confirmed||s.ack)return status('等待提交结果',15);
    return pause('请核对并手动处理这个弹窗。');
  }
  if(s.submit&&success.test(notices))s.success=true;
  if(path===list){
    if(s.job&&!s.submit&&!s.review) return status('等待打开课程问卷',20);
    const heading=th=>text(th).replace(/[\uE000-\uF8FF]/g,'');
    const header=all('thead tr').map(tr=>all('th',tr).map(heading)).find(a=>a.includes('课程名称')&&a.includes('选课编号'));
    const rows=all('tbody tr').filter(tr=>shown(tr)&&tr.cells.length>=8);
    if(!header||!rows.length){
      if(/暂无数据|暂无记录|没有数据|共0条/.test(compact)&&now-s.last>3500){
        if(s.job&&(s.submit||s.review)) {s.done.push(s.job.id);s.job=null;}
        return say('列表已空，本次处理 '+s.done.length+' 门。请以学校记录为准。','finish');
      }
      return status('等候登录或读取课程表',200);
    }
    const records=new Map();
    for(const tr of rows){
      const td=Array.from(tr.cells);
      const field=(name,i)=>text(td[header.indexOf(name)>=0?header.indexOf(name):i]);
      const type=field('问卷类型',1),term=field('学期',2),code=field('选课编号',3),num=field('课程代码',4),name=field('课程名称',5);
      const tag=field('教学班号',6),teacher=field('教师姓名',7);
      if(type!=='课程评价'||!term||!code||!num||!name||!/\d{4}.*学期/.test(term))continue;
      const id=[term,code,num,name,tag,teacher].join('|');
      const open=field('是否开启',10)==='已开放';
      const b=buttons(tr).find(b=>/^评价$/.test(text(b))&&enabled(b));
      const rec={id,code,num,term,name,open,btn:b};
      if(!records.has(id)||b)records.set(id,rec);
    }
    if(!records.size)return status('列表结构不匹配，未点击任何课程',8);
    const entries=Array.from(records.values());
    const termInput=all('input[placeholder*="学期"]').find(shown);
    const term=norm(termInput?.value)||entries[0].term;
    if(!s.term)s.term=term;
    if(term!==s.term||entries.some(r=>r.term!==s.term))return pause('学期发生变化，已停止批量填写。');
    const stamp=entries.map(r=>r.id+(r.btn?'!':'')).join(';');
    if(s.stamp!==stamp){s.stamp=stamp;s.stable=now;return say('正在核对课程列表');}
    if(now-s.stable<1250)return say('正在核对课程列表');
    if(s.job){
      const same=records.get(s.job.id);
      if(same?.btn&&!s.success){
        if(s.review){s.job=null;s.review=false;s.stamp='';return pause('刚才的课程仍可评价，请确认是否已提交。');}
        return status('刚才的课程仍可评价，请核实结果，不会重复提交',12);
      }
      if(!s.done.includes(s.job.id))s.done.push(s.job.id);
      s.count=s.done.length;
      s.job=null;s.submit=s.confirmed=s.ack=s.review=s.success=false;
      s.ready=0;s.pending=null;s.stamp='';s.pages=[];
      return act('已返回课程列表，核对下一门');
    }
    const next=entries.find(r=>r.open&&r.btn&&!s.done.includes(r.id));
    if(next){
      if(s.done.length>=150)return pause('本次处理数量较多，请核实列表。');
      s.job={id:next.id,term:next.term,code:next.code,num:next.num,name:next.name};
      s.stamp='';s.ready=0;s.submit=s.confirmed=s.ack=s.review=s.success=false;s.pending=null;
      click(next.btn);return act('正在打开 '+next.name);
    }
    const more=all('.el-pagination .btn-next,.vxe-pager--next-btn,.ant-pagination-next button,button[title="下一页"],button[aria-label="下一页"]').find(enabled);
    if(more){
      s.pages=s.pages||[];
      if(s.pages.includes(stamp)||s.pages.length>80)return status('分页没有变化',12);
      s.pages.push(stamp);s.stamp='';click(more);return act('正在查找下一页课程');
    }
    if(/已开放/.test(compact)&&entries.some(x=>x.open&&!x.btn&&!s.done.includes(x.id))&&rows.some(r=>/评价$/.test(text(r))&&!/已评价|查看评价|重新评价/.test(text(r))&&!buttons(r).some(b=>text(b)==='评价')))return pause('发现未识别的操作列，请检查课程列表。');
    if(entries.some(r=>r.btn&&s.done.includes(r.id)))return pause('部分处理过的课程仍显示可评价，请核对列表。');
    return say('未发现更多可评价课程。本次处理 '+s.done.length+' 门，请核对学校记录。','finish');
  }
  if(!s.job)return pause('请从助手的「课程列表」入口开始。');
  const j=s.job;
  if(s.submit){
    if(s.success&&now-s.last>2500)return act('提交成功，返回课程列表','back');
    return status('等待网站确认提交结果，不重复提交',30);
  }
  if(s.review)return say('请在网页核对并自行提交，返回列表后继续。');
  const progress=document.body.innerText.normalize("NFKC").match(/当前填写进度\s*:?\s*(\d+)\s*\/\s*(\d+)/);
  if(!progress||!compact.includes('课程名称:')||!compact.includes('选课编号:'))return status('正在读取问卷',40);
  if(!compact.includes('选课编号:'+j.code+'课程名称:')||!compact.includes('课程代码:'+j.num+'教学班号:')||
     !compact.includes('课程名称:'+j.name+'课程代码:')||!compact.includes('学期:'+j.term+'选课编号:'))
    return pause('问卷与列表课程不一致，已停止。');
  const n=+progress[1],total=+progress[2],prefix=j.name+'  ·  '+n+'/'+total+'　';
  if(!compact.includes('本科课程学生学习体验调查')||total!==12)return pause('遇到其他类型问卷，请手动核对。');
  const groups=all('.el-radio-group,[role=radiogroup],.ant-radio-group',document).filter(shown)
    .filter(g=>!g.parentElement.closest('.el-radio-group,[role=radiogroup],.ant-radio-group'));
  const fields=all('textarea,input[type=text][placeholder="请输入"]').filter(e=>shown(e)&&e.placeholder?.includes('请输入')&&!e.closest('.el-select,.el-autocomplete,.el-message-box'));
  if(groups.length>10||fields.length>2)return pause('题目结构发生变化，请手动检查。');
  if(s.pending&&n>s.pending.n)s.pending=null;
  function doOnce(key,control,fn,doing){
    if(!enabled(control))return status(prefix+'等待网站开放本题',150);
    if(s.pending&&s.pending.key===key)return status(prefix+'等待网页记录答案',15);
    s.pending={key,n};s.ready=0;
    fn();return act(prefix+doing);
  }
  for(let i=0;i<groups.length;i++){
    const g=groups[i];
    const labels=all('label.el-radio,label.ant-radio-wrapper,[role=radio],label',g)
      .filter(e=>shown(e)&&(!e.parentElement.closest('label,[role=radio]')||!g.contains(e.parentElement.closest('label,[role=radio]'))));
    const opts=labels.map(el=>{
      const label=text(el),m=label.match(/^[A-E][.、]?(完全符合|符合|基本符合|基本不符合|完全不符合)\(分值:(\d+(?:\.\d+)?)分\)$/);
      const input=el.querySelector('input[type=radio]');
      return {el,input,score:m?+m[2]:NaN,checked:!!(input?.checked||el.matches('.is-checked,.ant-radio-wrapper-checked,[aria-checked=true]')||el.querySelector('.is-checked,[aria-checked=true]'))};
    });
    if(opts.length!==5||opts.some(x=>!Number.isFinite(x.score))||new Set(opts.map(x=>x.score)).size!==5)
      return status(prefix+'量表不匹配，等待核对',5);
    const best=opts.reduce((a,b)=>a.score>b.score?a:b),marked=opts.filter(x=>x.checked);
    if(marked.length){
      if(marked.length!==1||marked[0]!==best)return pause(prefix+'已有不同评分，已保留，未自动提交。');
      continue;
    }
    if(n>i)return status(prefix+'等待页面更新已选标记',8);
    if(best.input?.disabled||best.el.querySelector('.is-disabled,[aria-disabled=true]'))return status(prefix+'等待网站开放第 '+(i+1)+' 题',150);
    return doOnce('score'+i,best.el,()=>click(best.el),'第 '+(i+1)+' 题选 '+best.score+' 分');
  }
  if(groups.length!==10||n<10)return status(prefix+'等待下一道评分题',45);
  const prompts=[/该课程哪个方面你?最满意/,/该课程哪个方面最需要改进/];
  for(let i=0;i<2;i++){
    const el=fields[i],value=s.comments[i];
    if(!el||!prompts[i].test(compact))return status(prefix+'等候第 '+(11+i)+' 题',50);
    let context=el.parentElement;
    while(context&&!prompts[i].test(text(context)))context=context.parentElement;
    if(!context||!text(context).includes('占总分的0%')||all('textarea,input[placeholder="请输入"]',context).filter(shown).length!==1)
      return pause(prefix+'意见框与题目不匹配，请手动核对。');
    if(el.value&&el.value!==value)return pause(prefix+'已保留原评语，请手动核对。');
    if(!el.value){
      if(!value||value.length>100||(el.maxLength>=0&&value.length>el.maxLength))return pause(prefix+'请手动填写评语。');
      return doOnce('comment'+i,el,()=>{
        el.scrollIntoView({block:'center'});el.focus({preventScroll:true});
        const proto=el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;
        Object.getOwnPropertyDescriptor(proto,'value').set.call(el,value);
        el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));el.blur();
      },'填写第 '+(11+i)+' 题');
    }
  }
  if(n!==total)return status(prefix+'等待网页确认所有答案',20);
  const submit=buttons().filter(b=>text(b)==='提交问卷');
  if(!s.auto){s.review=true;return act(prefix+'请核对答案并在网页自行提交。');}
  if(submit.length!==1||!enabled(submit[0]))return status(prefix+'等待网站允许提交',180);
  if(!s.ready){s.ready=now;return say(prefix+'已填好，3 秒后提交，可暂停');}
  if(now-s.ready<3000)return say(prefix+'即将提交，可随时暂停');
  s.submit=true;click(submit[0]);return act(prefix+'已点击提交，等待学校确认');
})
