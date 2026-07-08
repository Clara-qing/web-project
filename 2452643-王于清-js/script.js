// 番茄钟脚本（中文注释）
(function(){
  // 元素
  const startBtn = document.getElementById('startBtn');
  const pauseBtn = document.getElementById('pauseBtn');
  const resetBtn = document.getElementById('resetBtn');
  const skipBtn = document.getElementById('skipBtn');
  const timeEl = document.getElementById('time');
  const modeLabel = document.getElementById('mode-label');
  const cycleCountEl = document.getElementById('cycleCount');
  const autoStartChk = document.getElementById('autoStart');

  const workMinInp = document.getElementById('workMin');
  const shortMinInp = document.getElementById('shortMin');
  const longMinInp = document.getElementById('longMin');
  const cyclesInp = document.getElementById('cycles');
  const saveSettingsBtn = document.getElementById('saveSettings');
  const resetSettingsBtn = document.getElementById('resetSettings');

  // 进度环
  const circle = document.querySelector('.progress-ring__circle');
  const R = circle.getAttribute('r');
  const C = 2 * Math.PI * R;
  circle.style.strokeDasharray = `${C} ${C}`;
  circle.style.strokeDashoffset = C;

  // 默认设置
  const DEFAULTS = { work:25, short:5, long:15, cycles:4, autoStart:false };

  function loadSettings(){
    try{
      const s = JSON.parse(localStorage.getItem('pomodoro.settings')||'null');
      return Object.assign({}, DEFAULTS, s || {});
    }catch(e){return DEFAULTS}
  }
  function saveSettings(obj){
    localStorage.setItem('pomodoro.settings', JSON.stringify(obj));
  }

  let settings = loadSettings();
  workMinInp.value = settings.work;
  shortMinInp.value = settings.short;
  longMinInp.value = settings.long;
  cyclesInp.value = settings.cycles;
  autoStartChk.checked = settings.autoStart;

  // 状态
  let timer = null;
  let isRunning = false;
  let mode = 'work'; // 'work' | 'short' | 'long'
  let timeLeft = settings.work * 60; // seconds
  let completedCycles = 0; // 完成的工作次数

  function persistState(){
    const st = { mode, timeLeft, completedCycles, isRunning };
    localStorage.setItem('pomodoro.state', JSON.stringify(st));
  }

  function loadState(){
    try{
      const st = JSON.parse(localStorage.getItem('pomodoro.state')||'null');
      if(st){ mode = st.mode || mode; timeLeft = st.timeLeft || timeLeft; completedCycles = st.completedCycles||0; isRunning = !!st.isRunning; }
    }catch(e){}
  }

  loadState();

  function formatTime(s){
    const m = Math.floor(s/60).toString().padStart(2,'0');
    const sec = (s%60).toString().padStart(2,'0');
    return `${m}:${sec}`;
  }

  function updateDisplay(){
    timeEl.textContent = formatTime(timeLeft);
    modeLabel.textContent = (mode==='work')? '工作' : (mode==='short')? '短休' : '长休';
    cycleCountEl.textContent = completedCycles;
    // 更新进度环
    let total = (mode==='work')? settings.work*60 : (mode==='short')? settings.short*60 : settings.long*60;
    const percent = Math.max(0, Math.min(1, (total - timeLeft)/total));
    const offset = C - percent * C;
    circle.style.strokeDashoffset = offset;
  }

  function requestNotify(){
    if('Notification' in window && Notification.permission === 'default'){
      Notification.requestPermission();
    }
  }

  function notify(title, body){
    if('Notification' in window && Notification.permission === 'granted'){
      new Notification(title, { body });
    }
  }

  function beep(){
    try{
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = 880;
      g.gain.value = 0.05;
      o.connect(g); g.connect(ctx.destination);
      o.start();
      setTimeout(()=>{ o.stop(); ctx.close(); }, 250);
    }catch(e){/* ignore */}
  }

  function switchMode(next){
    if(next){ mode = next; }
    else{
      if(mode === 'work'){
        completedCycles++;
        // 到达 cycles 时触发长休
        if(completedCycles % settings.cycles === 0){ mode = 'long'; }
        else{ mode = 'short'; }
      }else{
        mode = 'work';
      }
    }

    if(mode === 'work') timeLeft = settings.work * 60;
    else if(mode === 'short') timeLeft = settings.short * 60;
    else timeLeft = settings.long * 60;

    updateDisplay();
    persistState();
  }

  function tick(){
    if(timeLeft > 0){
      timeLeft--;
      updateDisplay();
      persistState();
    }else{
      // 时间到
      beep();
      notify(mode==='work'? '工作完成' : '休息结束', mode==='work'? '该休息了！' : '继续工作吧！');
      // 切换模式
      if(mode === 'work'){
        completedCycles++;
        if(completedCycles % settings.cycles === 0) mode = 'long';
        else mode = 'short';
      }else{
        mode = 'work';
      }

      if(mode === 'work') timeLeft = settings.work * 60;
      else if(mode === 'short') timeLeft = settings.short * 60;
      else timeLeft = settings.long * 60;

      updateDisplay();
      persistState();

      if(settings.autoStart){
        // 继续运行
      }else{
        pauseTimer();
      }
    }
  }

  function startTimer(){
    if(isRunning) return;
    isRunning = true;
    timer = setInterval(tick, 1000);
    startBtn.disabled = true; pauseBtn.disabled = false;
    persistState();
  }
  function pauseTimer(){
    if(timer) clearInterval(timer);
    timer = null; isRunning = false;
    startBtn.disabled = false; pauseBtn.disabled = true;
    persistState();
  }
  function resetTimer(){
    pauseTimer();
    // 重置为当前模式的默认时长（不改变 completedCycles）
    if(mode === 'work') timeLeft = settings.work * 60;
    else if(mode === 'short') timeLeft = settings.short * 60;
    else timeLeft = settings.long * 60;
    updateDisplay();
    persistState();
  }

  // 事件
  startBtn.addEventListener('click', ()=>{
    startTimer();
    requestNotify();
  });
  pauseBtn.addEventListener('click', ()=>{ pauseTimer(); });
  resetBtn.addEventListener('click', ()=>{ resetTimer(); });
  skipBtn.addEventListener('click', ()=>{
    // 直接切换到下一模式并根据自动开始决定是否运行
    beep();
    if(mode === 'work'){
      completedCycles++;
      if(completedCycles % settings.cycles === 0) mode = 'long'; else mode = 'short';
    }else{ mode = 'work'; }
    if(mode === 'work') timeLeft = settings.work * 60;
    else if(mode === 'short') timeLeft = settings.short * 60;
    else timeLeft = settings.long * 60;
    updateDisplay();
    if(settings.autoStart){ startTimer(); } else { pauseTimer(); }
    persistState();
  });

  saveSettingsBtn.addEventListener('click', ()=>{
    const w = Math.max(1, parseInt(workMinInp.value)||1);
    const s = Math.max(1, parseInt(shortMinInp.value)||1);
    const l = Math.max(1, parseInt(longMinInp.value)||1);
    const c = Math.max(1, parseInt(cyclesInp.value)||1);
    settings = { work:w, short:s, long:l, cycles:c, autoStart:autoStartChk.checked };
    saveSettings(settings);
    // 应用到当前计时器：重置时长为当前模式的新值
    if(mode === 'work') timeLeft = settings.work * 60;
    else if(mode === 'short') timeLeft = settings.short * 60;
    else timeLeft = settings.long * 60;
    updateDisplay();
    persistState();
  });

  resetSettingsBtn.addEventListener('click', ()=>{
    settings = Object.assign({}, DEFAULTS);
    saveSettings(settings);
    workMinInp.value = settings.work; shortMinInp.value = settings.short; longMinInp.value = settings.long; cyclesInp.value = settings.cycles; autoStartChk.checked = settings.autoStart;
    // 重置计时
    mode = 'work'; timeLeft = settings.work * 60; completedCycles = 0; pauseTimer(); updateDisplay(); persistState();
  });

  // 快捷键: 空格开始/暂停；r 重置；s 跳过
  document.addEventListener('keydown', (e)=>{
    if(e.code === 'Space'){ e.preventDefault(); if(isRunning) pauseTimer(); else startTimer(); }
    if(e.key === 'r') resetTimer();
    if(e.key === 's') skipBtn.click();
  });

  // 初始化显示
  updateDisplay();
  if(isRunning){ startTimer(); }
  requestNotify();
})();