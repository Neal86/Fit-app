// Transactional email over SMTP. Without SMTP_URL, links are written to the server log instead.
import nodemailer from 'nodemailer'

let transport
export const mailConfigured = () => !!process.env.SMTP_URL

function getTransport() {
  if (!transport) transport = nodemailer.createTransport(process.env.SMTP_URL)
  return transport
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

function layout(title, body, button, link) {
  return `<!doctype html><html><body style="margin:0;background:#f5f7fb;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#0f172a">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#fff;border-radius:16px;padding:32px">
<tr><td><div style="font-size:20px;font-weight:800;margin-bottom:20px">Oaki Fit</div>
<h1 style="font-size:22px;margin:0 0 12px">${esc(title)}</h1>
<p style="font-size:15px;line-height:1.6;color:#475569;margin:0 0 24px">${body}</p>
<a href="${esc(link)}" style="display:inline-block;background:#4ade80;color:#0b1c16;text-decoration:none;font-weight:800;padding:12px 22px;border-radius:12px">${esc(button)}</a>
<p style="font-size:12px;color:#94a3b8;margin:24px 0 0;word-break:break-all">${esc(link)}</p>
</td></tr></table></td></tr></table></body></html>`
}

const COPY = {
  en: {
    verify: { subject: 'Confirm your Oaki Fit email', title: 'Confirm your email', body: 'Tap the button to confirm this address. This unlocks the AI coach and lets you recover your account.', button: 'Confirm email' },
    reset: { subject: 'Reset your Oaki Fit password', title: 'Reset your password', body: 'Someone asked to reset the password for this account. The link works for 1 hour. If it was not you, ignore this email.', button: 'Choose a new password' },
    family: { subject: 'You have been added to Oaki Fit Pro', title: 'You have Oaki Fit Pro', body: 'Someone added this email to their Oaki Fit Pro family plan. Sign in or create a free account with this address to start using Pro.', button: 'Open Oaki Fit' },
  },
  zh: {
    verify: { subject: '验证你的 Oaki Fit 邮箱', title: '验证邮箱', body: '点击下方按钮确认这个邮箱。验证后即可使用 AI 教练，也能在忘记密码时找回账号。', button: '验证邮箱' },
    reset: { subject: '重置 Oaki Fit 密码', title: '重置密码', body: '有人申请重置这个账号的密码，链接 1 小时内有效。如果不是你本人操作，请忽略这封邮件。', button: '设置新密码' },
    family: { subject: '你已加入 Oaki Fit Pro', title: '你已获得 Oaki Fit Pro', body: '有人把这个邮箱加入了他的 Oaki Fit Pro 家庭方案。用这个邮箱登录或注册免费账号，即可使用 Pro。', button: '打开 Oaki Fit' },
  },
}

export async function sendMail(kind, to, link, lang = 'en') {
  const c = (COPY[lang] ?? COPY.en)[kind]
  if (!mailConfigured()) {
    console.log(`[mail disabled] ${kind} link for ${to}: ${link}`)
    return false
  }
  await getTransport().sendMail({
    from: process.env.MAIL_FROM || 'Oaki Fit <no-reply@oakifit.com>',
    to,
    subject: c.subject,
    text: `${c.title}\n\n${c.body}\n\n${link}`,
    html: layout(c.title, esc(c.body), c.button, link),
  })
  return true
}
