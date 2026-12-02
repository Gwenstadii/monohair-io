# HAIR LAB · 三维发型实验室

中文版静态展示页，包含 4K 发丝原理短片、可旋转的全量发丝头模、剪前／剪后对比、剪烫反向规划和复现指标。无需后端或模型权重。

## 预览与部署

在仓库根目录运行 `python tools/preview-site.py`，打开 `http://127.0.0.1:8000/`。预览服务会为 Windows 正确设置 JavaScript 模块的内容类型；请勿直接双击 `index.html`。

提交并推送到 `Gwenstadii/monohair-io` 的 `main` 后，在 **Settings → Pages** 选择 **Deploy from a branch → main → / (root)**。默认项目站地址为 `https://gwenstadii.github.io/monohair-io/`。本地资源使用相对路径，无需构建步骤。

- 内容与导航：`contents/config.yml` 和各节的 Markdown。
- 展示素材：`static/assets/monohair/` 存放经网页优化的 4K MP4（保留原音轨）、渲染及公开假发样例的派生显示模型。不含真人头模、原始 `.hair` 或私有权重。
- 旋转头模：`static/js/portrait.js`。沿用工作台的自然高光发丝材质和全量显示曲线（保留 173,205 根发丝，简化内部采样点）；WebGL 不可用时可拖动 36 帧预渲染的 360° 预览。可用 `python tools/export-portrait.py <复现仓库路径> static/assets/monohair/portrait.bin.gz` 重新导出。
- 页面样式：`static/css/project.css`。
- 对比滑杆与视频切换：`static/js/project.js`；对比图沿用交接材料的 `simulated_comparison.png`。
- 反向规划：`contents/planning.md`。展示研究初稿中的方法、单案例测量和限制；未收录仅限组内使用的真人面部渲染。
- 验证：`node --test tests/*.test.js`。

页面基于 [Sen Li 的学术主页模板](https://github.com/senli1073/academic-homepage-template)，保留其 [MIT 许可证](LICENSE)。派生媒体按[原展示材料说明](https://github.com/Snowflake-Pink/monohair-repro/tree/codex/agent-haircut-handover/docs/handover)以 [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) 用于非商业展示，与模板代码分别授权。
