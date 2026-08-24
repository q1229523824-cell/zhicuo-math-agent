# 知错：数学学习诊断 Agent

一个面向初中数学的一元一次方程 MVP。它不是单纯的聊天机器人，而是把作业诊断、错因分类、补弱练习、复测和知识画像串成学习闭环。

## 已实现

- 移动端优先的作业类应用界面与底部导航
- 首页、提交作业、识别确认、作业结果、错题诊断、专项补弱和学习画像流程
- 手动录入题目、答案和解题过程
- 使用 SymPy 验证一元一次方程答案
- 识别移项符号、去括号、分数运算、基础运算和概念错误
- 为每次诊断生成引导题、同类题和复测题
- 使用 SQLite 保存学生诊断记录和知识点掌握度
- 展示最近诊断、掌握度和后续易错点预告
- 上传 JPG、PNG、WebP 作业图片
- 配置 OpenAI API Key 后，通过 Responses API 提取图片里的题目、答案和步骤
- 图片识别结果先进入学生确认环节，不直接批改
- 一元一次方程错题本和三阶段补弱交互

## 本地运行

需要 Python 3.11 或更高版本。

```powershell
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python -m uvicorn app.main:app --reload
```

然后访问 <http://127.0.0.1:8000>。API 文档位于 <http://127.0.0.1:8000/docs>。

## 启用图片自动识别

PowerShell 当前会话中设置：

```powershell
$env:OPENAI_API_KEY="你的 API Key"
$env:OPENAI_MODEL="gpt-5.6-luna"
.venv\Scripts\python -m uvicorn app.main:app --reload
```

请勿把 API Key 写入前端或提交到 Git。`.env` 已被忽略，但当前版本不会自动读取 `.env`；生产环境应从密钥管理服务注入环境变量。

按照官方 OpenAI 文档，Responses API 可以接收文本或图片输入，并生成文本或结构化 JSON 输出。本项目使用 JSON Schema 约束作业识别结果，并将 `store` 设为 `false`。

## 测试

```powershell
.venv\Scripts\python -m pytest -q
```

## 当前边界

- 只处理未知数为 `x` 的一元一次方程
- 支持 `2x`、`2*x` 和 `2(x+3)` 等常见输入方式
- 暂不处理几何证明、应用题、多个未知数、无解或无数解
- 错因分类是规则诊断结果，需要结合学生解题步骤与教师复核
- 图片识别属于转录辅助；最终题目和学生答案必须由学生确认

## 下一步

1. 增加整页作业的题目切分和逐题确认界面。
2. 建立教材章节—知识点—前置知识—常见误区数据表。
3. 增加教师后台和班级薄弱点统计。
4. 把规则生成练习升级为“题目生成 + 程序验题 + 教师审核”。
5. 增加登录、角色权限、图片生命周期和未成年人隐私策略。
