# RAG Chunk TUI

RAG 实验台 Web 前端（Vue 3 + Vite + Tailwind），对接 [rag_chunk_strategy](../rag_chunk_strategy/README.md) 的 **`chunk_api:8765`**。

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
cp .env.example .env.development   # 或沿用已有 .env.development
npm install
npm run dev
```

浏览器：http://localhost:5173  
Vite 将 `/api` 代理到 `http://127.0.0.1:8765`（见 `vite.config.ts`）。

环境变量：

| 文件 | 说明 |
|------|------|
| `.env.example` | 模板，可提交 |
| `.env.development` | 本地开发（默认 `VITE_API_BASE=/api`） |
| `.env.production` | 生产构建（相对 API 根路径） |

`.env*` 含密钥时勿提交；当前模板仅含 `VITE_API_BASE`，仍建议用 `.env.example` 复制。

## 生产构建

```bash
npm run build
```

产物在 `dist/`。由后端挂载静态资源：

```bash
cd ../rag_chunk_strategy
uv run uvicorn chunk_api:app --port 8765
# http://localhost:8765
```

## 功能导航

| 一级模块 | 子页 | 说明 |
|----------|------|------|
| **解析实验** | 单文件对比 / 目录批量 | 多解析器横向对比、指标说明、文本 diff；支持 `vlm_pdf`、`ocr_local`、`ocr_api` |
| **分块实验** | 策略对比 / 知识库对话 / QA 测试集 / 评测历史 / 索引管理 | LangChain 分块策略与 RAG 评测 |
| **检索实验** | 方法对比 / 单方法评测 | Dense / BM25 / Hybrid |
| **向量库压测** | 工程压测 | 多后端规模与延迟 |
| **论文语料** | 文献库 | arXiv 抓取与语料管理 |
| **系统配置** | LLM / **视觉模型** / **OCR API** / Embedding / 向量库 / 分块参数 / 评测 / 可观测性 | 保存至后端 `data/chunk_lab.db` 覆盖层 |

解析器与配置的对应关系：

- **`vlm_pdf`** → 系统配置 → **视觉模型**
- **`ocr_api`** → 系统配置 → **OCR API**（服务商、Key、区域等）
- **`ocr_local`** → 无需 API Key；依赖本机 RapidOCR 或 Tesseract

提供商列表：`src/types/llm_providers_models.json`。

## Git：应提交 vs 忽略

| 建议提交 | 不要提交 |
|----------|----------|
| `src/`、`package.json`、`package-lock.json`、`.env.example` | `node_modules/`、`dist/` |
| 配置文件（`vite.config.ts`、`tailwind.config.ts` 等） | `.env`、`.env.local`（若含私有配置） |
| | `*.tsbuildinfo`、`.vite/`、`.claude/` |

## 技术栈

- Vue 3（Composition API + `<script setup>`）
- Vite 5、TypeScript、Tailwind CSS
- 实验 API 封装：`src/api/experimentApi.ts`
