# HAIR LAB · 三维发型实验室

中文版静态展示页，包含 头部与发丝重建原理短片及章节导览、可旋转的全量发丝头模、剪前／剪后对比、步骤演示和剪烫反向规划。无需后端或模型权重。

## 预览与部署

在仓库根目录运行 `python tools/preview-site.py`，打开 `http://127.0.0.1:8000/`。预览服务会为 Windows 正确设置 JavaScript 模块的内容类型；请勿直接双击 `index.html`。

提交并推送到 `Gwenstadii/monohair-io` 的 `main` 后，在 **Settings → Pages** 选择 **Deploy from a branch → main → / (root)**。默认项目站地址为 `https://gwenstadii.github.io/monohair-io/`。本地资源使用相对路径，无需构建步骤。

- 内容与导航：`contents/config.yml` 和各节的 Markdown。
- 展示素材：`static/assets/monohair/` 存放经网页优化的 960 × 544 MP4（保留原音轨）、渲染及公开假发样例的派生显示模型。原理短片包含真人拍摄及头部扫描画面。站内交互模型使用人台，不含原始 `.hair` 或私有权重。
- 旋转头模：大波浪长发、分层锁骨发和短卷发可用左右箭头切换。中央头模按需播放预渲染视频，两侧使用静态图。桌面使用 1200 × 1200、30 fps 视频，窄屏使用 640 × 640 版。拖动或选视角时按需加载 80 个独立视角。点击「全量实时 3D」才加载所选头模的发丝模型，切换或返回预览时释放实时渲染资源。
- 步骤演示：首页原理短片下方的视频轮播，支持左右拖动、触屏滑动和方向键切换。六支视频覆盖工作台案例，其中五支按原有操作顺序在通用人台上重渲染。旧地址 `lab.html` 跳转到此处。
- 页面样式：`static/css/project.css`。
- 对比滑杆与短片章节跳转：`static/js/project.js`。剪前／剪后采用公开人台的 173,205 根发丝，按「分层锁骨发」方案离线渲染正面、侧面和背面。
- 反向规划：`contents/planning.md`。展示研究初稿中的方法、单案例测量和限制；未收录仅限组内使用的真人面部渲染。
- 验证：`node --test tests/*.test.js`。

页面基于 [Sen Li 的学术主页模板](https://github.com/senli1073/academic-homepage-template)，保留其 [MIT 许可证](LICENSE)。派生媒体按[原展示材料说明](https://github.com/Snowflake-Pink/monohair-repro/tree/codex/agent-haircut-handover/docs/handover)以 [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) 用于非商业展示，与模板代码分别授权。
