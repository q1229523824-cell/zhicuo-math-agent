const STUDENT_ID = "demo-student";
const app = document.querySelector("#app");
const bottomNav = document.querySelector("#bottomNav");
const toast = document.querySelector("#toast");

const state = {
  route: location.hash.slice(1) || "home",
  dashboard: null,
  drafts: [],
  results: [],
  selected: 0,
  practiceIndex: 0,
  imageFile: null,
  imageUrl: null,
};

const safe = (value) => String(value ?? "").replace(/[&<>'"]/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;",
})[char]);

function notify(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(notify.timer);
  notify.timer = setTimeout(() => toast.classList.remove("show"), 3000);
}

async function api(url, options = {}) {
  const response = await fetch(url, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || "请求失败，请稍后重试");
  return data;
}

function go(route) {
  state.route = route;
  history.pushState({ route }, "", `#${route}`);
  render();
  window.scrollTo({ top: 0, behavior: "instant" });
}

function back() {
  const fallback = { submit: "home", confirm: "submit", result: "home", question: "result", practice: "question" };
  go(fallback[state.route] || "home");
}

function pageHeader(title, subtitle = "") {
  return `<header class="page-header"><button class="icon-button" data-back aria-label="返回">‹</button><div><h1>${safe(title)}</h1>${subtitle ? `<p>${safe(subtitle)}</p>` : ""}</div><span></span></header>`;
}

function progress(step) {
  return `<div class="flow-progress"><i class="${step > 1 ? "done" : "active"}"></i><i class="${step > 2 ? "done" : step === 2 ? "active" : ""}"></i><i class="${step === 3 ? "active" : ""}"></i><span>上传</span><span>确认</span><span>诊断</span></div>`;
}

function scoreInfo() {
  const item = state.dashboard?.mastery?.[0];
  return { score: item?.score ?? 50, attempts: item?.total_attempts ?? 0, mistake: item?.last_misconception || "等待第一次诊断" };
}

function historyRow(item) {
  return `<button class="history-row" data-history="${item.id}"><span class="status-dot ${item.is_correct ? "success" : "error"}">${item.is_correct ? "✓" : "!"}</span><span><b>${safe(item.question)}</b><small>${item.is_correct ? "独立答对" : safe(item.misconception_label)}</small></span><em>›</em></button>`;
}

function homeView() {
  const { score, attempts, mistake } = scoreInfo();
  const recent = state.dashboard?.recent_attempts?.slice(0, 3) || [];
  return `<section class="mobile-page home-page">
    <header class="home-header"><div><p>晚上好，小明</p><h1>今天也一起进步吧</h1></div><button class="avatar-button" data-route="profile">明</button></header>
    <article class="focus-card"><div class="focus-copy"><span class="soft-tag">一元一次方程 · 测试阶段</span><h2>拍下今天的作业<br>找出真正的薄弱点</h2><p>识别题目、诊断错因，再用三道题把问题补回来。</p></div><div class="formula-cloud"><span>2x+3</span><b>=</b><em>11</em></div><button class="camera-button" data-start="camera"><span>⌁</span>拍作业</button></article>
    <div class="quick-actions"><button data-start="camera"><span class="quick-icon mint">▣</span><b>相册上传</b><small>识别作业照片</small></button><button data-start="manual"><span class="quick-icon peach">✎</span><b>手动录题</b><small>快速测试单题</small></button></div>
    <section class="section-block"><div class="section-title"><div><span>学习概况</span><h2>一元一次方程</h2></div><button data-route="profile">查看画像</button></div><article class="mastery-summary"><div class="mini-ring" style="--score:${score * 3.6}deg"><strong>${score}</strong><small>掌握度</small></div><div class="mastery-copy"><b>${attempts ? `已经完成 ${attempts} 次诊断` : "还没有诊断记录"}</b><p>最近关注：${safe(mistake)}</p><div class="level-track"><i style="width:${score}%"></i></div></div></article></section>
    <section class="section-block"><div class="section-title"><div><span>最近学习</span><h2>诊断记录</h2></div><button data-route="wrong">全部</button></div><div class="recent-list">${recent.length ? recent.map(historyRow).join("") : `<div class="gentle-empty"><span>∴</span><div><b>从第一道题开始</b><p>完成诊断后，错题和掌握变化会出现在这里。</p></div></div>`}</div></section>
  </section>`;
}

