/** Ask before the action mutates chat history, compresses a photo or sends data. */
export function confirmAiRequest(lang: string, kind: 'photo' | 'food' | 'coach' | 'plan' | 'review') {
  const zh = lang === 'zh'
  const data = {
    photo: zh ? '所选餐食照片' : 'the selected meal photo',
    food: zh ? '输入的食物描述' : 'your meal description',
    coach: zh ? '最近的聊天、个人资料、训练计划、饮食和体重摘要及近期训练备注' :
      'recent messages, profile, plan, food and weight summaries, and recent workout notes',
    plan: zh ? '训练要求和计划所需的个人资料' : 'your training request and planning profile',
    review: zh ? '个人资料、训练计划、近期训练备注和本周的饮食、训练及体重摘要' :
      'your profile, plan, recent workout notes and weekly nutrition, training and weight summaries',
  }
  return window.confirm(zh
    ? `允许 OkiFit 将${data[kind]}发送给第三方 AI 服务商处理本次请求吗？取消后仍可使用手动记录。`
    : `Allow OkiFit to send ${data[kind]} to a third-party AI provider for this request? You can cancel and continue logging manually.`)
}
