import { Capacitor } from '@capacitor/core'

/**
 * Barcode scanning with the best engine available:
 * - Android app: Google ML Kit's native full-screen scanner (no camera permission needed)
 * - Browsers with BarcodeDetector (Chrome on Android, ChromeOS, macOS): built-in detector
 * - Everything else, including iPhone Safari and the iOS app: ZXing, loaded on demand
 */

const RETAIL = ['ean_13', 'ean_8', 'upc_a', 'upc_e']

export class ScanError extends Error {}

export const nativeScanAvailable = () => Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('BarcodeScanner')

export const webScanAvailable = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia

export const canScan = () => nativeScanAvailable() || webScanAvailable()

/** Opens the native scanner UI. Resolves the code, or undefined if the user cancels. */
export async function scanNative(): Promise<string | undefined> {
  const { BarcodeScanner, BarcodeFormat } = await import('@capacitor-mlkit/barcode-scanning')
  if (Capacitor.getPlatform() === 'android') {
    const { available } = await BarcodeScanner.isGoogleBarcodeScannerModuleAvailable()
    if (!available) {
      await BarcodeScanner.installGoogleBarcodeScannerModule()
      throw new ScanError('The scanner is being installed by Google Play. Try again in a moment.')
    }
  }
  try {
    const { barcodes } = await BarcodeScanner.scan({ formats: [BarcodeFormat.Ean13, BarcodeFormat.Ean8, BarcodeFormat.UpcA, BarcodeFormat.UpcE] })
    return barcodes[0]?.rawValue
  } catch (err) {
    if (/cancel/i.test((err as Error).message)) return undefined
    throw err
  }
}

type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> }
type DetectorCtor = { new (o: { formats: string[] }): Detector; getSupportedFormats?: () => Promise<string[]> }

async function nativeDetector(): Promise<Detector | undefined> {
  const Ctor = (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector
  if (!Ctor) return undefined
  try {
    const supported = (await Ctor.getSupportedFormats?.()) ?? RETAIL
    const formats = RETAIL.filter((f) => supported.includes(f))
    return formats.length ? new Ctor({ formats }) : undefined
  } catch {
    return undefined
  }
}

function cameraError(err: unknown): ScanError {
  const name = (err as DOMException)?.name
  if (!window.isSecureContext) return new ScanError('The camera only works over a secure (https) connection. Type the barcode number instead.')
  if (name === 'NotAllowedError' || name === 'SecurityError') return new ScanError('Camera access was blocked. Allow it in your settings, or type the barcode number.')
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return new ScanError('No camera found. Type the barcode number instead.')
  return new ScanError('Camera unavailable. Type the barcode number instead.')
}

/**
 * Start scanning into a <video> element. Calls onCode once with the first code found.
 * Returns a stop function that releases the camera.
 */
export async function startWebScan(video: HTMLVideoElement, onCode: (code: string) => void): Promise<() => void> {
  if (!webScanAvailable()) throw cameraError(new DOMException('', 'NotFoundError'))
  let stream: MediaStream
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })
  } catch (err) {
    throw cameraError(err)
  }
  let stopped = false
  let done = false
  const cleanups: (() => void)[] = [() => stream.getTracks().forEach((t) => t.stop())]
  const stop = () => { stopped = true; cleanups.forEach((fn) => { try { fn() } catch { /* already stopped */ } }) }
  const found = (code: string) => {
    if (done || stopped || !/^\d{8,14}$/.test(code)) return
    done = true
    stop()
    onCode(code)
  }

  const detector = await nativeDetector()
  if (detector) {
    video.srcObject = stream
    await video.play().catch(() => undefined)
    void (async () => {
      while (!stopped) {
        const codes = await detector.detect(video).catch(() => [])
        if (codes[0]?.rawValue) { found(codes[0].rawValue); break }
        await new Promise((r) => setTimeout(r, 200))
      }
    })()
    return stop
  }

  // ZXing fallback (~120 KB gzipped), only downloaded when someone scans.
  const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([import('@zxing/browser'), import('@zxing/library')])
  if (stopped) return stop
  const hints = new Map<number, unknown>([
    [DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E]],
    [DecodeHintType.TRY_HARDER, true],
  ])
  const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 120 })
  const controls = await reader.decodeFromStream(stream, video, (result) => { if (result) found(result.getText()) })
  cleanups.unshift(() => controls.stop())
  return stop
}
