import { Capacitor } from '@capacitor/core'
export const publicAppUrl = 'https://okifit.okimonkey.com'
export async function shareText(title: string, text: string, url = publicAppUrl): Promise<'shared' | 'copied' | 'cancelled'> {
  try {
    if (Capacitor.isNativePlatform()) {
      const { Share } = await import('@capacitor/share')
      await Share.share({ title, text, url, dialogTitle: title }); return 'shared'
    }
    if (navigator.share) { await navigator.share({ title, text, url }); return 'shared' }
    await navigator.clipboard.writeText(`${title}\n${text}\n${url}`)
    return 'copied'
  } catch (err) {
    if ((err as Error).name === 'AbortError' || /cancel/i.test((err as Error).message)) return 'cancelled'
    throw new Error('Sharing is unavailable. Copy the link below.')
  }
}
