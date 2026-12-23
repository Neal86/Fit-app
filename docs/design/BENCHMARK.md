# OkiFit · 同行公开截图与九项评分

2026-12-23 · 公开资料评审 · 设计规范见 [UI-SPEC.md](UI-SPEC.md)。竞品图为来源网站的原图链接，归各权利人所有。公开 App Store 宣传图、帮助中心和第三方历史截图的版本、地区、订阅资格和视口可能不同。每行的同行分是所列可见参照中能比较并评分的最高值，代表当前观察范围。Noom Welli 的产品说明另见 [官方帮助](https://www.noom.com/support/faqs/coach-and-community/2025/10/what-can-i-ask-my-coach-or-welli/)。

## 评分口径

| 维度 | 1–5 评分标准 |
| --- | --- |
| V 视觉 | 1 难辨内容，2 有显著不一致，3 清楚，4 视觉统一且专业，5 兼顾辨识度、画面品质与与任务匹配的细节 |
| D 布局密度 | 1 溢出，2 重点不明，3 可扫描，4 首屏层级清楚，5 关键动作、数据及呼吸空间兼得 |
| O 上手速度 | 1 无入口，2 多层寻找，3 可找到，4 首屏主入口明确，5 从当前上下文直接进入目标。评分按可见路径，启动秒数单独实测 |
| T 记餐/记训练 | 1 冗长或中断，2 多余确认，3 常见路径可完成，4 与同口径最快路径接近，5 达到最快且可撤销；分别记录餐和训练的实际按键数 |
| F 图表和反馈 | 1 无反馈，2 含混，3 有基本状态，4 清楚且可行动，5 有范围、来源或可复核解释 |
| S 空/加载/错误 | 1 无法恢复，2 仅有提示，3 有重试，4 可清楚恢复并保留输入，5 同时给上下文和可行替代路径 |
| A 无障碍 | 1 关键操作受阻，2 多处缺失，3 基础可操作，4 支持大字/朗读/键盘或触控，5 端到端与高档辅助模式全部通过 |
| C 文案 | 1 误导，2 不清楚，3 可理解，4 精炼且动作明确，5 价格/权限/风险和后果同样明确 |
| M 手机易用性 | 1 操作不可达，2 多次误触或位移，3 常规可用，4 单手路径和触达清楚，5 真机全程流畅且有足够余量；截图中的 5 仅代表同行可见布局潜力 |

`?` 为证据不足；`–` 为该任务不适用。同行账户未登录。照片识别效果、启动时间、流程实测次数、VoiceOver、动态字体、错误恢复、权限和真实购买等需要实测的结果保留待验。截图评分为一次设计评审，公开营销素材不能证明操作结果。

### 按键数基准

以 Today 已登录且无弹层为起点，按下控件计一次。输入文本、逐字按键、授权弹窗、编辑份量、每组数据修改分别记附加步骤。训练以完整计划 15 组为标准，计正式保存。两边同一起点才可评分。

| 场景 | OkiFit 设计路径 / 点击 | 公开同行可核对的片段 |
| --- | --- | --- |
| 最近餐单项 | Log a meal → 加号直接入当前餐，**2**；可撤销一次 | MyFitnessPal 搜索结果支持直接加号，Today 到保存的同版完整路径未知 |
| 搜索餐单项 | 打开记录 → 点搜索框 → 输入 → 点结果加号，**3** | MyFitnessPal 有结果快捷加号，整条路径未实测 |
| 拍照 | Log a meal → Photo → 快门 → 确认保存，**4**；首次授权、重拍和编辑份量另计 | Cal AI 公开流程有扫描、分析、确认，首屏入口和权限态不保证一致 |
| 手输一项 | Log a meal → Manual → 食品名 → 卡路里 → Save，默认 1 份，**5**；改份量、宏量另计 | MyFitnessPal Quick Add 公开文档展示已知热量的快加，同行当前版本端到端未知 |
| 开始/完成 15 组 | Start workout → 每组 Log，共 15 次 → Finish → Save，**18**；编辑数值和切换动作另计，最后一组后自动聚焦下一动作 | Fitbod 公开资料明确记组、结束与确认入口；含批量组和超组的总数从截图无法确定 |

### 是否达标

**尚未达到放行线。** 29 个布局逐页评分。共有 145 个可数值比较的评分格，110 项持平、18 项高于、17 项低于当前公开对照；未知格仍待补证。优先差距集中在营养/训练反馈深度、公开短路径对照、手机上的表单与操作密度。

| 页面 | V | D | O | T | F | S | A | C | M | 评审要点 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| [价值首屏](#ios-intro) | 4/4 | 5/5 | 4/4 | –/– | –/– | 4/? | ?/? | 5/4 | 4/4 | Noom 的开场插画与文案更集中。OkiFit 同屏标清训练、饮食和进度，支持直接浏览样例。 |
| [引导 · 目标](#ios-goal) | 4/4 | 5/5 | 5/4 | –/– | 4/4 | 4/? | ?/? | 5/4 | 4/4 | 将目标选择放到个人数据之前。一步只做一个决策。 |
| [引导 · 身体数据](#ios-body) | 4/4 | **4/5** | 5/5 | –/– | 4/4 | 4/? | ?/? | 4/4 | **4/5** | Cal AI 独立选择身高可减轻首次输入负担。OkiFit 合并身高体重，需验证填写与跳过在 AX 档的成本。 |
| [引导 · 训练节奏](#ios-schedule) | 4/4 | **4/5** | 4/4 | –/– | 4/4 | 4/? | ?/? | 4/4 | 4/4 | OkiFit 同步显示频次、器械、时长，信息密度高于单问频次的同行页面。 |
| [引导 · 饮食偏好](#ios-nutrition) | 4/4 | 4/4 | 4/4 | –/– | 4/4 | 4/? | ?/? | 4/4 | 4/4 | 偏好可跳过，可回改。同行公开画面也将饮食偏好集中成单一选择。 |
| [引导 · 计划预览](#ios-plan-ready) | 4/4 | 5/4 | 5/4 | –/– | **4/5** | 4/? | ?/? | 5/4 | 4/4 | 明确展示训练频次、首次动作和下次检查；Cal AI 的目标曲线提供更强结果反馈。 |
| [今日看板](#ios-today) | 4/4 | 5/5 | 4/4 | ?/? | **4/5** | 4/? | ?/? | 5/4 | 4/4 | 日常优先级清楚；MyFitnessPal 可直接读出蛋白、碳水和脂肪三个目标完成率，OkiFit 已显示三类宏量数值和目标，三个独立的完成度图示仍是差距。 |
| [训练计划](#ios-training-plan) | 4/4 | 5/5 | 4/4 | ?/? | **4/5** | 4/? | ?/? | 4/4 | **4/5** | Fitbod 展示更丰富的肌群和动作级数据。OkiFit 已在列表显示计划重量和次数，肌群反馈仍以文字为主。 |
| [训练中记组](#ios-workout) | 4/4 | 5/5 | 4/4 | ?/? | **4/5** | 4/? | ?/? | 4/4 | **4/5** | Fitbod 提供更多记录上下文和动作教学；OkiFit 同屏组表、上次基准、重量次数与计时，低疲劳操作仍需真机验证。 |
| [饮食日记](#ios-food) | 4/4 | 5/5 | 4/4 | ?/? | **4/5** | 4/? | ?/? | 4/4 | 4/4 | Cal AI 的宏量图同屏更充分。OkiFit 显示剩余热量和餐次，并支持返回去做登记。 |
| [饮食 · 搜索](#ios-food-search) | 4/4 | 5/5 | **4/5** | ?/? | 4/4 | 4/4 | ?/? | 4/4 | **4/5** | 公开图可见 MyFitnessPal 直接加号和已验证结果。OkiFit 单条和批量都设计了路径，筛选维度与可见验证标识较少。 |
| [饮食 · 照片确认](#ios-food-photo) | 4/4 | 5/5 | 4/4 | ?/? | **4/5** | 4/? | ?/? | 4/4 | **4/5** | Cal AI 展示图形化的单餐宏量和扫描状态。OkiFit 已提供单餐宏量摘要、编辑份量和保存，逐项识别反馈有差距。 |
| [饮食 · 手动](#ios-food-manual) | 4/4 | 5/5 | 4/4 | ?/? | 4/4 | 4/4 | ?/? | 4/4 | 4/4 | OkiFit 可保留名称、份量及可选宏量。MyFitnessPal 快加适合只知道热量的场景，两者适用输入不同。 |
| [AI 教练](#ios-coach) | 4/4 | 5/5 | 5/4 | –/– | 4/4 | 4/? | ?/? | 5/4 | 4/4 | 公开同行支持引导问题；OkiFit 把方案依据、建议动作和预览放在同一线程。Noom Welli 作为功能参照，公开说明不足以确定同视口操作。 |
| [进度图表](#ios-progress) | 4/4 | 5/5 | 4/4 | –/– | 5/5 | 4/? | ?/? | 5/4 | 4/4 | OkiFit 给出单位、范围、数据表、时间和差值。Fitbod 的个别动作进步和 Cal AI 的重量面板提供不同层次的参考。 |
| [好友挑战](#ios-challenge) | 4/4 | 5/5 | 4/4 | –/– | 4/4 | 4/? | ?/? | 4/4 | 4/4 | Noom Circles 是社群的相邻场景，公开证据不能证明其与私人计分挑战同等。OkiFit 计分口径和结束时间可见。 |
| [分享预览](#ios-share) | 4/4 | 5/5 | 4/4 | –/– | 4/4 | 4/? | ?/? | 5/4 | 4/4 | Fitbod 明示分享入口；OkiFit 预览字段和遮蔽项。同行实际外发卡片仍需补对等证据。 |
| [订阅付费墙](#ios-pro) | 4/4 | 5/5 | 5/4 | –/– | 4/4 | 4/? | ?/? | 5/4 | 4/4 | 三档总价、实际扣款和周期同屏，免费退出获得同层级入口。不同试用资格和地区的真实流程待核。 |
| [设置](#ios-settings) | 4/4 | 5/4 | 4/4 | –/– | 4/4 | 4/? | ?/? | 4/4 | 4/4 | 设置分组、系统偏好、导出与删除集中；所用 MyFitnessPal 是公开旧版 More 截图。 |
| [Apple 健康解释与授权入口](#ios-health) | 4/4 | 5/5 | 4/4 | –/– | **4/5** | 4/? | ?/? | 5/4 | 4/4 | Fitbod 展示单次同步控制。OkiFit 说明读写具体用途并设计原生授权交接，系统权限状态仍待真机确认。 |
| [桌面小组件预览](#ios-widgets) | 4/4 | 5/5 | 4/4 | –/– | **4/5** | 4/? | ?/? | 4/4 | **4/5** | MyFitnessPal 有三种宏量可视环和交互水量组件。OkiFit 聚焦下一练和记录入口，并已展示三个宏量数值；独立环与真机交互有差距。 |
| [Web · 1440 首屏](#web-landing-desktop) | 5/5 | 5/5 | 4/4 | –/– | 4/4 | 4/? | ?/? | 5/5 | –/– | Fitbod 强调实际训练 UI，Cal AI 强调相机价值；OkiFit 同屏放置可读对话和进度图。性能分待实现测量。 |
| [Web · 390 首屏](#web-landing-mobile) | 4/? | 5/? | 4/? | –/– | 4/? | 4/? | ?/? | 5/5 | 4/? | 同行公开营销素材可对照信息层次；缺同 390px 视口证据，布局和易用性分留空。 |
| [Web · 1440 价格](#web-pricing-desktop) | 4/4 | 5/4 | 4/4 | –/– | 4/4 | 4/? | ?/? | 5/4 | –/– | OkiFit 固定周期价与家庭席位；Noom 对照为历史试用模式，不能推断现行报价。 |
| [Web · 390 价格](#web-pricing-mobile) | 4/? | 5/? | 4/? | –/– | 4/? | 4/? | ?/? | 4/4 | 4/? | 同行为 App 内购买预览，移动 Web 格式为相邻参考。移动方案 CTA 从当前卡进入实际支持的选档。 |
| [补充状态 · 生成中](#ios-state-loading) | 4/4 | 4/4 | 4/4 | –/– | 4/4 | 5/? | ?/? | 5/4 | 4/4 | 按真实进度阶段反馈，离开保留答题；测响应需联调。 |
| [补充状态 · 进度为空](#ios-state-empty) | 4/? | 4/? | 4/? | –/– | 4/? | 5/? | ?/? | 4/? | 4/? | 同行公开图展示有数据时，空状态没有等价证据。 |
| [补充状态 · 离线](#ios-state-offline) | 4/? | 4/? | 4/? | –/– | 4/? | 5/? | ?/? | 5/? | 4/? | 右侧是在线常态。离线恢复保留缓存和草稿，联调后验证。 |
| [补充状态 · 拍照失败](#ios-state-scan-error) | 4/? | 5/? | 4/? | –/– | 4/? | 5/? | ?/? | 4/? | 4/? | Cal AI 公开图展示可更正估算，识别失败空态待补；OkiFit 可直接转手输。 |

格内为 **OkiFit / 同行**，加粗表示已观察到差距。

## 并排画面

### ios-intro

价值首屏 · [浅色原图](screens/ios-intro.webp) · [深色原图](screens/ios-intro-dark.webp)

| OkiFit | 可公开查看的同行参照 |
| --- | --- |
| <img src="screens/ios-intro.webp" width="215" alt="价值首屏"> | <a href="https://www.noom.com/support/faqs/account-management/2025/10/accessing-and-managing-your-noom-account/"><img src="https://www.noom.com/tachyon/2025/11/image-2-1.png" width="215" alt="Noom · public welcome"></a><br>[Noom · public welcome](https://www.noom.com/support/faqs/account-management/2025/10/accessing-and-managing-your-noom-account/) · [原图](https://www.noom.com/tachyon/2025/11/image-2-1.png)<br><br><a href="https://aplyna.com/library/calai?path=run-edbe120feb81407c&view=flows"><img src="https://aplyna.com/onboarding-media/f7ff42af274a54076562440ef2079f617da8dd8b0644748b3d9176beb004e985" width="215" alt="Cal AI · intro"></a><br>[Cal AI · intro](https://aplyna.com/library/calai?path=run-edbe120feb81407c&view=flows) · [原图](https://aplyna.com/onboarding-media/f7ff42af274a54076562440ef2079f617da8dd8b0644748b3d9176beb004e985) |

### ios-goal

引导 · 目标 · [浅色原图](screens/ios-goal.webp) · [深色原图](screens/ios-goal-dark.webp)

| OkiFit | 可公开查看的同行参照 |
| --- | --- |
| <img src="screens/ios-goal.webp" width="215" alt="引导 · 目标"> | <a href="https://aplyna.com/library/calai?path=run-edbe120feb81407c&view=flows"><img src="https://aplyna.com/onboarding-media/4618ab8b9f77b322b1822dd1a72a0c71fe73d6796b824bf9021ea76e777dfcbd" width="215" alt="Cal AI · goal"></a><br>[Cal AI · goal](https://aplyna.com/library/calai?path=run-edbe120feb81407c&view=flows) · [原图](https://aplyna.com/onboarding-media/4618ab8b9f77b322b1822dd1a72a0c71fe73d6796b824bf9021ea76e777dfcbd) |

### ios-body

引导 · 身体数据 · [浅色原图](screens/ios-body.webp) · [深色原图](screens/ios-body-dark.webp)

| OkiFit | 可公开查看的同行参照 |
| --- | --- |
| <img src="screens/ios-body.webp" width="215" alt="引导 · 身体数据"> | <a href="https://aplyna.com/library/calai?path=run-edbe120feb81407c&view=flows"><img src="https://aplyna.com/onboarding-media/ff998be5050edc3266521d3eb340e6962783d4f294c92c35a617c98913267e74" width="215" alt="Cal AI · height"></a><br>[Cal AI · height](https://aplyna.com/library/calai?path=run-edbe120feb81407c&view=flows) · [原图](https://aplyna.com/onboarding-media/ff998be5050edc3266521d3eb340e6962783d4f294c92c35a617c98913267e74) |

### ios-schedule

引导 · 训练节奏 · [浅色原图](screens/ios-schedule.webp) · [深色原图](screens/ios-schedule-dark.webp)

| OkiFit | 可公开查看的同行参照 |
| --- | --- |
| <img src="screens/ios-schedule.webp" width="215" alt="引导 · 训练节奏"> | <a href="https://aplyna.com/library/calai?path=run-edbe120feb81407c&view=flows"><img src="https://aplyna.com/onboarding-media/5163b94991f31c97e932c1cf29c4d9430ce73dd7c1636295e3c046f1ca276136" width="215" alt="Cal AI · training frequency"></a><br>[Cal AI · training frequency](https://aplyna.com/library/calai?path=run-edbe120feb81407c&view=flows) · [原图](https://aplyna.com/onboarding-media/5163b94991f31c97e932c1cf29c4d9430ce73dd7c1636295e3c046f1ca276136) |

### ios-nutrition

引导 · 饮食偏好 · [浅色原图](screens/ios-nutrition.webp) · [深色原图](screens/ios-nutrition-dark.webp)

| OkiFit | 可公开查看的同行参照 |
| --- | --- |
| <img src="screens/ios-nutrition.webp" width="215" alt="引导 · 饮食偏好"> | <a href="https://aplyna.com/library/calai?path=run-edbe120feb81407c&view=flows"><img src="https://aplyna.com/onboarding-media/5f95965e50ca92b4399d7750eff5abb122799dbedd14280247bdb27e2afdc6be" width="215" alt="Cal AI · diet preferences"></a><br>[Cal AI · diet preferences](https://aplyna.com/library/calai?path=run-edbe120feb81407c&view=flows) · [原图](https://aplyna.com/onboarding-media/5f95965e50ca92b4399d7750eff5abb122799dbedd14280247bdb27e2afdc6be) |

### ios-plan-ready

引导 · 计划预览 · [浅色原图](screens/ios-plan-ready.webp) · [深色原图](screens/ios-plan-ready-dark.webp)

| OkiFit | 可公开查看的同行参照 |
| --- | --- |
| <img src="screens/ios-plan-ready.webp" width="215" alt="引导 · 计划预览"> | <a href="https://aplyna.com/library/calai?path=run-edbe120feb81407c&view=flows"><img src="https://aplyna.com/onboarding-media/8b315b1ad6cb21226c6c22a6cfc3222a440061c2c2135cd7c5d34de042b61f4a" width="215" alt="Cal AI · generated plan"></a><br>[Cal AI · generated plan](https://aplyna.com/library/calai?path=run-edbe120feb81407c&view=flows) · [原图](https://aplyna.com/onboarding-media/8b315b1ad6cb21226c6c22a6cfc3222a440061c2c2135cd7c5d34de042b61f4a)<br><br><a href="https://www.retention.blog/p/the-longest-onboarding-ever"><img src="https://substackcdn.com/image/fetch/%24s_%21Plba%21%2Cf_auto%2Cq_auto%3Asteep/https%3A%2F%2Fsubstack-post-media.s3.amazonaws.com%2Fpublic%2Fimages%2F99a1ff61-79ad-42a4-9318-d12889ed67ad_1458x1004.png" width="215" alt="Noom · building plan"></a><br>[Noom · building plan](https://www.retention.blog/p/the-longest-onboarding-ever) · [原图](https://substackcdn.com/image/fetch/%24s_%21Plba%21%2Cf_auto%2Cq_auto%3Asteep/https%3A%2F%2Fsubstack-post-media.s3.amazonaws.com%2Fpublic%2Fimages%2F99a1ff61-79ad-42a4-9318-d12889ed67ad_1458x1004.png) |

### ios-today

今日看板 · [浅色原图](screens/ios-today.webp) · [深色原图](screens/ios-today-dark.webp)

| OkiFit | 可公开查看的同行参照 |
| --- | --- |
| <img src="screens/ios-today.webp" width="215" alt="今日看板"> | <a href="https://www.setforset.com/blogs/news/fitness-apps-that-are-actually-worth-using"><img src="https://cdn.shopify.com/s/files/1/1633/7705/files/myfitnesspal_bf0230eb-a548-4f71-9556-4127a5ee374e_480x480.jpg?v=1732889304" width="215" alt="MyFitnessPal · macro dashboard"></a><br>[MyFitnessPal · macro dashboard](https://www.setforset.com/blogs/news/fitness-apps-that-are-actually-worth-using) · [原图](https://cdn.shopify.com/s/files/1/1633/7705/files/myfitnesspal_bf0230eb-a548-4f71-9556-4127a5ee374e_480x480.jpg?v=1732889304)<br><br><a href="https://apps.apple.com/us/app/noom-weight-loss-food-tracker/id634598719"><img src="https://is1-ssl.mzstatic.com/image/thumb/PurpleSource211/v4/47/1a/d8/471ad8cc-cc70-f3a7-a3b9-f9a0c366746b/5.5_3.jpg/392x696bb.jpg" width="215" alt="Noom · daily dashboard"></a><br>[Noom · daily dashboard](https://apps.apple.com/us/app/noom-weight-loss-food-tracker/id634598719) · [原图](https://is1-ssl.mzstatic.com/image/thumb/PurpleSource211/v4/47/1a/d8/471ad8cc-cc70-f3a7-a3b9-f9a0c366746b/5.5_3.jpg/392x696bb.jpg) |

### ios-training-plan

训练计划 · [浅色原图](screens/ios-training-plan.webp) · [深色原图](screens/ios-training-plan-dark.webp)

| OkiFit | 可公开查看的同行参照 |
| --- | --- |
| <img src="screens/ios-training-plan.webp" width="215" alt="训练计划"> | <a href="https://screenies.app/apps/1041517543-fitbod-gym-fitness-planner"><img src="https://screenies.app/api/files/corpus/1041517543/0-c50674f7-800.webp" width="215" alt="Fitbod · workout plan"></a><br>[Fitbod · workout plan](https://screenies.app/apps/1041517543-fitbod-gym-fitness-planner) · [原图](https://screenies.app/api/files/corpus/1041517543/0-c50674f7-800.webp) |

### ios-workout

训练中记组 · [浅色原图](screens/ios-workout.webp) · [深色原图](screens/ios-workout-dark.webp)

| OkiFit | 可公开查看的同行参照 |
| --- | --- |
| <img src="screens/ios-workout.webp" width="215" alt="训练中记组"> | <a href="https://help.fitbod.me/hc/en-us/articles/29486697282711-Exercise-Details-Screen-Sets-Reps-and-Weight-Fields-Explained"><img src="https://screenies.app/api/files/corpus/1041517543/3-9aac9c75-800.webp" width="215" alt="Fitbod · weight and sets"></a><br>[Fitbod · weight and sets](https://help.fitbod.me/hc/en-us/articles/29486697282711-Exercise-Details-Screen-Sets-Reps-and-Weight-Fields-Explained) · [原图](https://screenies.app/api/files/corpus/1041517543/3-9aac9c75-800.webp)<br><br><a href="https://fitbod.me/blog/a-better-workout-tab/"><img src="https://fitbod.me/wp-content/uploads/2022/08/2GTM_WorkoutTab_Blog.jpg" width="215" alt="Fitbod · in-workout logging"></a><br>[Fitbod · in-workout logging](https://fitbod.me/blog/a-better-workout-tab/) · [原图](https://fitbod.me/wp-content/uploads/2022/08/2GTM_WorkoutTab_Blog.jpg) |

### ios-food

饮食日记 · [浅色原图](screens/ios-food.webp) · [深色原图](screens/ios-food-dark.webp)

| OkiFit | 可公开查看的同行参照 |
| --- | --- |
| <img src="screens/ios-food.webp" width="215" alt="饮食日记"> | <a href="https://superwall.com/case-studies/cal-ai"><img src="https://superwall.com/payload-api/media/file/CalAI_Case_Study_Images_01%20-%20Cal%20AI%20app%20screenshots%20from%20the%20App%20Store.png" width="215" alt="Cal AI · food dashboard and scanner"></a><br>[Cal AI · food dashboard and scanner](https://superwall.com/case-studies/cal-ai) · [原图](https://superwall.com/payload-api/media/file/CalAI_Case_Study_Images_01%20-%20Cal%20AI%20app%20screenshots%20from%20the%20App%20Store.png)<br><br><a href="https://www.setforset.com/blogs/news/fitness-apps-that-are-actually-worth-using"><img src="https://cdn.shopify.com/s/files/1/1633/7705/files/myfitnesspal_bf0230eb-a548-4f71-9556-4127a5ee374e_480x480.jpg?v=1732889304" width="215" alt="MyFitnessPal · macro dashboard"></a><br>[MyFitnessPal · macro dashboard](https://www.setforset.com/blogs/news/fitness-apps-that-are-actually-worth-using) · [原图](https://cdn.shopify.com/s/files/1/1633/7705/files/myfitnesspal_bf0230eb-a548-4f71-9556-4127a5ee374e_480x480.jpg?v=1732889304) |

### ios-food-search

饮食 · 搜索 · [浅色原图](screens/ios-food-search.webp) · [深色原图](screens/ios-food-search-dark.webp)

| OkiFit | 可公开查看的同行参照 |
| --- | --- |
| <img src="screens/ios-food-search.webp" width="215" alt="饮食 · 搜索"> | <a href="https://support.myfitnesspal.com/hc/en-us/articles/360032274592-How-do-I-add-a-food-to-my-food-diary"><img src="https://support.myfitnesspal.com/hc/article_attachments/38621827493389" width="215" alt="MyFitnessPal · Search"></a><br>[MyFitnessPal · Search](https://support.myfitnesspal.com/hc/en-us/articles/360032274592-How-do-I-add-a-food-to-my-food-diary) · [原图](https://support.myfitnesspal.com/hc/article_attachments/38621827493389) |

### ios-food-photo

饮食 · 照片确认 · [浅色原图](screens/ios-food-photo.webp) · [深色原图](screens/ios-food-photo-dark.webp)

| OkiFit | 可公开查看的同行参照 |
| --- | --- |
| <img src="screens/ios-food-photo.webp" width="215" alt="饮食 · 照片确认"> | <a href="https://superwall.com/case-studies/cal-ai"><img src="https://superwall.com/payload-api/media/file/CalAI_Case_Study_Images_01%20-%20Cal%20AI%20app%20screenshots%20from%20the%20App%20Store.png" width="215" alt="Cal AI · food dashboard and scanner"></a><br>[Cal AI · food dashboard and scanner](https://superwall.com/case-studies/cal-ai) · [原图](https://superwall.com/payload-api/media/file/CalAI_Case_Study_Images_01%20-%20Cal%20AI%20app%20screenshots%20from%20the%20App%20Store.png)<br><br><a href="https://www.calai.app/"><img src="https://www.calai.app/hero-image.webp" width="215" alt="Cal AI · meal scan hero artwork"></a><br>[Cal AI · meal scan hero artwork](https://www.calai.app/) · [原图](https://www.calai.app/hero-image.webp) |

### ios-food-manual

饮食 · 手动 · [浅色原图](screens/ios-food-manual.webp) · [深色原图](screens/ios-food-manual-dark.webp)

| OkiFit | 可公开查看的同行参照 |
| --- | --- |
| <img src="screens/ios-food-manual.webp" width="215" alt="饮食 · 手动"> | <a href="https://support.myfitnesspal.com/hc/en-us/articles/360032621971-What-is-Quick-Add"><img src="https://support.myfitnesspal.com/hc/article_attachments/10514812677389" width="215" alt="MyFitnessPal · Quick Add"></a><br>[MyFitnessPal · Quick Add](https://support.myfitnesspal.com/hc/en-us/articles/360032621971-What-is-Quick-Add) · [原图](https://support.myfitnesspal.com/hc/article_attachments/10514812677389) |

### ios-coach

AI 教练 · [浅色原图](screens/ios-coach.webp) · [深色原图](screens/ios-coach-dark.webp)

| OkiFit | 可公开查看的同行参照 |
| --- | --- |
| <img src="screens/ios-coach.webp" width="215" alt="AI 教练"> | <a href="https://support.myfitnesspal.com/hc/en-us/articles/45212266254221-Introducing-Nutrition-Coach-Your-Nutrition-Assistant"><img src="https://support.myfitnesspal.com/hc/article_attachments/45212266253709" width="215" alt="MyFitnessPal · Nutrition Coach"></a><br>[MyFitnessPal · Nutrition Coach](https://support.myfitnesspal.com/hc/en-us/articles/45212266254221-Introducing-Nutrition-Coach-Your-Nutrition-Assistant) · [原图](https://support.myfitnesspal.com/hc/article_attachments/45212266253709) |

### ios-progress

进度图表 · [浅色原图](screens/ios-progress.webp) · [深色原图](screens/ios-progress-dark.webp)

| OkiFit | 可公开查看的同行参照 |
| --- | --- |
| <img src="screens/ios-progress.webp" width="215" alt="进度图表"> | <a href="https://screenies.app/apps/1041517543-fitbod-gym-fitness-planner"><img src="https://screenies.app/api/files/corpus/1041517543/6-4f30281c-800.webp" width="215" alt="Fitbod · Progress"></a><br>[Fitbod · Progress](https://screenies.app/apps/1041517543-fitbod-gym-fitness-planner) · [原图](https://screenies.app/api/files/corpus/1041517543/6-4f30281c-800.webp)<br><br><a href="https://support.myfitnesspal.com/hc/en-us/articles/45246617814669-Introducing-Progress-Overview-Your-Progress-Personalized"><img src="https://support.myfitnesspal.com/hc/article_attachments/47035014984077" width="215" alt="MyFitnessPal · Progress"></a><br>[MyFitnessPal · Progress](https://support.myfitnesspal.com/hc/en-us/articles/45246617814669-Introducing-Progress-Overview-Your-Progress-Personalized) · [原图](https://support.myfitnesspal.com/hc/article_attachments/47035014984077)<br><br><a href="https://superwall.com/case-studies/cal-ai"><img src="https://superwall.com/payload-api/media/file/CalAI_Case_Study_Images_01%20-%20Cal%20AI%20app%20screenshots%20from%20the%20App%20Store.png" width="215" alt="Cal AI · food dashboard and scanner"></a><br>[Cal AI · food dashboard and scanner](https://superwall.com/case-studies/cal-ai) · [原图](https://superwall.com/payload-api/media/file/CalAI_Case_Study_Images_01%20-%20Cal%20AI%20app%20screenshots%20from%20the%20App%20Store.png) |

### ios-challenge

好友挑战 · [浅色原图](screens/ios-challenge.webp) · [深色原图](screens/ios-challenge-dark.webp)

| OkiFit | 可公开查看的同行参照 |
| --- | --- |
| <img src="screens/ios-challenge.webp" width="215" alt="好友挑战"> | <a href="https://www.social.plus/blog/fitness-is-social-top-6-features-all-successful-apps-share"><img src="https://cdn.prod.website-files.com/66e2765d540e1939a89db4e3/68a6bf63173cd95831c40097_67b2de8d943fc9c6811b5514_fitness-is-social-Noom.webp" width="215" alt="Noom · Circles"></a><br>[Noom · Circles](https://www.social.plus/blog/fitness-is-social-top-6-features-all-successful-apps-share) · [原图](https://cdn.prod.website-files.com/66e2765d540e1939a89db4e3/68a6bf63173cd95831c40097_67b2de8d943fc9c6811b5514_fitness-is-social-Noom.webp) |

### ios-share

分享预览 · [浅色原图](screens/ios-share.webp) · [深色原图](screens/ios-share-dark.webp)

| OkiFit | 可公开查看的同行参照 |
| --- | --- |
| <img src="screens/ios-share.webp" width="215" alt="分享预览"> | <a href="https://screensdesign.com/showcase/fitbod-gym-fitness-planner"><img src="https://media.screensdesign.com/avs-pp/c78a3eb5d6c3462eb780e1c0c001b8ce.webp" width="215" alt="Fitbod · workout summary and Share"></a><br>[Fitbod · workout summary and Share](https://screensdesign.com/showcase/fitbod-gym-fitness-planner) · [原图](https://media.screensdesign.com/avs-pp/c78a3eb5d6c3462eb780e1c0c001b8ce.webp) |

### ios-pro

订阅付费墙 · [浅色原图](screens/ios-pro.webp) · [深色原图](screens/ios-pro-dark.webp)

| OkiFit | 可公开查看的同行参照 |
| --- | --- |
| <img src="screens/ios-pro.webp" width="215" alt="订阅付费墙"> | <a href="https://design.lazyweb.com/flow/cal-ai/onboarding-paywall"><img src="https://zlfyzdmohcskkucuunmk.supabase.co/storage/v1/object/public/screenshots/uploaded_cal_ai/onboarding/compare/2026-08-03/1785801813527_41_com.viraldevelopment.CalAI-20260803T040536Z-cap-onboarding-paywall-1785733420.png" width="215" alt="Cal AI · onboarding offer"></a><br>[Cal AI · onboarding offer](https://design.lazyweb.com/flow/cal-ai/onboarding-paywall) · [原图](https://zlfyzdmohcskkucuunmk.supabase.co/storage/v1/object/public/screenshots/uploaded_cal_ai/onboarding/compare/2026-08-03/1785801813527_41_com.viraldevelopment.CalAI-20260803T040536Z-cap-onboarding-paywall-1785733420.png)<br><br><a href="https://www.revenuecat.com/blog/growth/paywalls-unexpected-uses/"><img src="https://embed-ssl.wistia.com/deliveries/b104e76f78f32b697d9b2e8764b3fed2ef43416c.jpg?image_crop_resized=640x1387" width="215" alt="Noom · plan and trial"></a><br>[Noom · plan and trial](https://www.revenuecat.com/blog/growth/paywalls-unexpected-uses/) · [原图](https://embed-ssl.wistia.com/deliveries/b104e76f78f32b697d9b2e8764b3fed2ef43416c.jpg?image_crop_resized=640x1387) |

### ios-settings

设置 · [浅色原图](screens/ios-settings.webp) · [深色原图](screens/ios-settings-dark.webp)

| OkiFit | 可公开查看的同行参照 |
| --- | --- |
| <img src="screens/ios-settings.webp" width="215" alt="设置"> | <a href="https://support.myfitnesspal.com/hc/en-us/articles/360032622311-Can-I-change-my-meal-names-or-add-more-meals"><img src="https://support.myfitnesspal.com/hc/article_attachments/8160842857229/IMG_7478.PNG" width="215" alt="MyFitnessPal · More menu"></a><br>[MyFitnessPal · More menu](https://support.myfitnesspal.com/hc/en-us/articles/360032622311-Can-I-change-my-meal-names-or-add-more-meals) · [原图](https://support.myfitnesspal.com/hc/article_attachments/8160842857229/IMG_7478.PNG) |

### ios-health

Apple 健康解释与授权入口 · [浅色原图](screens/ios-health.webp) · [深色原图](screens/ios-health-dark.webp)

| OkiFit | 可公开查看的同行参照 |
| --- | --- |
| <img src="screens/ios-health.webp" width="215" alt="Apple 健康解释与授权入口"> | <a href="https://aplyna.com/library/calai?path=run-edbe120feb81407c&view=flows"><img src="https://aplyna.com/onboarding-media/119c0d2e8d4f21e369d35119107ca1df49cde503489fb7f973effbe5188f447a" width="215" alt="Cal AI · connect Apple Health"></a><br>[Cal AI · connect Apple Health](https://aplyna.com/library/calai?path=run-edbe120feb81407c&view=flows) · [原图](https://aplyna.com/onboarding-media/119c0d2e8d4f21e369d35119107ca1df49cde503489fb7f973effbe5188f447a)<br><br><a href="https://help.fitbod.me/hc/en-us/articles/360047357794-Apple-Health"><img src="https://fitbod.zendesk.com/hc/article_attachments/4417240314391" width="215" alt="Fitbod · per-workout sync"></a><br>[Fitbod · per-workout sync](https://help.fitbod.me/hc/en-us/articles/360047357794-Apple-Health) · [原图](https://fitbod.zendesk.com/hc/article_attachments/4417240314391) |

### ios-widgets

桌面小组件预览 · [浅色原图](screens/ios-widgets.webp) · [深色原图](screens/ios-widgets-dark.webp)

| OkiFit | 可公开查看的同行参照 |
| --- | --- |
| <img src="screens/ios-widgets.webp" width="215" alt="桌面小组件预览"> | <a href="https://support.myfitnesspal.com/hc/en-us/articles/6886354417165-How-to-add-a-MyFitnessPal-widget-to-your-mobile-Home-Screen"><img src="https://support.myfitnesspal.com/hc/article_attachments/6886063121165" width="215" alt="MyFitnessPal · calories widget"></a><br>[MyFitnessPal · calories widget](https://support.myfitnesspal.com/hc/en-us/articles/6886354417165-How-to-add-a-MyFitnessPal-widget-to-your-mobile-Home-Screen) · [原图](https://support.myfitnesspal.com/hc/article_attachments/6886063121165)<br><br><a href="https://support.myfitnesspal.com/hc/en-us/articles/6886354417165-How-to-add-a-MyFitnessPal-widget-to-your-mobile-Home-Screen"><img src="https://support.myfitnesspal.com/hc/article_attachments/6886095856013" width="215" alt="MyFitnessPal · macros widget"></a><br>[MyFitnessPal · macros widget](https://support.myfitnesspal.com/hc/en-us/articles/6886354417165-How-to-add-a-MyFitnessPal-widget-to-your-mobile-Home-Screen) · [原图](https://support.myfitnesspal.com/hc/article_attachments/6886095856013) |

### web-landing-desktop

Web · 1440 首屏 · [浅色原图](screens/web-landing-desktop.webp) · [深色原图](screens/web-landing-desktop-dark.webp)

| OkiFit | 可公开查看的同行参照 |
| --- | --- |
| <img src="screens/web-landing-desktop.webp" width="480" alt="Web · 1440 首屏"> | <a href="https://strive-workout.com/2026/03/19/best-muscle-building-apps-2/"><img src="https://i0.wp.com/cdnimg.co/c24501c1-bec2-43f4-9319-52ce500c595a/screenshots/56920919-280d-4558-9d24-39608ce6c91a/best-muscle-building-apps-workout-app.jpg?ssl=1" width="480" alt="Fitbod · public website capture"></a><br>[Fitbod · public website capture](https://strive-workout.com/2026/03/19/best-muscle-building-apps-2/) · [原图](https://i0.wp.com/cdnimg.co/c24501c1-bec2-43f4-9319-52ce500c595a/screenshots/56920919-280d-4558-9d24-39608ce6c91a/best-muscle-building-apps-workout-app.jpg?ssl=1)<br><br><a href="https://calcounter.com/blog/best-10-lifesum-alternatives-for-keeping-a-healthy-diet"><img src="https://blogad.pephop.ai/content/images/2024/12/Cal-AI-13.png" width="480" alt="Cal AI · public website capture"></a><br>[Cal AI · public website capture](https://calcounter.com/blog/best-10-lifesum-alternatives-for-keeping-a-healthy-diet) · [原图](https://blogad.pephop.ai/content/images/2024/12/Cal-AI-13.png) |

### web-landing-mobile

Web · 390 首屏 · [浅色原图](screens/web-landing-mobile.webp) · [深色原图](screens/web-landing-mobile-dark.webp)

| OkiFit | 可公开查看的同行参照 |
| --- | --- |
| <img src="screens/web-landing-mobile.webp" width="215" alt="Web · 390 首屏"> | <a href="https://calcounter.com/blog/best-10-lifesum-alternatives-for-keeping-a-healthy-diet"><img src="https://blogad.pephop.ai/content/images/2024/12/Cal-AI-13.png" width="215" alt="Cal AI · public website capture"></a><br>[Cal AI · public website capture](https://calcounter.com/blog/best-10-lifesum-alternatives-for-keeping-a-healthy-diet) · [原图](https://blogad.pephop.ai/content/images/2024/12/Cal-AI-13.png) |

### web-pricing-desktop

Web · 1440 价格 · [浅色原图](screens/web-pricing-desktop.webp) · [深色原图](screens/web-pricing-desktop-dark.webp)

| OkiFit | 可公开查看的同行参照 |
| --- | --- |
| <img src="screens/web-pricing-desktop.webp" width="480" alt="Web · 1440 价格"> | <a href="https://swipefile.com/noom-pricing-page"><img src="https://cdn.swipefile.com/2020/05/swipefile-noom-pricing.png?quality=80&width=1200" width="480" alt="Noom · public pricing capture"></a><br>[Noom · public pricing capture](https://swipefile.com/noom-pricing-page) · [原图](https://cdn.swipefile.com/2020/05/swipefile-noom-pricing.png?quality=80&width=1200) |

### web-pricing-mobile

Web · 390 价格 · [浅色原图](screens/web-pricing-mobile.webp) · [深色原图](screens/web-pricing-mobile-dark.webp)

| OkiFit | 可公开查看的同行参照 |
| --- | --- |
| <img src="screens/web-pricing-mobile.webp" width="215" alt="Web · 390 价格"> | <a href="https://www.revenuecat.com/blog/growth/paywalls-unexpected-uses/"><img src="https://embed-ssl.wistia.com/deliveries/b104e76f78f32b697d9b2e8764b3fed2ef43416c.jpg?image_crop_resized=640x1387" width="215" alt="Noom · plan and trial"></a><br>[Noom · plan and trial](https://www.revenuecat.com/blog/growth/paywalls-unexpected-uses/) · [原图](https://embed-ssl.wistia.com/deliveries/b104e76f78f32b697d9b2e8764b3fed2ef43416c.jpg?image_crop_resized=640x1387) |

### ios-state-loading

补充状态 · 生成中 · [浅色原图](screens/ios-state-loading.webp) · [深色原图](screens/ios-state-loading-dark.webp)

| OkiFit | 可公开查看的同行参照 |
| --- | --- |
| <img src="screens/ios-state-loading.webp" width="215" alt="补充状态 · 生成中"> | <a href="https://www.retention.blog/p/the-longest-onboarding-ever"><img src="https://substackcdn.com/image/fetch/%24s_%21Plba%21%2Cf_auto%2Cq_auto%3Asteep/https%3A%2F%2Fsubstack-post-media.s3.amazonaws.com%2Fpublic%2Fimages%2F99a1ff61-79ad-42a4-9318-d12889ed67ad_1458x1004.png" width="215" alt="Noom · building plan"></a><br>[Noom · building plan](https://www.retention.blog/p/the-longest-onboarding-ever) · [原图](https://substackcdn.com/image/fetch/%24s_%21Plba%21%2Cf_auto%2Cq_auto%3Asteep/https%3A%2F%2Fsubstack-post-media.s3.amazonaws.com%2Fpublic%2Fimages%2F99a1ff61-79ad-42a4-9318-d12889ed67ad_1458x1004.png) |

### ios-state-empty

补充状态 · 进度为空 · [浅色原图](screens/ios-state-empty.webp) · [深色原图](screens/ios-state-empty-dark.webp)

| OkiFit | 可公开查看的同行参照 |
| --- | --- |
| <img src="screens/ios-state-empty.webp" width="215" alt="补充状态 · 进度为空"> | <a href="https://superwall.com/case-studies/cal-ai"><img src="https://superwall.com/payload-api/media/file/CalAI_Case_Study_Images_01%20-%20Cal%20AI%20app%20screenshots%20from%20the%20App%20Store.png" width="215" alt="Cal AI · food dashboard and scanner"></a><br>[Cal AI · food dashboard and scanner](https://superwall.com/case-studies/cal-ai) · [原图](https://superwall.com/payload-api/media/file/CalAI_Case_Study_Images_01%20-%20Cal%20AI%20app%20screenshots%20from%20the%20App%20Store.png) |

### ios-state-offline

补充状态 · 离线 · [浅色原图](screens/ios-state-offline.webp) · [深色原图](screens/ios-state-offline-dark.webp)

| OkiFit | 可公开查看的同行参照 |
| --- | --- |
| <img src="screens/ios-state-offline.webp" width="215" alt="补充状态 · 离线"> | <a href="https://support.myfitnesspal.com/hc/en-us/articles/45212266254221-Introducing-Nutrition-Coach-Your-Nutrition-Assistant"><img src="https://support.myfitnesspal.com/hc/article_attachments/45212266253709" width="215" alt="MyFitnessPal · Nutrition Coach"></a><br>[MyFitnessPal · Nutrition Coach](https://support.myfitnesspal.com/hc/en-us/articles/45212266254221-Introducing-Nutrition-Coach-Your-Nutrition-Assistant) · [原图](https://support.myfitnesspal.com/hc/article_attachments/45212266253709) |

### ios-state-scan-error

补充状态 · 拍照失败 · [浅色原图](screens/ios-state-scan-error.webp) · [深色原图](screens/ios-state-scan-error-dark.webp)

| OkiFit | 可公开查看的同行参照 |
| --- | --- |
| <img src="screens/ios-state-scan-error.webp" width="215" alt="补充状态 · 拍照失败"> | <a href="https://superwall.com/case-studies/cal-ai"><img src="https://superwall.com/payload-api/media/file/CalAI_Case_Study_Images_01%20-%20Cal%20AI%20app%20screenshots%20from%20the%20App%20Store.png" width="215" alt="Cal AI · food dashboard and scanner"></a><br>[Cal AI · food dashboard and scanner](https://superwall.com/case-studies/cal-ai) · [原图](https://superwall.com/payload-api/media/file/CalAI_Case_Study_Images_01%20-%20Cal%20AI%20app%20screenshots%20from%20the%20App%20Store.png) |

## 关闭差距的验收场景

1. 训练计划补同场景练前反馈和上次数据；组记录按相同 15 组对照 Fitbod，记录动作切换及批量模式次数。
2. 记餐补对等的可见宏量摘要与来源标识；对照同食物、份量和相机权限状态，实测路径、回退和保存。
3. 以 320/390pt、AX1–AX5 和 VoiceOver 检查引导身高体重及键盘。以真机复核 HealthKit、默认隐藏敏感数据和 WidgetKit 快捷入口。
4. 补移动 Web 同宽同行截图、挑战和分享对等公开画面；测试无网、超时、断点恢复、首屏性能。
