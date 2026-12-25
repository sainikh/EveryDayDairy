import { v4 as uuidv4 } from 'uuid'
import { requireSupabase } from '@/infrastructure/supabaseClient'
import type { DiaryAttachment } from '@/domain/entry'

const BUCKET_ID = 'diary-media'
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024 // 10 MB
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'audio/mpeg',
  'audio/webm',
  'application/pdf',
])

interface DbAttachmentRow {
  id: string
  user_id: string
  entry_id: string
  bucket_id: string
  storage_path: string
  file_name: string
  mime_type: string
  size_bytes: number
  created_at: string
}

function toDomainAttachment(row: DbAttachmentRow): DiaryAttachment {
  return {
    id: row.id,
    userId: row.user_id,
    entryId: row.entry_id,
    bucketId: row.bucket_id,
    storagePath: row.storage_path,
    fileName: row.file_name,
    mimeType: row.mime_type,
    sizeBytes: row.size_bytes,
    createdAt: row.created_at,
  }
}

function sanitizeExtension(fileName: string): string {
  const parts = fileName.split('.')
  const ext = parts.length > 1 ? parts.pop()!.toLowerCase().replace(/[^a-z0-9]/g, '') : ''
  return ext || 'bin'
}

/**
 * Handles binary media uploads to Object Storage (Supabase Storage) while storing
 * only lightweight metadata in PostgreSQL so the database never bloats.
 */
export const mediaService = {
  /** Validates file size & MIME type, uploads to private Object Storage, and records metadata. */
  async uploadAttachment(
    file: File,
    userId: string,
    entryId: string,
  ): Promise<DiaryAttachment> {
    if (file.size <= 0 || file.size > MAX_FILE_SIZE_BYTES) {
      throw new Error('File must be between 1 byte and 10 MB.')
    }
    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      throw new Error(`Unsupported file type: ${file.type || 'unknown'}`)
    }

    const client = requireSupabase()
    const attachmentId = uuidv4()
    const ext = sanitizeExtension(file.name)
    // Folder prefix MUST be userId to satisfy storage.objects RLS policy
    const storagePath = `${userId}/${entryId}/${attachmentId}.${ext}`

    const { error: uploadError } = await client.storage
      .from(BUCKET_ID)
      .upload(storagePath, file, {
        contentType: file.type,
        cacheControl: '3600',
        upsert: false,
      })

    if (uploadError) {
      throw new Error(`Upload failed: ${uploadError.message}`)
    }

    const { data, error: dbError } = await client
      .from('attachments')
      .insert({
        id: attachmentId,
        user_id: userId,
        entry_id: entryId,
        bucket_id: BUCKET_ID,
        storage_path: storagePath,
        file_name: file.name,
        mime_type: file.type,
        size_bytes: file.size,
      })
      .select('*')
      .single()

    if (dbError) {
      // Roll back the orphaned object if metadata insert fails
      await client.storage.from(BUCKET_ID).remove([storagePath])
      throw new Error(`Failed to save attachment metadata: ${dbError.message}`)
    }

    return toDomainAttachment(data as DbAttachmentRow)
  },

  /** Generates a short-lived signed URL (default 1 hour) for private media playback/viewing. */
  async getSignedUrl(storagePath: string, expiresInSeconds = 3600): Promise<string> {
    const client = requireSupabase()
    const { data, error } = await client.storage
      .from(BUCKET_ID)
      .createSignedUrl(storagePath, expiresInSeconds)

    if (error || !data?.signedUrl) {
      throw new Error(error?.message ?? 'Failed to create signed URL')
    }
    return data.signedUrl
  },

  /** Lists all attachments belonging to a specific diary entry. */
  async listEntryAttachments(entryId: string, userId: string): Promise<DiaryAttachment[]> {
    const client = requireSupabase()
    const { data, error } = await client
      .from('attachments')
      .select('*')
      .eq('entry_id', entryId)
      .eq('user_id', userId)
      .order('created_at', { ascending: true })

    if (error) throw new Error(error.message)
    return (data as DbAttachmentRow[]).map(toDomainAttachment)
  },

  /** Deletes an attachment from both Object Storage and PostgreSQL metadata. */
  async deleteAttachment(attachment: DiaryAttachment): Promise<void> {
    const client = requireSupabase()
    await client.storage.from(attachment.bucketId).remove([attachment.storagePath])

    const { error } = await client
      .from('attachments')
      .delete()
      .eq('id', attachment.id)
      .eq('user_id', attachment.userId)

    if (error) throw new Error(error.message)
  },
}
