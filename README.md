# 每日 AI 资讯推荐网站 MVP

一个基于 Next.js App Router 的每日 AI 早报 MVP。项目会通过 Vercel Cron 定时调用 `/api/cron/daily-ai-news`，抓取 RSS、arXiv 和 Hacker News 内容，使用 OpenAI 兼容的大模型 API 做中文摘要、分类和重要性评分，并写入 Supabase PostgreSQL。

## 功能

- 首页展示每日 AI 资讯早报
- 今日重点 3 条
- 产品/模型动态、论文速递、开源项目、产业动态
- 文章详情页展示标题、来源、发布时间、AI 摘要、推荐理由、评分和原文链接
- Cron API：`/api/cron/daily-ai-news`
- 生成后可选导出 `public/latest.html` 静态快照
- 生成后可选推送到邮箱、企业微信群机器人、PushPlus 或 Server酱
- 数据源模块化，便于新增 RSS、API、网页抓取等 source
- 模型 API 通过环境变量配置，可替换为百炼、Kimi、DeepSeek 等 OpenAI 兼容接口

## 默认信息来源

默认更偏“AI 新闻、产品、模型和行业动态”，论文只作为补充：

- 模型/产品官方：OpenAI News、Google AI Blog、Hugging Face Blog、NVIDIA Technical Blog
- AI 新闻媒体：The Decoder、TechCrunch AI、The Verge AI、VentureBeat AI、MIT Technology Review AI
- 语音/音频 AI：Hugging Face ASR/TTS/audio 模型、GitHub 语音开源项目、arXiv 音频语音论文，覆盖语音识别、语音合成、声音克隆、语音智能体、实时转写和说话人分离等方向
- 互联网/开发者动态：Product Hunt、Ars Technica Technology Lab
- 技术社区：Hacker News 热门 AI 相关内容、GitHub 新开源项目
- 新模型：Hugging Face 新模型和高关注模型
- 论文补充：arXiv `cs.AI`、`cs.CL`、`cs.LG`、`stat.ML`，以及语音相关 `eess.AS`、`cs.SD`、`cs.MM`

`AI_NEWS_TRACKED_KEYWORDS` 会提高特定产品、模型、公司、开源项目或事件类型的排序权重。默认更偏模型发布、开源、agent、workflow 和语音/音频 AI：

```bash
AI_NEWS_TRACKED_KEYWORDS=agent,workflow,github,open source,open-source,model release,new model,speech,voice,audio,tts,asr,speech-to-text,text-to-speech,voice agent,voice cloning,开源,工作流,模型发布,语音,音频,语音识别,语音合成,语音大模型,语音智能体,声音克隆,转写,同传,下架,停止
```

如果你还关心 Kimi、DeepSeek、Qwen、Manus、Cursor、某个具体模型或项目，可以追加：

```bash
AI_NEWS_TRACKED_KEYWORDS=agent,workflow,github,open source,open-source,model release,new model,speech,voice,audio,tts,asr,speech-to-text,text-to-speech,voice agent,voice cloning,开源,工作流,模型发布,语音,音频,语音识别,语音合成,语音大模型,语音智能体,声音克隆,转写,同传,下架,停止,kimi,deepseek,qwen,manus,cursor
```

微信公众号本身通常没有稳定开放 RSS。推荐两种做法：

- 找到对应媒体或公众号的 RSSHub 路由后，加入 `EXTRA_RSS_FEEDS_JSON`
- 使用你信任的新闻聚合源、newsletter 或媒体 RSS

示例：

```bash
EXTRA_RSS_FEEDS_JSON='[{"name":"Custom AI Feed","url":"https://example.com/feed.xml","categoryHint":"industry","sourceScore":8,"limit":6}]'
```

B 站、小红书、公众号等平台如果要自动抓，建议优先使用 RSSHub 或你自己的聚合服务生成 RSS，再放进 `EXTRA_RSS_FEEDS_JSON`。直接爬这些平台通常会遇到登录态、反爬、内容稳定性和版权边界问题。

## 项目结构

```txt
app/
  api/cron/daily-ai-news/route.ts  Cron 入口
  articles/[id]/page.tsx           文章详情页
  page.tsx                         首页
components/
  ui/                              shadcn/ui 风格基础组件
  news-card.tsx                    资讯卡片
  news-section.tsx                 分类区块
lib/
  ai/openai-compatible.ts          OpenAI 兼容摘要模块
  db/                              Supabase client、类型和 repository
  news/
    sources/                       RSS、arXiv、Hacker News source
    digest.ts                      每日 digest 生成任务
    dedupe.ts                      URL 归一化与去重
scripts/
  schema.sql                       Supabase 建表 SQL
vercel.json                        Vercel Cron 配置
```

## 本地运行

```bash
npm install
cp .env.example .env.local
npm run dev
```

打开 `http://localhost:3000`。

