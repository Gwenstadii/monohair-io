重建回答「头发长什么样」，反向规划回答「从现在的发型出发，要做哪些操作」。下面是研究初稿的一组实验：以波浪长发 `big_wavy1` 为起点、短卷发 `short_curly1` 为目标，在 145,304 根发丝上预测剪发、烫发、定型和干剪后的几何形状。

<div class="planning-score">
<p><span>三视图轮廓 IoU</span><strong aria-label="原发型 0.452，完整方案 0.846">0.452 → 0.846</strong></p>
<p><strong>单案例 · 静态几何预测</strong><br>衡量正面、侧面和顶面与目标轮廓的重合度，不代表卷度、发量或实际剪烫效果。</p>
</div>

### 从目标反推操作

<figure class="planning-flow" aria-label="从目标发型反推剪烫方案的流程">
<div class="planning-intake">
<div class="planning-model">
<img src="static/assets/monohair/portrait-smooth-still.webp" width="640" height="640" loading="lazy" decoding="async" alt="">
<div><span>当前发型</span><strong>波浪长发</strong></div>
</div>
<div class="planning-model">
<img src="static/assets/monohair/portrait-curly-still-sd.webp" width="640" height="640" loading="lazy" decoding="async" alt="">
<div><span>目标发型</span><strong>短卷发</strong></div>
</div>
<div class="planning-align">
<strong><span aria-hidden="true">↔</span> 对齐头部</strong>
<p>把两个发型放到同一头部坐标下，再读取目标的三项特征。</p>
</div>
</div>
<div class="planning-connector" aria-hidden="true"><span></span><span></span><span></span></div>
<ul class="planning-branches" aria-label="由目标特征决定的三类操作参数">
<li>
<img class="planning-illustration" src="static/assets/monohair/planning-curl.webp" width="640" height="288" loading="lazy" decoding="async" alt="螺旋曲线表示发丝的卷曲形状">
<div class="planning-branch-copy">
<h4>卷度 <span aria-hidden="true">→</span> 卷杠规格</h4>
<p>按各区的目标卷度选择卷杠。</p>
</div>
</li>
<li>
<img class="planning-illustration" src="static/assets/monohair/planning-flow-field.webp" width="640" height="288" loading="lazy" decoding="async" alt="一根发丝沿目标方向场延伸">
<div class="planning-branch-copy">
<h4>发流 <span aria-hidden="true">→</span> 定型路径</h4>
<p>沿目标发流调整发丝走向。</p>
</div>
</li>
<li>
<img class="planning-illustration" src="static/assets/monohair/planning-volume.webp" width="640" height="288" loading="lazy" decoding="async" alt="发丝穿出目标发型的体积边界">
<div class="planning-branch-copy">
<h4>占据体积 <span aria-hidden="true">→</span> 参考剪长</h4>
<p>估算发丝离开目标体积的位置，再补偿烫卷后的回缩。</p>
</div>
</li>
</ul>
<div class="planning-connector planning-connector-merge" aria-hidden="true"><span></span><span></span><span></span></div>
<div class="planning-output">
<div><h4>拟合剪法</h4><p>把逐根参考长度拟合成少数常规剪法。剪短不可逆，求解器对剪过头施加更大惩罚。</p></div>
<span class="planning-output-arrow" aria-hidden="true">→</span>
<div><h4>预测并对照目标</h4><p>模拟剪发、烫发、定型和干剪，再将预测轮廓与目标比较。</p></div>
</div>
<figcaption><span>图解取自原理短片</span><a href="#planning-iou">看各方案的轮廓表现 <span aria-hidden="true">↓</span></a></figcaption>
</figure>

<ol class="planning-steps" aria-label="完整方案的四类操作">
<li><span>01</span><strong>剪出大形</strong><small>8 步常规剪法</small></li>
<li><span>02</span><strong>分区烫发</strong><small>5 个分区</small></li>
<li><span>03</span><strong>顺发流定型</strong><small>调整发丝走向</small></li>
<li><span>04</span><strong>干剪修形</strong><small>按预测轮廓收尾</small></li>
</ol>

### 走向和长度一样重要

同一组目标剪长和卷杠参数，只剪加烫得到 **0.632**，完整方案达到 **0.846**。完整方案还包含顺发流定型和干剪，不能把这段差距全部归因于定型。

