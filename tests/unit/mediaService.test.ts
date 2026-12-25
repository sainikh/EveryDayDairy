import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  requireSupabase: vi.fn(), upload: vi.fn(), remove: vi.fn(), createSignedUrl: vi.fn(),
  insert: vi.fn(), select: vi.fn(), single: vi.fn(), eq: vi.fn(), order: vi.fn(), del: vi.fn(),
}))

vi.mock('@/infrastructure/supabaseClient', () => ({ requireSupabase: mocks.requireSupabase }))
vi.mock('uuid', () => ({ v4: () => 'attachment-1' }))

import { mediaService } from '@/services/mediaService'

const attachmentRow = {
  id: 'attachment-1', user_id: 'user-1', entry_id: 'entry-1', bucket_id: 'diary-media',
  storage_path: 'user-1/entry-1/attachment-1.png', file_name: 'photo.png',
  mime_type: 'image/png', size_bytes: 10, created_at: '2025-01-01T00:00:00.000Z',
}

describe('mediaService', () => {
  beforeEach(() => {
    for (const fn of Object.values(mocks)) if (typeof fn === 'function') fn.mockReset()
    mocks.upload.mockResolvedValue({ error: null })
    mocks.remove.mockResolvedValue({ error: null })
    mocks.createSignedUrl.mockResolvedValue({ data: { signedUrl: 'https://signed.test/file' }, error: null })
    mocks.single.mockResolvedValue({ data: attachmentRow, error: null })
    mocks.select.mockReturnValue({ single: mocks.single })
    mocks.insert.mockReturnValue({ select: mocks.select })
    mocks.eq.mockReturnValue({ eq: mocks.eq, order: mocks.order })
    mocks.order.mockResolvedValue({ data: [attachmentRow], error: null })
    mocks.del.mockReturnValue({ eq: mocks.eq })
    mocks.requireSupabase.mockReturnValue({
      storage: { from: () => ({ upload: mocks.upload, remove: mocks.remove, createSignedUrl: mocks.createSignedUrl }) },
      from: () => ({ insert: mocks.insert, select: () => ({ eq: mocks.eq }), delete: mocks.del }),
    })
  })

  it('rejects empty and oversized files before contacting Supabase', async () => {
    await expect(mediaService.uploadAttachment(new File([], 'empty.png', { type: 'image/png' }), 'u', 'e'))
      .rejects.toThrow(/between 1 byte and 10 MB/)
    await expect(mediaService.uploadAttachment(new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'large.png', { type: 'image/png' }), 'u', 'e'))
      .rejects.toThrow(/between 1 byte and 10 MB/)
    expect(mocks.requireSupabase).not.toHaveBeenCalled()
  })

  it('rejects unsupported MIME types', async () => {
    await expect(mediaService.uploadAttachment(new File(['x'], 'script.js', { type: 'text/javascript' }), 'u', 'e'))
      .rejects.toThrow('Unsupported file type: text/javascript')
  })

  it('uploads supported media into a user-scoped path and maps metadata', async () => {
    const file = new File(['image-data'], 'My photo.PNG', { type: 'image/png' })
    await expect(mediaService.uploadAttachment(file, 'user-1', 'entry-1')).resolves.toEqual({
      id: 'attachment-1', userId: 'user-1', entryId: 'entry-1', bucketId: 'diary-media',
      storagePath: 'user-1/entry-1/attachment-1.png', fileName: 'photo.png', mimeType: 'image/png',
      sizeBytes: 10, createdAt: '2025-01-01T00:00:00.000Z',
    })
    expect(mocks.upload).toHaveBeenCalledWith('user-1/entry-1/attachment-1.png', file, {
      contentType: 'image/png', cacheControl: '3600', upsert: false,
    })
  })

  it('reports storage upload failures', async () => {
    mocks.upload.mockResolvedValue({ error: { message: 'quota exceeded' } })
    await expect(mediaService.uploadAttachment(new File(['x'], 'a.pdf', { type: 'application/pdf' }), 'u', 'e'))
      .rejects.toThrow('Upload failed: quota exceeded')
  })

  it('removes the uploaded object when metadata insert fails', async () => {
    mocks.single.mockResolvedValue({ data: null, error: { message: 'insert rejected' } })
    await expect(mediaService.uploadAttachment(new File(['x'], 'a.pdf', { type: 'application/pdf' }), 'u', 'e'))
      .rejects.toThrow('Failed to save attachment metadata: insert rejected')
    expect(mocks.remove).toHaveBeenCalledWith(['u/e/attachment-1.pdf'])
  })

  it('returns signed URLs and reports signing errors', async () => {
    await expect(mediaService.getSignedUrl('u/e/a.png', 60)).resolves.toBe('https://signed.test/file')
    expect(mocks.createSignedUrl).toHaveBeenCalledWith('u/e/a.png', 60)
    mocks.createSignedUrl.mockResolvedValue({ data: null, error: { message: 'not found' } })
    await expect(mediaService.getSignedUrl('missing')).rejects.toThrow('not found')
    mocks.createSignedUrl.mockResolvedValue({ data: null, error: null })
    await expect(mediaService.getSignedUrl('missing')).rejects.toThrow('Failed to create signed URL')
  })

  it('lists entry attachments, propagates errors, and deletes storage and metadata', async () => {
    await expect(mediaService.listEntryAttachments('entry-1', 'user-1')).resolves.toMatchObject([
      { id: 'attachment-1', userId: 'user-1', entryId: 'entry-1' },
    ])
    expect(mocks.eq).toHaveBeenNthCalledWith(1, 'entry_id', 'entry-1')
    expect(mocks.eq).toHaveBeenNthCalledWith(2, 'user_id', 'user-1')
    mocks.order.mockResolvedValue({ data: null, error: { message: 'query failed' } })
    await expect(mediaService.listEntryAttachments('entry-1', 'user-1')).rejects.toThrow('query failed')

    mocks.eq.mockReturnValue({ eq: mocks.eq, order: mocks.order })
    await mediaService.deleteAttachment({
      id: 'a1', userId: 'user-1', entryId: 'e1', bucketId: 'private', storagePath: 'user-1/e1/a.png',
      fileName: 'a.png', mimeType: 'image/png', sizeBytes: 10, createdAt: '',
    })
    expect(mocks.remove).toHaveBeenCalledWith(['user-1/e1/a.png'])
    expect(mocks.del).toHaveBeenCalledOnce()
  })
})