function submitView() {
  return `<section class="mobile-page flow-page">${pageHeader("提交作业", "当前仅测试一元一次方程")}${progress(1)}
    <div class="mode-switch"><button data-mode="camera" class="active">拍照 / 相册</button><button data-mode="manual">手动录入</button></div>
    <section id="cameraMode" class="input-mode active"><label class="scan-zone" for="homeworkImage"><input id="homeworkImage" type="file" accept="image/jpeg,image/png,image/webp" capture="environment">${state.imageUrl ? `<img src="${state.imageUrl}" alt="待识别作业预览">` : `<span class="scan-symbol">⌁</span><b>拍摄或选择作业照片</b><p>保持纸张平整、光线充足、字迹清晰</p>`}</label><div class="photo-tips"><span>✓ 完整拍下题目</span><span>✓ 避免阴影遮挡</span><span>✓ 支持 JPG / PNG</span></div><button id="uploadButton" class="primary-action" ${state.imageFile ? "" : "disabled"}>${state.imageFile ? "上传并识别" : "请先选择照片"}</button></section>
    <form id="manualForm" class="input-mode"><label class="field-label">题目<input id="questionInput" value="2x + 3 = 11" required><small>支持 2x、2*x、2(x+3) 等写法</small></label><label class="field-label">学生答案<input id="answerInput" value="x = 7" required></label><label class="field-label">解题过程 <em>选填</em><textarea id="workInput" rows="4" placeholder="例如：2x = 11 - 3，所以 x = 7"></textarea></label><button class="primary-action" type="submit">下一步：确认题目</button></form>
  </section>`;
}

function confirmView() {
  return `<section class="mobile-page flow-page">${pageHeader("确认识别结果", "检查无误后再开始批改")}${progress(2)}<div class="notice-card"><span>!</span><p><b>请逐题确认</b>数学符号识别可能有误，确认后的内容才会用于批改。</p></div><form id="confirmForm" class="question-confirm-list">${state.drafts.map((draft, index) => `<article class="confirm-card"><div class="card-kicker"><span>第 ${index + 1} 题</span><em>一元一次方程</em></div><label class="field-label">题目<input name="question-${index}" value="${safe(draft.question)}" required></label><label class="field-label">学生答案<input name="answer-${index}" value="${safe(draft.student_answer)}" required></label><label class="field-label">解题过程<textarea name="work-${index}" rows="3">${safe(draft.student_work)}</textarea></label></article>`).join("")}<button class="primary-action" type="submit">确认并开始诊断</button></form></section>`;
}

function processingView() {
  return `<section class="mobile-page processing-page"><div class="processing-visual"><span>x</span><i>+</i><em>?</em></div><span class="eyebrow">AI 正在分析</span><h1>正在寻找错误背后的原因</h1><p>数学工具会验证答案，诊断引擎会定位易错点。</p><div class="processing-steps"><div class="complete"><span>✓</span><b>题目结构检查</b></div><div class="active"><span></span><b>答案与错因分析</b></div><div><span></span><b>生成补弱练习</b></div></div></section>`;
}

function resultView() {
  const correct = state.results.filter((item) => item.is_correct).length;
  const wrong = state.results.length - correct;
  return `<section class="mobile-page result-page">${pageHeader("作业分析", "一元一次方程专项")}<article class="result-overview"><span class="soft-tag">诊断完成</span><h2>${wrong ? `发现 ${wrong} 个需要补强的地方` : "全部正确，完成得很棒"}</h2><p>${wrong ? "别急着看答案，先找到自己从哪一步开始偏离。" : "继续完成变式练习，巩固今天的状态。"}</p><div class="result-stats"><span><b>${state.results.length}</b>共诊断</span><span><b>${correct}</b>正确</span><span><b>${wrong}</b>待订正</span></div></article><div class="question-result-list">${state.results.map((item, index) => `<button class="question-result-card" data-result="${index}"><span class="result-number ${item.is_correct ? "correct" : "wrong"}">${item.is_correct ? "✓" : index + 1}</span><span class="result-main"><small>第 ${index + 1} 题 · ${safe(item.knowledge_point)}</small><b>${safe(item.question)}</b><em>${item.is_correct ? "回答正确" : safe(item.misconception_label)}</em></span><span class="chevron">›</span></button>`).join("")}</div><button class="secondary-action" data-route="home">返回首页</button></section>`;
}