如果需要从同一局域网的其他设备访问，项目默认会监听 `0.0.0.0`。先查看本机 IP：

```bash
ip addr
```

然后访问：

```text
http://你的Ubuntu机器IP:3000
```

本地手动生成早报：

```bash
curl "http://localhost:3000/api/cron/daily-ai-news?secret=change-me"
```

局域网访问时也可以使用 IP：

```bash
curl "http://你的Ubuntu机器IP:3000/api/cron/daily-ai-news?secret=change-me"
```

开发环境首页也会显示“重新生成”按钮，点击后会在服务端重新抓取、摘要并刷新当天 digest。也可以直接调用：

```bash
curl -X POST "http://localhost:3000/api/admin/regenerate"
```

每次 cron 或手动重新生成完成后，本地默认会额外写入一份静态 HTML 快照：

```text
public/latest.html
```

也可以不重新抓取新闻，只把数据库中的最新早报导出为 HTML：

```bash
curl -X POST "http://localhost:3000/api/admin/export-latest-html"
```

这个 HTML 是“快照”，适合双击打开或临时分享。它不会自己抓新闻、调用模型或定时更新。

如果只想测试通知推送，不重新抓取新闻，可以发送数据库里的最新早报：

```bash
curl -X POST "http://localhost:3000/api/admin/send-latest-report"
```

## 环境变量

复制 `.env.example` 到 `.env.local` 后填写：

```bash
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
CRON_SECRET=
AI_API_BASE_URL=
AI_API_KEY=
AI_MODEL=
AI_USE_JSON_RESPONSE_FORMAT=false
FALLBACK_AI_API_BASE_URL=
FALLBACK_AI_API_KEY=
FALLBACK_AI_MODEL=
AI_REQUEST_TIMEOUT_MS=45000
DIGEST_TIME_ZONE=Asia/Shanghai
AI_NEWS_MAX_ITEMS_PER_RUN=36
HN_STORY_SCAN_LIMIT=60
ARXIV_MAX_RESULTS=4
ARXIV_SPEECH_MAX_RESULTS=4
ENABLE_MANUAL_REGENERATE=false
AI_NEWS_TRACKED_KEYWORDS=agent,workflow,open source,open-source,model release,new model,speech,voice,audio,tts,asr,speech-to-text,text-to-speech,voice agent,voice cloning,开源,工作流,模型发布,语音,音频,语音识别,语音合成,语音大模型,语音智能体,声音克隆,转写,同传,下架,停止
AI_NEWS_EXCLUDE_KEYWORDS=pumpfun,pump.fun,meme coin,memecoin,solana trading,crypto trading,sniper bot,auto-sell,airdrop,casino,博彩,擦边,币圈,土狗,撸空投
EXTRA_RSS_FEEDS_JSON=
GITHUB_REPO_TOPICS=llm,ai-agent,rag,mcp,generative-ai,automatic-speech-recognition,text-to-speech,speech-to-text,voice-agent,speech-recognition
GITHUB_REPO_LOOKBACK_DAYS=14
GITHUB_REPO_LIMIT=8
GITHUB_REPO_MIN_STARS=80
GITHUB_TOKEN=
HF_MODEL_LIMIT=12
HF_AUDIO_MODEL_LIMIT=12
REPORT_STATIC_HTML_ENABLED=
REPORT_STATIC_HTML_PATH=
REPORT_PUBLIC_URL=
RESEND_API_KEY=
REPORT_EMAIL_FROM=
REPORT_EMAIL_TO=
WECHAT_WORK_BOT_WEBHOOK_URL=
PUSHPLUS_TOKEN=
SERVERCHAN_SENDKEY=
WECHAT_MARKDOWN_MAX_LENGTH=3500
DINGTALK_BOT_WEBHOOK_URL=
DINGTALK_BOT_SECRET=
DINGTALK_BOT_KEYWORD=
DINGTALK_MARKDOWN_MAX_LENGTH=4500
```

OpenAI 兼容接口示例：

- OpenAI：`https://api.openai.com/v1`
- DeepSeek：`https://api.deepseek.com/v1`
- Kimi：`https://api.moonshot.cn/v1`
- 阿里云百炼 DashScope 兼容模式：`https://dashscope.aliyuncs.com/compatible-mode/v1`

`AI_MODEL` 填对应供应商支持的模型名称。没有配置 `AI_API_KEY` 或 `AI_MODEL` 时，cron 会使用本地启发式摘要兜底，便于先跑通流程。

如果主模型额度不足或调用失败，可以配置备用 OpenAI 兼容模型：

```bash
FALLBACK_AI_API_BASE_URL=https://api.deepseek.com/v1
FALLBACK_AI_API_KEY=你的备用模型key
FALLBACK_AI_MODEL=deepseek-chat
```

也可以换成 Kimi、百炼或其他兼容 `/chat/completions` 的服务。主模型失败后会自动尝试备用模型；如果两个都失败，才使用本地中文模板兜底。