<figure class="planning-chart" id="planning-iou" aria-labelledby="planning-iou-title">
<figcaption class="planning-chart-head">
<div><h4 id="planning-iou-title">三视图轮廓 IoU</h4><p>正面 · 侧面 · 顶面</p></div>
<div class="planning-delta"><strong>+0.214</strong><span>完整方案相对剪 + 烫</span></div>
</figcaption>
<div class="planning-axis" aria-hidden="true">
<span>方案</span><div class="planning-ticks"><span>0</span><span>0.25</span><span>0.50</span><span>0.75</span><span>1.00</span></div><span>分数</span>
</div>
<ul class="planning-bars" aria-label="各方案的轮廓交并比，范围 0 到 1">
<li><span class="planning-bar-label">原发型</span><div class="planning-bar-track"><meter min="0" max="1" value="0.452" aria-hidden="true">0.452</meter></div><data value="0.452">0.452</data></li>
<li><span class="planning-bar-label">只剪</span><div class="planning-bar-track"><meter min="0" max="1" value="0.588" aria-hidden="true">0.588</meter></div><data value="0.588">0.588</data></li>
<li><span class="planning-bar-label">剪 + 烫</span><div class="planning-bar-track"><meter min="0" max="1" value="0.632" aria-hidden="true">0.632</meter></div><data value="0.632">0.632</data></li>
<li><span class="planning-bar-label">早期方案<small>无定型</small></span><div class="planning-bar-track"><meter min="0" max="1" value="0.758" aria-hidden="true">0.758</meter></div><data value="0.758">0.758</data></li>
<li class="planning-full"><span class="planning-bar-label">完整方案</span><div class="planning-bar-track"><meter min="0" max="1" value="0.846" aria-hidden="true">0.846</meter></div><data value="0.846">0.846</data></li>
<li class="planning-upper"><span class="planning-bar-label">复制目标<small>参考上限</small></span><div class="planning-bar-track"><meter min="0" max="1" value="0.943" aria-hidden="true">0.943</meter></div><data value="0.943">0.943</data></li>
</ul>
<p class="planning-chart-note">斜纹条表示逐根复制目标发丝的几何参考上限。</p>
</figure>

<h3 id="agent-planning">Agent 会找方案，也会找捷径</h3>

单步实验中，Agent 调用几何求解器时做出了接近流水线的剪法，自行填写手法参数的表现较弱。

<div class="planning-agent-media">
<figure class="planning-agent-tools">
<img src="static/assets/monohair/planning-agent-tools.webp" width="960" height="760" loading="lazy" decoding="async" alt="Agent 工具图，预览剪法处于高亮，周围还连接状态检查、建议剪法、应用剪法、设定烫发、评估、撤销和确认">
<figcaption>
<strong>Agent 怎么试剪</strong>
<p>先查看当前发型，预览候选剪法并评估轮廓，再决定应用、撤销还是继续调整。</p>
</figcaption>
</figure>
<figure class="planning-agent-case">
<ol class="planning-agent-frames" aria-label="发型互换案例的三个画面">
<li><img src="static/assets/monohair/planning-agent-target.webp" width="456" height="432" loading="lazy" decoding="async" alt="侧前方视角，目标发型的前区向一侧梳理"><span>目标发型</span></li>
<li><img src="static/assets/monohair/planning-agent-trim.webp" width="456" height="432" loading="lazy" decoding="async" alt="干剪阶段，红色标出待修剪的发丝"><span>干剪修形</span></li>
<li><img src="static/assets/monohair/planning-agent-result.webp" width="456" height="432" loading="lazy" decoding="async" alt="同一侧前方视角，Agent 方案完成后发丝的走向与轮廓"><span>方案结果</span></li>
</ol>
<figcaption>
<div><strong>发型互换 A → B</strong><p>工作台案例 · 通用人台重渲染</p><p>红色标出干剪时待修剪的发丝。</p></div>
<a href="static/assets/monohair/swap-agent.mp4">观看完整演示 <span aria-hidden="true">↗</span></a>
</figcaption>
</figure>
</div>

全流程的分数按相同的干剪约束比较。

| 干剪条件 | 自动流水线 | Agent 最佳单次 |
| :--- | ---: | ---: |
| 每根发丝最多修剪 30&nbsp;mm | 0.789 | 0.810 |
| 无长度限制 | 0.846 | 0.919 |

<aside class="planning-caveat" aria-label="如何解读最高分">
<p><strong>0.919 不是可执行的理发方案。</strong> 这次运行跳过常规剪发和烫发，只做定型与干剪。模型允许定型沿目标发流替换原有波浪，也允许不受限地逐根精剪；两项假设都比现实宽松。</p>
</aside>

**验证范围**：以上结果只覆盖一对发型，未运行发丝动力学，也没有真实剪烫实验。Agent 每种设置仅运行 1–3 次，表中的最佳单次分数不能用来判断稳定性。