function questionView() {
  const item = state.results[state.selected];
  if (!item) return resultView();
  return `<section class="mobile-page detail-page">${pageHeader("错题诊断", `第 ${state.selected + 1} 题 · ${item.knowledge_point}`)}<article class="equation-card"><span>原题</span><strong>${safe(item.question)}</strong><div><p>你的答案<b>${safe(item.student_answer)}</b></p><p>正确答案<b>${safe(item.correct_answer)}</b></p></div></article><article class="diagnosis-card ${item.is_correct ? "correct" : ""}"><div class="diagnosis-heading"><span>${item.is_correct ? "✓" : "!"}</span><div><small>${item.is_correct ? "本题状态" : "初步错因"}</small><h2>${item.is_correct ? "独立答对" : safe(item.misconception_label)}</h2></div></div><p>${safe(item.feedback)}</p></article><section class="hint-section"><div class="section-title"><div><span>分层提示</span><h2>先想一想，再看下一步</h2></div></div><details><summary><span>提示 1</span>应该从哪里检查？</summary><p>把你的答案代回原方程，检查等号左右两边是否相等。</p></details><details><summary><span>提示 2</span>关键知识点是什么？</summary><p>解方程时，等号两边必须始终进行相同的运算。</p></details><details><summary><span>完整建议</span>查看诊断结论</summary><p>${safe(item.feedback)}</p></details></section><button class="primary-action sticky-action" data-practice>开始三步补弱</button></section>`;
}

function practiceView() {
  const result = state.results[state.selected];
  const item = result?.practice?.[state.practiceIndex];
  if (!item) return questionView();
  return `<section class="mobile-page practice-page">${pageHeader("专项补弱", result.misconception_label || "巩固练习")}<div class="practice-progress"><div><i style="width:${((state.practiceIndex + 1) / result.practice.length) * 100}%"></i></div><span>${state.practiceIndex + 1} / ${result.practice.length}</span></div><span class="stage-pill">${safe(item.stage)}</span><article class="practice-question"><small>解方程</small><strong>${safe(item.question)}</strong></article><form id="practiceForm"><label class="field-label">你的答案<input id="practiceAnswer" placeholder="例如：x = 4" autocomplete="off" required></label><button class="primary-action" type="submit">提交答案</button></form><div class="practice-note"><span>○</span><p>答题后系统会再次验证，并更新“一元一次方程”掌握度。</p></div></section>`;
}

function wrongView() {
  const mistakes = (state.dashboard?.recent_attempts || []).filter((item) => !item.is_correct);
  return `<section class="mobile-page library-page"><header class="simple-header"><div><p>学习档案</p><h1>错题本</h1></div><span>${mistakes.length}</span></header><article class="topic-filter"><span>当前知识点</span><b>一元一次方程</b><p>测试阶段暂时只收录这一类题目</p></article><div class="filter-row"><button class="active">全部错题</button><button>待复测</button><button>已掌握</button></div><div class="wrong-list">${mistakes.length ? mistakes.map(historyRow).join("") : `<div class="full-empty"><span>✓</span><h2>暂时没有错题</h2><p>完成一次错误诊断后，题目会自动进入这里。</p><button class="primary-action" data-start="manual">去测试一题</button></div>`}</div></section>`;
}

function profileView() {
  const { score, attempts, mistake } = scoreInfo();
  const correction = Math.max(20, score - 8);
  const retest = Math.max(10, score - 15);
  return `<section class="mobile-page profile-page"><header class="profile-header"><span class="large-avatar">明</span><div><h1>小明</h1><p>初一 · 一元一次方程测试</p></div></header><article class="profile-score"><div class="mini-ring large" style="--score:${score * 3.6}deg"><strong>${score}</strong><small>掌握度</small></div><div><span>当前知识点</span><h2>一元一次方程</h2><p>累计完成 ${attempts} 次诊断</p></div></article><section class="profile-section"><h2>能力观察</h2><div class="ability-row"><span>答案验证</span><div><i style="width:${score}%"></i></div><b>${score}%</b></div><div class="ability-row"><span>错因修正</span><div><i style="width:${correction}%"></i></div><b>${correction}%</b></div><div class="ability-row"><span>独立复测</span><div><i style="width:${retest}%"></i></div><b>${retest}%</b></div></section><section class="profile-section attention"><span>下一步重点</span><h2>${safe(mistake)}</h2><p>系统会在下一轮练习中优先安排相关变式。</p></section></section>`;
}

const views = { home: homeView, submit: submitView, confirm: confirmView, processing: processingView, result: resultView, question: questionView, practice: practiceView, wrong: wrongView, profile: profileView };

function render() {
  app.innerHTML = (views[state.route] || homeView)();
  bottomNav.classList.toggle("hidden", !["home", "wrong", "profile"].includes(state.route));
  bottomNav.querySelectorAll("button").forEach((button) => button.classList.toggle("active", button.dataset.route === state.route));
  bind();
}

