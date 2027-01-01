// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createInitialState } from './data'
import type { LabelReading } from './lib/api'

const store = {
  state: createInitialState(),
  ai: { enabled: true, vision: true },
  showUpgrade: vi.fn(),
  refreshAccount: vi.fn(async () => undefined),
}
const aiLabel = vi.fn()

vi.mock('./storeContext', () => ({ useStore: () => store }))
vi.mock('./lib/api', async (importOriginal) => ({ ...(await importOriginal<typeof import('./lib/api')>()), api: { aiLabel: (...args: unknown[]) => aiLabel(...args) } }))
vi.mock('./lib/aiConsent', () => ({ confirmAiRequest: () => true }))
vi.mock('./lib/photo', () => ({ toJpegDataUrl: vi.fn(async () => 'data:image/jpeg;base64,AAAA') }))

const reading: LabelReading = { name: 'Oat Bar', brand: 'Acme', servingGrams: 40, per100: { kcal: 420, protein: 9, carbs: 62, fat: 15 }, confidence: 'high', mismatch: false }

afterEach(() => {
  cleanup()
  aiLabel.mockReset()
  store.ai = { enabled: true, vision: true }
})

describe('nutrition label photo (FIT-PEER-07)', () => {
  it('sends a sharper photo in label mode and hands back the per-100 g reading', async () => {
    const { LabelPhotoButton } = await import('./components/nutrition/LabelPhotoButton')
    const { toJpegDataUrl } = await import('./lib/photo')
    aiLabel.mockResolvedValue({ label: reading })
    const onRead = vi.fn()
    render(<LabelPhotoButton token="tok" onRead={onRead} />)
    const input = screen.getByLabelText('Photo of the nutrition label') as HTMLInputElement
    fireEvent.change(input, { target: { files: [new File(['x'], 'label.jpg', { type: 'image/jpeg' })] } })
    await waitFor(() => expect(onRead).toHaveBeenCalledWith(reading))
    expect(toJpegDataUrl).toHaveBeenCalledWith(expect.any(File), 1600)
    expect(aiLabel).toHaveBeenCalledWith('tok', 'data:image/jpeg;base64,AAAA', 'en')
  })

  it('shows the server message when no label is found', async () => {
    const { LabelPhotoButton } = await import('./components/nutrition/LabelPhotoButton')
    aiLabel.mockRejectedValue(new Error("Couldn't find a nutrition label in that photo. Try a closer, sharper shot."))
    render(<LabelPhotoButton token="tok" onRead={vi.fn()} />)
    fireEvent.change(screen.getByLabelText('Photo of the nutrition label'), { target: { files: [new File(['x'], 'x.jpg', { type: 'image/jpeg' })] } })
    expect((await screen.findByRole('alert')).textContent).toMatch(/nutrition label/)
  })

  it('is hidden when photo recognition is off', async () => {
    const { LabelPhotoButton } = await import('./components/nutrition/LabelPhotoButton')
    store.ai = { enabled: true, vision: false }
    const { container } = render(<LabelPhotoButton token="tok" onRead={vi.fn()} />)
    expect(container.innerHTML).toBe('')
  })
})
