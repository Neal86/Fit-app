import { Capacitor } from '@capacitor/core'
import { Purchases } from '@revenuecat/purchases-capacitor'
import { api } from './api'
let configuredUser = ''
let configured = false
let queue: Promise<unknown> = Promise.resolve()
export async function storeSession(token: string) {
  const run = queue.then(async () => {
    if (!Capacitor.isNativePlatform()) throw new Error('Store purchases require the mobile app.')
    const [config, me] = await Promise.all([api.nativeConfig(), api.me(token)])
    const apiKey = Capacitor.getPlatform() === 'ios' ? config.iosKey : config.androidKey
    if (!config.enabled || !apiKey) throw new Error('Store subscriptions are not configured.')
    if (!configured) { await Purchases.configure({ apiKey, appUserID: me.id }); configured = true }
    else if (configuredUser !== me.id) await Purchases.logIn({ appUserID: me.id })
    configuredUser = me.id
    return Purchases
  })
  queue = run.catch(() => undefined)
  return run
}
export async function storeOffers(token: string) { return (await (await storeSession(token)).getOfferings()).current?.availablePackages ?? [] }
export async function storePurchase(token: string, item: Awaited<ReturnType<typeof storeOffers>>[number]) {
  if ((await api.me(token)).plan.pro) throw new Error('You already have Pro. Manage your existing subscription.')
  const sdk = await storeSession(token)
  await sdk.purchasePackage({ aPackage: item })
  return api.nativeSync(token)
}
export async function storeRestore(token: string) {
  await (await storeSession(token)).restorePurchases()
  return api.nativeSync(token)
}
export async function storeLogout() {
  const run = queue.then(async () => { if (configured) { await Purchases.logOut(); configuredUser = '' } })
  queue=run.catch(()=>undefined)
  return run
}
