import { beforeEach, describe, expect, it, vi } from 'vitest'

const dl = Object.assign(vi.fn(), { isAvailable: vi.fn(() => true) })
const story = Object.assign(vi.fn(), { isAvailable: vi.fn(() => true) })
vi.mock('@tma.js/sdk-react', () => ({ downloadFile: dl, shareStory: story }))

const { downloadFile, shareToStory } = await import('../files')

describe('native files helpers', () => {
  beforeEach(() => {
    dl.mockReset()
    story.mockReset()
    dl.isAvailable.mockReturnValue(true)
    story.isAvailable.mockReturnValue(true)
  })

  it('downloadFile is false on old clients and never calls the SDK', async () => {
    dl.isAvailable.mockReturnValue(false)
    expect(await downloadFile('https://x/r.csv', 'r.csv')).toBe(false)
    expect(dl).not.toHaveBeenCalled()
  })

  it('downloadFile reports a refused download as false', async () => {
    dl.mockRejectedValueOnce(new Error('cancelled'))
    expect(await downloadFile('https://x/r.csv', 'r.csv')).toBe(false)
    dl.mockResolvedValueOnce(undefined)
    expect(await downloadFile('https://x/r.csv', 'r.csv')).toBe(true)
  })

  it('shareToStory passes the link widget and feature-detects', () => {
    expect(shareToStory('https://x/s.png', { widgetLink: { url: 'https://t.me/bot?start=r1', name: 'Join' } })).toBe(true)
    expect(story).toHaveBeenCalledWith('https://x/s.png', { text: undefined, widgetLink: { url: 'https://t.me/bot?start=r1', name: 'Join' } })
    story.isAvailable.mockReturnValue(false)
    expect(shareToStory('https://x/s.png')).toBe(false)
  })
})
