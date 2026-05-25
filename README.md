# RAG Chunk TUI

[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE)

RAG 实验台 Web 前端（Vue 3 + Vite + Tailwind），对接 [rag_chunk_strategy](https://github.com/goodpostidea-tech/rag_chunk_strategy) 的 **`chunk_api:8765`**。

## 仓库关系

本目录为 **独立 Git 仓库**，与后端分仓管理。开发时需同时启动 API。

## 开发

```bash
# 终端 1 — 后端
cd ../rag_chunk_strategy
cp .env.example .env   # 配置 DEEPSEEK_API_KEY 等
uv run uvicorn chunk_api:app --reload --port 8765

# 终端 2 — 前端
cd rag_chunk_tui
cp .env.example .env.development
npm install
npm run dev
```

浏览器：http://localhost:5173  
Vite 将 `/api` 代理到 `http://127.0.0.1:8765`（见 `vite.config.ts`）。

| 文件 | 说明 |
|------|------|
| `.env.example` | 模板，可提交 |
| `.env.development` | 本地开发（`VITE_API_BASE=/api`） |
| `.env.production` | 生产构建 |

## 生产构建

```bash
npm run build
cd ../rag_chunk_strategy && uv run uvicorn chunk_api:app --port 8765
# http://localhost:8765
```

## 功能导航

| 一级模块 | 子页 | 说明 |
|----------|------|------|
| **解析实验** | 单文件对比 / 目录批量 | 多解析器横向对比、指标说明、文本 diff |
| **分块实验** | 策略对比 / 知识库对话 / QA 测试集 / 评测历史 / 索引管理 | LangChain 分块与 RAG 评测 |
| **检索实验** | 方法对比 / 单方法评测 | Dense / BM25 / Hybrid |
| **向量库压测** | 工程压测 | 多后端规模与延迟 |
| **论文语料** | 文献库 | arXiv 抓取与语料管理 |
| **系统配置** | LLM / 视觉模型 / OCR API / Embedding / 向量库 / 分块参数 / 评测 / 可观测性 | 持久化至后端 `data/chunk_lab.db` |

解析器与系统配置对应：

- **`vlm_pdf`** → 系统配置 → **视觉模型**
- **`ocr_api`** → 系统配置 → **OCR API**
- **`ocr_local`** → 直接勾选解析器，无需 API Key

---

## 界面导览（截图）

截图存放在 [`docs/`](docs/)，便于 README 与 GitHub 预览。

### 解析实验

**单文件对比** — 选择解析器、文件路径与可选「文档画像」，运行多解析器横向评测。

![解析实验 — 配置页](docs/parser_ui.png)

支持解析器：`pypdf`、`pymupdf`、`pdfplumber`、`pymupdf4llm`、`docling`、`docx2txt`、`python_docx`、`mammoth`、`vlm_pdf`、`ocr_local`、`ocr_api`。可展开「评测指标说明」查看完整性 / 表格 / 标题等启发式指标的计算方式（相对对比，非绝对金标准）。

**对比结果** — 按综合分排名（默认：完整性 50% + 表格 25% + 标题 25%），展示字符数、耗时与各维度得分；勾选至少两个解析器后可打开细节对比。

![解析实验 — 结果表](docs/parser_result.png)

**细节对比** — 多栏并排展示全文，以第一栏为基准做行级 diff；可切换「突出差异」，颜色区分修改 / 新增行 / 缺失行，并汇总差异统计。

![解析实验 — 细节对比](docs/parser_detail.png)

### 分块实验

**策略对比与评测** — 三步向导：语料 → 分块策略 → 评测。语料支持粘贴文本、论文语料库、本地目录；运行模式包括「分块对比」（仅块数与耗时）、「检索评测」、「完整评测」。

![分块实验 — 策略对比（初始）](docs/chunk_ui.png)

**运行中** — 顶部展示语料字数、已选策略数、最佳 Recall、平均耗时；结果表实时更新各策略的 CHUNKS、均 Token、耗时、Recall@K、Judge 通过率，支持预览分块结果。

![分块实验 — 分块对比进行中](docs/chunk_processing.png)

**检索评测进行中** — 进度条显示当前策略（如 5/8）；表内按 Recall@K 排序，便于在块数与延迟之间权衡选型。

![分块实验 — 检索评测进行中](docs/chunk_processing_2.png)

**知识库对话** — 基于已构建向量索引的多路并排 RAG 对话（如 3 路对比），可调 Top-K；每列展示对应策略的回答与检索引用片段，底部一次提问同步发送到全部策略列。

![分块实验 — 知识库对话](docs/chunk_chat.png)

### 系统配置

统一配置 LLM、视觉模型、OCR API、Embedding、向量库、分块参数、评测与 LangSmith / Langfuse；顶部摘要条展示当前生效组合，支持测试连接、恢复默认与「保存并应用」（写入后端 SQLite 覆盖层，重启后仍保留）。

![系统配置 — 大语言模型](docs/setting.png)

---

## 技术栈

- Vue 3（Composition API + `<script setup>`）
- Vite 5、TypeScript、Tailwind CSS
- 实验 API：`src/api/experimentApi.ts`
- 导航定义：`src/config/navigation.ts`
- 提供商列表：`src/types/llm_providers_models.json`

## Git：应提交 vs 忽略

| 建议提交 | 不要提交 |
|----------|----------|
| `src/`、`docs/*.png`、`LICENSE`、`package.json`、`package-lock.json`、`.env.example` | `node_modules/`、`dist/` |
| 配置文件（`vite.config.ts` 等） | `.env`、`.env.local`（含密钥时） |
| | `*.tsbuildinfo`、`.vite/` |

## 许可证

本项目采用 [Apache License 2.0](LICENSE) 开源协议。Copyright © 2026 [goodpostidea-tech](https://github.com/goodpostidea-tech).
