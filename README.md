# 网盘搜 PanSearch

一个**免费、零服务器**的网盘资源聚合搜索工具：一次搜索，同时查询多个资源频道，自动识别 **19 类网盘链接 + 提取码**，并**按网盘名称分类**展示（百度网盘 / 夸克 / 阿里云盘 / 迅雷 / 天翼 / UC / 115 / 123 / 移动云盘 / PikPak / 蓝奏云 / 微云 / 城通 / 坚果云 / Google Drive / OneDrive / MEGA / 磁力 / ed2k）。

主要面向「教程、课程、学习资料」类的分享，默认频道已偏向这类内容。

```
浏览器 ──► Cloudflare Pages（静态前端）
              └─► Pages Functions  /api/search   ← 同一个仓库里的 functions/ 目录
                       ├─► Telegram 公开频道网页预览（t.me/s/频道?q=关键词），并发抓取
                       └─► （可选）PanSou 兼容接口，接入更多站点源
```

- 前端：React + Vite + Tailwind
- 后端：Cloudflare Pages Functions（`functions/`），自带 10 分钟缓存
- 不需要数据库、不需要服务器、不需要 API Key

---

## 一、部署（GitHub + Cloudflare Pages，约 5 分钟）

### 1. 推送代码到 GitHub
把本项目所有文件（包含 `functions/` 目录）上传到你自己的 GitHub 仓库（公开或私有都行）。

```bash
git init
git add .
git commit -m "init"
git branch -M main
git remote add origin https://github.com/你的用户名/你的仓库名.git
git push -u origin main
```

### 2. 在 Cloudflare 创建 Pages 项目
1. 登录 <https://dash.cloudflare.com> → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**
2. 选择刚才的 GitHub 仓库（首次需要授权 Cloudflare 访问 GitHub）
3. 构建设置：

| 项目 | 填写 |
| --- | --- |
| Framework preset | `None`（或 Vite 均可） |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Root directory | 留空 |

4. 点击 **Save and Deploy**，等待 1~2 分钟。完成后得到 `https://xxx.pages.dev`，打开就能用。

> `functions/` 目录会被 Cloudflare **自动识别**成后端接口（`/api/search`、`/api/health`），不需要额外配置。
> 以后只要 `git push`，网站就会自动更新。

### 3. （可选）绑定自己的域名
Pages 项目 → **Custom domains** → 添加域名，按提示解析即可。国内直连 `pages.dev` 可能不稳定，绑定自己的域名通常更好用。

### 不用 Git 的方式（命令行直传）
```bash
npm install
npm run build
npx wrangler pages deploy dist --project-name pan-search
```

---

## 二、可选配置（环境变量）

Cloudflare 控制台 → 你的 Pages 项目 → **Settings → Variables and Secrets**，添加后**重新部署**生效。

| 变量名 | 作用 | 示例 |
| --- | --- | --- |
| `ACCESS_TOKEN` | 访问口令。设置后接口必须带口令（防止被别人盗刷额度）。网页「设置」里填同样的口令即可 | `my-secret-123` |
| `TG_CHANNELS` | 覆盖默认频道列表，逗号分隔 | `jiaocheng,fuliziyuan,leoziyuan` |
| `PANSOU_API` | 接入 [PanSou](https://github.com/fish2018/pansou) 兼容接口（可多个，逗号分隔），可获得更多网站类数据源 | `https://your-pansou.example.com` |
| `MAX_SUBREQUESTS` | 单次搜索最大子请求数（默认 45，适配免费版 50 上限）。付费版可调大以搜索更多频道 | `200` |

> **提示**：想要「只有自己能用」，设置 `ACCESS_TOKEN`，然后在网页右上角「设置」里填写口令。

### 增加 / 更换搜索的频道
有两种方式：
- **临时**：网页右上角「设置」→「自定义 Telegram 频道」，填频道用户名（`t.me/s/` 后面那段）。仅保存在你的浏览器。
- **永久**：修改 `functions/_lib/core.ts` 里的 `DEFAULT_CHANNELS`，或设置环境变量 `TG_CHANNELS`。

频道是否可用，用浏览器打开 `https://t.me/s/频道名?q=教程`，能看到消息列表即可（部分频道关闭了网页预览，就搜不到）。

---

## 三、使用方法

1. 打开网站，输入关键词，如 `Python 教程`、`剪映 教程`、`考研 资料`。
2. **多个关键词用空格分隔**：结果必须同时包含所有词，越多越精确。
3. 左侧（手机上是顶部）按网盘切换：夸克 / 百度 / 阿里 …… 每个标签后面是条数。
4. 每条结果：
   - **打开链接**：新窗口打开（百度网盘会自动带上提取码）
   - **提取码**：点击即可复制
   - **复制链接+码**：一键复制「链接 + 提取码」
   - 右下角频道名可点击，跳到原帖查看评论 / 失效反馈
5. 顶部可以「结果内过滤」、按「相关度 / 最新」排序。
6. 支持直接用链接搜索：`https://你的域名/?q=python教程`

### 接口调用（也可以给脚本、机器人用）
```
GET /api/search?q=python 教程
    &types=baidu,quark      # 可选，只返回指定网盘
    &pages=2                # 可选，1~3，每个频道翻几页
    &channels=a,b,c         # 可选，临时指定频道
    &refresh=1              # 可选，跳过缓存
    &token=xxx              # 设置了 ACCESS_TOKEN 时需要（或请求头 X-Token）

GET /api/health             # 查看当前频道、是否需要口令
```
返回 JSON：`groups[]`（按网盘分类，每组含 `items[]`：标题、链接、提取码、标签、来源、时间）。

---

## 四、本地开发与测试

```bash
npm install

# 1) 后端核心逻辑测试（单元测试 + 真实联网搜索，需要能访问 t.me）
npx tsx scripts/test-core.ts "python 教程"

# 2) 前后端一起本地运行（模拟 Cloudflare Pages）
npm run build
npx wrangler pages dev dist
# 打开 http://localhost:8788

# 3) 只调前端界面（没有后端，点「先看看界面」可预览示例数据）
npm run dev
```

---

## 五、常见问题

**Q：搜不到 / 结果很少？**
换更短、更通用的关键词；在「设置」里开启「深度搜索」；或增加自定义频道。资源本身是否被这些频道收录决定了结果多少。

**Q：免费版有限制吗？**
Cloudflare 免费版每次请求最多 50 个子请求，所以默认最多并发搜索 25 个频道（每频道 1 页）。免费版每天 10 万次请求，个人使用绰绰有余。开启「深度搜索」后每个频道翻 2 页，频道数会自动减少到约 22 个。

**Q：部分频道显示「失败」？**
Telegram 偶尔限流或频道关闭了网页预览，不影响其他频道。点结果顶部的「xx 个来源」可以看到每个频道的状态。

**Q：部署后页面提示「未检测到搜索后端」？**
说明 `functions/` 没有被部署。请确认：① 仓库根目录有 `functions/` 文件夹；② 创建的是 **Pages** 项目（不是 Workers）；③ 构建输出目录是 `dist`。也可以访问 `/api/health` 检查。

**Q：国内访问？**
搜索由 Cloudflare 的服务器去访问 Telegram，所以**你本机不需要科学上网**，只需要能打开你的 Pages 域名。

---

## 免责声明
本工具只检索公开网页上的分享链接，不存储、不托管任何文件。资源版权归原作者所有，请遵守当地法律法规，仅用于学习交流，请在下载后 24 小时内删除。
