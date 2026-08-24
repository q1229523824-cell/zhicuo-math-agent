const STUDENT_ID = "demo-student";

const form = document.querySelector("#diagnoseForm");
const uploadForm = document.querySelector("#uploadForm");
const resultEmpty = document.querySelector("#resultEmpty");
const resultContent = document.querySelector("#resultContent");
const toast = document.querySelector("#toast");

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  window.setTimeout(() => toast.classList.remove("show"), 3000);
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>'"]/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;"
  })[char]);
}

async function api(url, options = {}) {
  const response = await fetch(url, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || "请求失败，请稍后重试");
  return data;
}

document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((item) => item.classList.toggle("active", item === tab));
    document.querySelectorAll(".tab-pane").forEach((pane) => {
      pane.classList.toggle("active", pane.dataset.pane === tab.dataset.tab);
    });
  });
});

document.querySelector("#homeworkImage").addEventListener("change", (event) => {
  const file = event.target.files[0];
  if (file) document.querySelector(".dropzone b").textContent = file.name;
});

function renderResult(result) {
  resultEmpty.classList.add("hidden");
  resultContent.classList.remove("hidden");
  const practice = result.practice.map((item, index) => `
    <div class="practice-item">
      <span>${escapeHtml(item.stage)}</span>
      <code>${escapeHtml(item.question)}</code>
      <button type="button" class="answer-toggle" data-answer="answer-${index}">查看答案</button>
      <div id="answer-${index}" class="answer hidden">${escapeHtml(item.answer)}</div>
    </div>`).join("");
  resultContent.innerHTML = `
    <div class="result-banner ${result.is_correct ? "correct" : ""}">
      <small>${result.is_correct ? "回答正确" : escapeHtml(result.misconception_label)}</small>
      <strong>${escapeHtml(result.correct_answer)}</strong>
    </div>
    <div class="feedback-box">${escapeHtml(result.feedback)}</div>
    <h3 class="practice-title">接下来这样补强</h3>
    <div class="practice-list">${practice}</div>`;
  resultContent.querySelectorAll(".answer-toggle").forEach((button) => {
    button.addEventListener("click", () => {
      const answer = document.getElementById(button.dataset.answer);
      answer.classList.toggle("hidden");
      button.textContent = answer.classList.contains("hidden") ? "查看答案" : "收起答案";
    });
  });
  document.querySelector("#resultPanel").scrollIntoView({ behavior: "smooth", block: "start" });
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = form.querySelector("button[type=submit]");
  button.disabled = true;
  try {
    const result = await api("/api/diagnose", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        student_id: STUDENT_ID,
        question: document.querySelector("#question").value,
        student_answer: document.querySelector("#studentAnswer").value,
        student_work: document.querySelector("#studentWork").value,
      }),
    });
    renderResult(result);
    await loadDashboard();
    showToast("诊断完成，知识画像已更新");
  } catch (error) {
    showToast(error.message);
  } finally {
    button.disabled = false;
  }
});

uploadForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const file = document.querySelector("#homeworkImage").files[0];
  if (!file) return;
  const body = new FormData();
  body.append("student_id", STUDENT_ID);
  body.append("image", file);
  const button = uploadForm.querySelector("button[type=submit]");
  button.disabled = true;
  try {
    const result = await api("/api/uploads", { method: "POST", body });
    showToast(result.message);
    if (result.questions?.length) {
      const first = result.questions[0];
      document.querySelector('[data-tab="manual"]').click();
      document.querySelector("#question").value = first.question;
      document.querySelector("#studentAnswer").value = first.student_answer;
      document.querySelector("#studentWork").value = first.student_work;
    }
  } catch (error) {
    showToast(error.message);
  } finally {
    button.disabled = false;
  }
});

function renderDashboard(data) {
  const masteryList = document.querySelector("#masteryList");
  const historyList = document.querySelector("#historyList");
  if (data.mastery.length) {
    masteryList.innerHTML = data.mastery.map((item) => `
      <div class="mastery-row">
        <div class="mastery-meta"><span>${escapeHtml(item.knowledge_point)}</span><b>${item.score}%</b></div>
        <div class="progress"><div style="width: ${item.score}%"></div></div>
        <small>${item.last_misconception ? `最近需注意：${escapeHtml(item.last_misconception)}` : "状态良好，继续保持"}</small>
      </div>`).join("");
    const main = data.mastery[0];
    const angle = Math.max(0, Math.min(100, main.score)) * 3.6;
    const ring = document.querySelector("#heroScore");
    ring.style.background = `conic-gradient(var(--green) ${angle}deg, var(--green-light) 0)`;
    ring.querySelector("span").textContent = main.score;
    document.querySelector("#scoreMessage").textContent = `${main.knowledge_point} · 已完成 ${main.total_attempts} 次诊断`;
  } else {
    masteryList.innerHTML = '<p class="muted">还没有诊断数据</p>';
  }
  if (data.recent_attempts.length) {
    historyList.innerHTML = data.recent_attempts.slice(0, 5).map((item) => `
      <div class="history-item">
        <span class="history-status ${item.is_correct ? "correct" : ""}">${item.is_correct ? "✓" : "!"}</span>
        <div><b>${escapeHtml(item.question)}</b><small>${item.is_correct ? "独立答对" : escapeHtml(item.misconception_label)}</small></div>
        <time>${new Date(item.created_at).toLocaleDateString("zh-CN")}</time>
      </div>`).join("");
  } else {
    historyList.innerHTML = '<p class="muted">完成题目后会出现在这里</p>';
  }
}

async function loadDashboard() {
  try {
    renderDashboard(await api(`/api/dashboard/${STUDENT_ID}`));
  } catch (error) {
    showToast(error.message);
  }
}

document.querySelector("#refreshDashboard").addEventListener("click", loadDashboard);
loadDashboard();