### 邮箱、微信和钉钉推送

每天早报生成后会读取以下环境变量。配置哪个通道，就发送到哪个通道；都不配置则只入库和更新网页。

推送内容默认只包含“今日 10 条速览”的中文总结、文章时间、评分和原文链接。完整网页地址可通过 `REPORT_PUBLIC_URL` 配置：

```bash
REPORT_PUBLIC_URL=http://你的服务器IP:3002
```

邮箱推荐先用 Resend，项目内不需要新增 npm 包：

```bash
RESEND_API_KEY=你的 Resend API Key
REPORT_EMAIL_FROM=AI News <onboarding@resend.dev>
REPORT_EMAIL_TO=yourname@example.com
```

微信有几个可落地选项：

```bash
# 企业微信群机器人 Webhook，适合发到一个群里
WECHAT_WORK_BOT_WEBHOOK_URL=https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=xxx

# PushPlus，适合通过公众号通知到个人微信
PUSHPLUS_TOKEN=你的 PushPlus token

# Server酱，适合通过公众号通知到个人微信
SERVERCHAN_SENDKEY=你的 Server酱 sendkey
```

钉钉推荐创建一个只有你自己的群，然后添加“自定义机器人”。填入 Webhook：

```bash
DINGTALK_BOT_WEBHOOK_URL=https://oapi.dingtalk.com/robot/send?access_token=xxx
```

如果机器人安全设置里开启了“加签”，还需要填：

```bash
DINGTALK_BOT_SECRET=SECxxxxxxxx
```

如果开启了“自定义关键词”，可以把该关键词填入：

```bash
DINGTALK_BOT_KEYWORD=你的关键词
```

更简单的做法是在钉钉机器人安全设置里添加关键词 `AI` 或 `早报`，因为推送标题会包含“每日 AI 资讯早报”。

普通个人微信号没有官方开放接口让网站直接私聊推送。实际使用时，推荐二选一：

- 想稳定群通知：用企业微信群机器人。
- 想个人微信收到提醒：用 PushPlus 或 Server酱。

`public/latest.html` 适合本地使用。Vercel 的运行时文件系统不是持久存储，部署后不要依赖它保存 HTML 文件；线上应主要依赖网页、数据库和邮件/微信推送。

## 创建 Supabase 表

1. 创建 Supabase 项目。
2. 打开 Supabase SQL Editor。
3. 打开 [scripts/schema.sql](./scripts/schema.sql)，复制全部 SQL 到 SQL Editor 后点击 Run。
4. 在 `.env.local` 或 Vercel 环境变量中配置：
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`

不要在 shell 里直接输入 `scripts/schema.sql`，它不是可执行脚本。如果你已经配置好 Supabase/Postgres 连接串，也可以用 `psql` 执行：

```bash
psql "$DATABASE_URL" -f scripts/schema.sql
```

SQL 会创建：

- `articles`：原始文章、摘要、推荐理由、分类、评分
- `daily_digests`：每日 digest、今日重点和分类文章 ID
- RLS 只开放 `select`，写入使用 service role key

## 部署到 Vercel

1. 将项目推送到 Git 仓库。
2. 在 Vercel 导入项目。
3. 在 Vercel Project Settings 配置所有环境变量。
4. 部署后访问首页。
5. 可在浏览器或终端手动触发一次：

```bash
curl "https://your-domain.vercel.app/api/cron/daily-ai-news?secret=$CRON_SECRET"
```

## 配置 Cron

`vercel.json` 已配置：

```json
{
  "crons": [
    {
      "path": "/api/cron/daily-ai-news",
      "schedule": "0 0 * * *"
    }
  ]
}
```

Vercel Cron 使用 UTC 时间。当前配置 `0 0 * * *` 对应北京时间每天 08:00。若希望按其他时区的早上 8 点执行，请把 cron 表达式换算成 UTC。

也就是说，部署到 Vercel 后，不需要你本地一直开着 `npm run dev` 终端。每天北京时间 08:00，Vercel 会自动请求 `/api/cron/daily-ai-news`，生成早报并按已配置通道推送。

生产环境建议设置 `CRON_SECRET`。接口支持两种校验方式：

- Header：`Authorization: Bearer <CRON_SECRET>`
- Query：`?secret=<CRON_SECRET>`

首页“重新生成”按钮默认只在开发环境显示。如果确实要在 Vercel 生产环境开放这个按钮，可设置：

```bash
ENABLE_MANUAL_REGENERATE=true
```

生产环境公开开放手动重跑可能产生模型 API 费用，正式上线前建议改成后台鉴权入口。

## 新增数据源

在 `lib/news/sources/` 下新增实现：

```ts
import type { NewsSource } from "@/lib/news/types";

export const mySource: NewsSource = {
  name: "my-source",
  async fetch() {
    return [];
  }
};
```

然后在 `lib/news/index.ts` 的 `SOURCES` 数组中加入即可。