function bind() {
  app.querySelectorAll("[data-back]").forEach((el) => el.onclick = back);
  app.querySelectorAll("[data-route]").forEach((el) => el.onclick = () => go(el.dataset.route));
  app.querySelectorAll("[data-start]").forEach((el) => el.onclick = () => { const mode = el.dataset.start; go("submit"); setTimeout(() => setMode(mode === "manual" ? "manual" : "camera"), 0); });
  app.querySelectorAll("[data-mode]").forEach((el) => el.onclick = () => setMode(el.dataset.mode));
  app.querySelector("#homeworkImage")?.addEventListener("change", selectImage);
  app.querySelector("#uploadButton")?.addEventListener("click", uploadImage);
  app.querySelector("#manualForm")?.addEventListener("submit", prepareDraft);
  app.querySelector("#confirmForm")?.addEventListener("submit", diagnose);
  app.querySelectorAll("[data-result]").forEach((el) => el.onclick = () => { state.selected = Number(el.dataset.result); go("question"); });
  app.querySelector("[data-practice]")?.addEventListener("click", () => { state.practiceIndex = 0; go("practice"); });
  app.querySelector("#practiceForm")?.addEventListener("submit", submitPractice);
  app.querySelectorAll("[data-history]").forEach((el) => el.onclick = () => openHistory(Number(el.dataset.history)));
}

function setMode(mode) {
  document.querySelectorAll("[data-mode]").forEach((el) => el.classList.toggle("active", el.dataset.mode === mode));
  document.querySelector("#cameraMode")?.classList.toggle("active", mode === "camera");
  document.querySelector("#manualForm")?.classList.toggle("active", mode === "manual");
}

function selectImage(event) {
  state.imageFile = event.target.files[0];
  if (!state.imageFile) return;
  if (state.imageUrl) URL.revokeObjectURL(state.imageUrl);
  state.imageUrl = URL.createObjectURL(state.imageFile);
  render();
}

async function uploadImage() {
  if (!state.imageFile) return;
  const button = document.querySelector("#uploadButton");
  button.disabled = true; button.textContent = "正在识别…";
  const body = new FormData(); body.append("student_id", STUDENT_ID); body.append("image", state.imageFile);
  try {
    const data = await api("/api/uploads", { method: "POST", body });
    if (!data.questions?.length) { notify(data.message); setMode("manual"); return; }
    state.drafts = data.questions.map((item) => ({ question: item.question, student_answer: item.student_answer, student_work: item.student_work || "" }));
    go("confirm"); notify("识别完成，请逐题确认");
  } catch (error) { notify(error.message); }
  finally { if (button.isConnected) { button.disabled = false; button.textContent = "上传并识别"; } }
}

function prepareDraft(event) {
  event.preventDefault();
  state.drafts = [{ question: document.querySelector("#questionInput").value.trim(), student_answer: document.querySelector("#answerInput").value.trim(), student_work: document.querySelector("#workInput").value.trim() }];
  go("confirm");
}

async function diagnose(event) {
  event.preventDefault();
  const form = event.currentTarget;
  state.drafts = state.drafts.map((_, index) => ({ question: form.elements[`question-${index}`].value.trim(), student_answer: form.elements[`answer-${index}`].value.trim(), student_work: form.elements[`work-${index}`].value.trim() }));
  state.route = "processing"; render();
  try {
    const start = Date.now();
    state.results = await Promise.all(state.drafts.map((draft) => api("/api/diagnose", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ student_id: STUDENT_ID, ...draft }) })));
    setTimeout(async () => { await loadDashboard(false); go("result"); }, Math.max(0, 900 - (Date.now() - start)));
  } catch (error) { notify(error.message); go("confirm"); }
}

async function submitPractice(event) {
  event.preventDefault();
  const result = state.results[state.selected];
  const question = result.practice[state.practiceIndex];
  const button = event.currentTarget.querySelector("button"); button.disabled = true;
  try {
    const record = await api("/api/retest", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ student_id: STUDENT_ID, question: question.question, student_answer: document.querySelector("#practiceAnswer").value.trim(), student_work: `${question.stage}复测` }) });
    if (!record.is_correct) { notify(`再检查一下：${record.misconception_label}`); button.disabled = false; return; }
    notify("回答正确，继续下一题");
    if (state.practiceIndex < result.practice.length - 1) { state.practiceIndex += 1; setTimeout(render, 350); }
    else { await loadDashboard(false); notify("三步补弱完成，掌握度已更新"); setTimeout(() => go("profile"), 500); }
  } catch (error) { notify(error.message); button.disabled = false; }
}

function openHistory(id) {
  const item = state.dashboard?.recent_attempts?.find((attempt) => attempt.id === id);
  if (!item) return;
  state.results = [item]; state.selected = 0; go("question");
}

async function loadDashboard(update = true) {
  try { state.dashboard = await api(`/api/dashboard/${STUDENT_ID}`); }
  catch (error) { notify(error.message); }
  if (update) render();
}

bottomNav.addEventListener("click", (event) => { const el = event.target.closest("[data-route]"); if (el) go(el.dataset.route); });
window.addEventListener("popstate", () => { state.route = location.hash.slice(1) || "home"; render(); });
loadDashboard();
