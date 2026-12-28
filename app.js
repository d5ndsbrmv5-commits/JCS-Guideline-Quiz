(() => {
  'use strict';
  const catalog = window.JCS_CATALOG;
  const main = document.getElementById('main');
  const QUICK_SIZE = 5;
  const ENDLESS_STORE = 'jcs-guideline-quiz.endless.v1.';
  const MODES = {quick:'クイックモード',endless:'エンドレスモード'};
  const endlessCache = new Map();
  const STORE = 'jcs-guideline-quiz.v1';
  const classes = ['I','IIa','IIb','III（No benefit）','III（Harm）'];
  const marks = {heart:'♥',coronary:'○',rhythm:'∿',valve:'◇',pulmonary:'Ⅱ',vascular:'↕',congenital:'＋',prevention:'✓',diagnosis:'⌕'};
  let view = 'home', activeField = null, activeGuide = null, session = null, lastIds = [];
  let loadingToken = 0;
  const storage = (() => {
    try {
      const v = JSON.parse(localStorage.getItem(STORE) || '{}');
      if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
      return v;
    } catch { return {}; }
  })();
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(storage)); } catch {} };
  function record(id, correct) {
    const s = storage[id] || {attempts:0,correct:0};
    s.attempts = (Number(s.attempts)||0)+1;
    s.correct = (Number(s.correct)||0)+(correct?1:0);
    storage[id] = s; save();
  }
  function readEndless(g) {
    if(endlessCache.has(g.id)) return endlessCache.get(g.id);
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(ENDLESS_STORE+g.id) || 'null'); } catch {}
    if(!saved || !Array.isArray(saved.order) || saved.order.length!==g.count ||
        !Array.isArray(saved.answers) || !Number.isInteger(saved.index) ||
        saved.index<0 || saved.index>=saved.order.length ||
        ![saved.index,saved.index+1].includes(saved.answers.length) ||
        saved.answers.some(v=>typeof v!=='boolean')) saved=null;
    endlessCache.set(g.id,saved);
    return saved;
  }
  function saveEndless() {
    if(!session || session.mode!=='endless') return;
    const snapshot={order:session.questions.map(q=>({id:q.id,grade:q.class,asserted:q.asserted})),
      answers:session.answers.slice(),index:session.index};
    endlessCache.set(activeGuide.id,snapshot);
    try {localStorage.setItem(ENDLESS_STORE+activeGuide.id,JSON.stringify(snapshot));}catch{}
  }
  function clearEndless(g) {
    endlessCache.set(g.id,null);
    try {localStorage.removeItem(ENDLESS_STORE+g.id);}catch{}
  }
  function shuffle(input) {
    const arr = input.slice();
    for (let i = arr.length-1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i+1));
      [arr[i],arr[j]]=[arr[j],arr[i]];
    }
    return arr;
  }
  function el(tag, cls, content) {
    const e = document.createElement(tag);
    if (cls) e.className=cls;
    if (content !== undefined && content !== null) e.textContent=content;
    return e;
  }
  function button(cls, label, fn) {
    const b=el('button',cls,label); b.type='button'; b.addEventListener('click',fn); return b;
  }
  function append(parent, ...elements) { elements.forEach(e => parent.append(e)); return parent; }
  function clear() { main.replaceChildren(); window.scrollTo(0,0); main.focus({preventScroll:true}); }
  function goHome() {
    loadingToken++; view='home'; activeField=null; activeGuide=null; session=null;
    clear();
    const head=el('div','page-head');
    append(head,el('p','eyebrow','分野から選ぶ'),el('h1','','ガイドライン演習'),el('p','sub','分野とガイドラインを選んで、○×演習を始めます。'));
    main.append(head);
    const total=catalog.guidelines.reduce((n,g)=>n+g.count,0);
    const overview=el('div','overview');
    const s1=el('div','stat'),s2=el('div','stat');
    append(s1,el('span','big',String(catalog.guidelines.length)),el('span','label','収録ガイドライン'));
    append(s2,el('span','big',String(total)),el('span','label','収録問題'));
    append(overview,s1,el('span','split'),s2);
    main.append(overview);
    const grid=el('div','field-grid');
    catalog.fields.forEach(f => {
      const available=catalog.guidelines.filter(g=>g.field===f.id);
      const b=button('field','',()=>showField(f.id));
      b.disabled=available.length===0;
      const icon=el('span','field-icon',marks[f.icon]||'＋');icon.setAttribute('aria-hidden','true');
      const text=el('span','field-copy');
      append(text,el('span','field-name',f.name),el('span','field-count',available.length ? available.length+'件 · '+available.reduce((n,g)=>n+g.count,0)+'問':'未収録'));
      append(b,icon,text,el('span','arrow',available.length?'›':''));
      grid.append(b);
    });
    main.append(grid);
  }
  function showField(id) {
    loadingToken++; view='field'; session=null; activeGuide=null; activeField=catalog.fields.find(f=>f.id===id);
    if(!activeField) return goHome();
    clear(); main.append(button('back','‹　分野一覧へ',goHome));
    const head=el('div','page-head');append(head,el('p','eyebrow','ガイドラインを選ぶ'),el('h1','',activeField.name),el('p','sub','ガイドラインを選んで演習モードへ進みます。'));main.append(head);
    catalog.guidelines.filter(g=>g.field===id).forEach(g=>{
      const b=button('guide','',()=>showModes(g));
      const icon=el('span','field-icon','Q');icon.setAttribute('aria-hidden','true');
      const copy=el('span','field-copy');
      append(copy,el('span','guide-title',g.name));
      const meta=el('span','guide-meta');append(meta,el('span','pill',g.year),el('span','',g.count+'問'),el('span','',g.updated));
      copy.append(meta);
      const stats=storage[g.id];
      copy.append(el('span','coverage',g.coverage));
      if(stats && Number(stats.attempts)>0) copy.append(el('span','coverage','解答 '+stats.attempts+'問 ／ 累積正答率 '+Math.round(stats.correct/stats.attempts*100)+'%'));
      append(b,icon,copy,el('span','arrow','›')); main.append(b);
    });
  }
  function loadBank(g) {
    if(window.JCS_BANKS?.[g.id]) return Promise.resolve(window.JCS_BANKS[g.id]);
    return new Promise((resolve,reject)=>{
      const script=document.createElement('script'); script.src=g.bank;
      script.onload=()=> {const bank=window.JCS_BANKS?.[g.id]; if(Array.isArray(bank)) resolve(bank); else reject(Error('bank missing'));};
      script.onerror=()=>{script.remove();reject(Error('bank unavailable'));};
      document.head.append(script);
    });
  }
  function showModes(g) {
    loadingToken++; view='mode'; activeGuide=g; session=null;
    clear(); main.append(button('back','‹　ガイドライン一覧へ',()=>showField(g.field)));
    const head=el('div','page-head');
    append(head,el('p','eyebrow',g.year+' · '+g.count+'問'),el('h1','',g.name),el('p','sub','演習モードを選択してください。'));
    main.append(head);
    const grid=el('div','mode-grid');
    function makeMode(mode, description, action, count) {
      const block=el('section','mode-card '+mode);
      const top=el('div','mode-top');
      append(top,el('div','mode-icon',mode==='quick'?'5':'∞'),el('span','pill',count));
      append(block,top,el('h2','',MODES[mode]),el('p','mode-description',description));
      block.append(action);
      return block;
    }
    grid.append(makeMode('quick','ランダムに5問を抽選。短時間で気軽に演習できます。',
      button('primary','5問を開始　›',()=>startQuiz(g,'quick')), '5問'));
    const saved=readEndless(g);
    const previous=el('div','mode-actions');
    if(saved) {
      const complete=saved.answers.length;
      const status=el('div','mode-resume',complete+' / '+g.count+'問 解答済み');
      append(previous,status,button('primary','続きから再開　›',()=>startQuiz(g,'endless',true)),
        button('secondary','最初から開始',()=>{
          if(window.confirm('保存したエンドレスモードの進捗をリセットして、新しく開始しますか？')) startQuiz(g,'endless');
        }));
    }else previous.append(button('primary','全問を開始　›',()=>startQuiz(g,'endless')));
    grid.append(makeMode('endless','収録問題すべてをシャッフルし、重複なしで1周します。途中で中断しても、同じブラウザで再開できます。',previous,'全'+g.count+'問'));
    main.append(grid);
  }
  async function startQuiz(g, mode='quick', resume=false) {
    const token=++loadingToken; activeGuide=g; view='loading'; clear();
    main.append(el('h2','','問題を読み込み中…'));
    let bank;
    try {
      bank=await loadBank(g);
      if(bank.length<QUICK_SIZE||new Set(bank.map(q=>q.id)).size!==bank.length||bank.some(q=>!classes.includes(q.class))) throw Error('invalid bank');
    }catch{
      if(token!==loadingToken) return;
      clear();main.append(button('back','‹　モード選択へ',()=>showModes(g)),el('p','error','問題データを読み込めませんでした。通信状態またはファイル配置を確認してください。'),button('primary','再読み込み',()=>startQuiz(g,mode,resume)));return;
    }
    if(token!==loadingToken) return;
    if(mode==='endless' && resume) {
      const saved=readEndless(g);
      const byId=new Map(bank.map(q=>[q.id,q]));
      if(!saved || saved.order.length!==bank.length ||
        new Set(saved.order.map(q=>q?.id)).size!==bank.length ||
        saved.order.some(q=>!q||!byId.has(q.id)||byId.get(q.id).class!==q.grade||!classes.includes(q.asserted))) {
        clear();
        main.append(button('back','‹　モード選択へ',()=>showModes(g)),
          el('p','error','問題データが変更されたため、保存された演習を再開できません。'),
          button('primary','全問を新しく開始',()=>startQuiz(g,'endless')));
        return;
      }
      session={mode,index:saved.index,answers:saved.answers.slice(),questions:saved.order.map(q=>({...byId.get(q.id),asserted:q.asserted,correctAnswer:q.asserted===q.grade}))};
    }else {
      const available=bank.filter(q=>!lastIds.includes(q.id));
      const selected=mode==='endless'?shuffle(bank):shuffle(available.length>=QUICK_SIZE?available:bank).slice(0,QUICK_SIZE);
      if(mode==='quick') lastIds=selected.map(q=>q.id);
      const trueCount=Math.floor(selected.length/2)+(selected.length%2&&Math.random()<0.5?1:0);
      const variants=shuffle(Array.from({length:selected.length},(_,i)=>i<trueCount));
      session={mode,index:0,questions:selected.map((q,i)=>({...q,asserted:variants[i]?q.class:shuffle(classes.filter(c=>c!==q.class))[0],correctAnswer:variants[i]})),answers:[]};
      saveEndless();
    }
    view='quiz'; renderQuiz();
  }
  function sourceRow(q,g) {
    const line=el('div','source');
    const a=el('a','',g.sourceName+'・推奨表'+q.table+'（p.'+q.page+'） ↗');
    a.href=g.source+'#page='+q.page; a.target='_blank'; a.rel='noopener noreferrer'; line.append(a); return line;
  }
  function questionText(q) { return q.scenario+'は、Class '+q.asserted+' に該当する。'; }
  function feedback(q, answer, g) {
    const correct=answer===q.correctAnswer;
    const f=el('div','feedback '+(correct?'ok':'bad'));
    append(f,el('div','feedback-heading '+(correct?'ok-text':'bad-text'),correct?'✓ 正解':'× 不正解'),
      el('div','grade','正答：'+(q.correctAnswer?'○':'×')+'　／　実際の推奨：Class '+q.class),
      el('p','exp',q.explanation),sourceRow(q,g));
    return f;
  }
  function renderQuiz() {
    if(view!=='quiz'||!session) return;
    clear();
    main.append(button('back',session.mode==='endless'?'‹　中断してモード選択へ':'‹　モード選択へ',()=>showModes(activeGuide)));
    const size=session.questions.length;
    const q=session.questions[session.index], answered=session.answers.length>session.index;
    const card=el('section','card');
    const head=el('div','quiz-head');
    const title=el('div','quiz-meta');
    append(title,el('span','quiz-title',activeGuide.name),el('span','mode-label',MODES[session.mode]));
    append(head,title,el('span','counter','第 '+(session.index+1)+' / '+size+' 問'));
    const prog=el('div','progress');prog.setAttribute('role','progressbar');prog.setAttribute('aria-valuemin','0');prog.setAttribute('aria-valuemax',String(size));prog.setAttribute('aria-valuenow',String(session.answers.length));prog.setAttribute('aria-label','解答済み問題数');const fill=el('span','');fill.style.width=session.answers.length/size*100+'%';prog.append(fill);
    append(card,head,prog,el('span','topic',q.topic),el('h2','question',questionText(q)),el('p','q-hint','推奨クラスの記載は正しいですか？'));
    const choices=el('div','choices');
    [true,false].forEach(v=>{
      const b=button('choice','',()=>answerQuestion(v));
      b.setAttribute('aria-label',v?'○ 正しい':'× 誤り');
      append(b,el('span','symbol',v?'○':'×'),el('span','',v?'正しい':'誤り'));
      if(answered){b.disabled=true;if(v===q.correctAnswer)b.classList.add('correct');else if(v===session.answers[session.index])b.classList.add('incorrect');}
      choices.append(b);
    });
    card.append(choices);
    if(answered){
      card.append(feedback(q,session.answers[session.index],activeGuide));
      const actions=el('div','buttons');
      actions.append(button('primary',session.index===size-1?'結果を見る':'次の問題へ　›',()=>{
        if(session.answers.length!==session.index+1)return;
        if(session.index===size-1){if(session.mode==='endless')clearEndless(activeGuide);view='result';renderResult();}
        else{session.index++;saveEndless();renderQuiz();}
      }));
      card.append(actions);
    }
    main.append(card);
  }
  function answerQuestion(v) {
    if(!session||view!=='quiz'||session.answers.length!==session.index)return;
    session.answers.push(v);
    record(activeGuide.id,v===session.questions[session.index].correctAnswer);
    saveEndless();
    renderQuiz();
    const f=main.querySelector('.feedback');
    if(f && f.getBoundingClientRect().bottom>window.innerHeight) f.scrollIntoView({block:'nearest',behavior:'smooth'});
  }
  function renderResult() {
    if(!session||session.answers.length!==session.questions.length) return;
    const size=session.questions.length;
    clear();
    main.append(button('back','‹　モード選択へ',()=>showModes(activeGuide)));
    const g=activeGuide;
    const correct=session.questions.filter((q,i)=>q.correctAnswer===session.answers[i]).length;
    const card=el('section','card');
    const result=el('div','result-top');
    append(result,el('p','eyebrow',MODES[session.mode]+' · 演習結果'),el('h1','',size+'問の演習が終了しました'));
    const score=el('div','score',String(correct));score.append(el('small','',' / '+size));result.append(score);
    append(result,el('p','result-label','正答率 '+Math.round(correct/size*1000)/10+'%'));
    card.append(result);
    const actions=el('div','buttons');
    append(actions,button('primary',session.mode==='quick'?'別の5問を解く　›':'もう一度全問を解く　›',()=>startQuiz(g,session.mode)),button('secondary','モード選択へ',()=>showModes(g)));
    card.append(actions);
    const review=el('div','review');review.append(el('h2','','今回の解答'));
    session.questions.forEach((q,i)=>{
      const ok=session.answers[i]===q.correctAnswer;
      const detail=el('details','review-item'); detail.open=!ok;
      const summary=el('summary','');
      append(summary,el('span',ok?'ok-text':'bad-text',ok?'✓':'×'),el('span','','第'+(i+1)+'問　'+questionText(q)));
      const info=el('div','detail');
      append(info,el('p','', 'あなたの解答：'+(session.answers[i]?'○':'×')+'　／　正答：'+(q.correctAnswer?'○':'×')),el('p','grade','実際の推奨：Class '+q.class),el('p','exp',q.explanation),sourceRow(q,g));
      append(detail,summary,info);review.append(detail);
    });
    card.append(review);main.append(card);
  }
  document.getElementById('home').addEventListener('click',goHome);
  goHome();
})();
