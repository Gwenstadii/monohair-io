从影像里的发丝纹理出发，看系统如何估计发丝方向、重建三维曲线，再用几何操作预测剪烫后的发型。

<figure class="principles-film">
<video controls playsinline preload="none" width="3840" height="2160" poster="static/assets/monohair/hair-principles-poster.jpg" src="static/assets/monohair/hair-principles-4k.mp4" aria-label="发丝重建原理短片"></video>
<figcaption><span>4K UHD · 03:08 · 含原配乐</span><a href="static/assets/monohair/hair-principles-4k.mp4">单独打开视频 ↗</a></figcaption>
</figure>

<div class="principles-guide">
<h3>短片导览</h3>
<ol class="principles-chapters">
<li>
<a href="static/assets/monohair/hair-principles-4k.mp4#t=10">
<img src="static/assets/monohair/principles-direction.jpg" width="960" height="540" alt="" loading="lazy" decoding="async">
<span class="chapter-time"><span aria-hidden="true">▶</span> 00:10</span>
<strong>从纹理读出发丝方向</strong>
</a>
<p>用不同角度的滤波器扫描局部纹理，把响应最强的角度作为画面中这一小段发丝的走向。</p>
</li>
<li>
<a href="static/assets/monohair/hair-principles-4k.mp4#t=26">
<img src="static/assets/monohair/principles-tracing.jpg" width="960" height="540" alt="" loading="lazy" decoding="async">
<span class="chapter-time"><span aria-hidden="true">▶</span> 00:26</span>
<strong>从多个视角重建三维发丝</strong>
</a>
<p>结合不同视角约束空间方向，由网络估计遮挡区域哪里有头发、发丝朝哪里走，再沿方向场追踪出发丝曲线。</p>
</li>
<li>
<a href="static/assets/monohair/hair-principles-4k.mp4#t=80">
<img src="static/assets/monohair/principles-cutting.jpg" width="960" height="540" alt="" loading="lazy" decoding="async">
<span class="chapter-time"><span aria-hidden="true">▶</span> 01:20</span>
<strong>用几何预测剪烫后的形状</strong>
</a>
<p>剪发用裁剪面确定保留长度，烫发改变曲线的卷曲形状，定型沿目标发流调整发丝走向。</p>
</li>
</ol>
</div>
