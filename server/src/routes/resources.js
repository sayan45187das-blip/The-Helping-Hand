import { Router } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { sb } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { fail, text, int } from '../lib/http.js';
import { rawMultipart, readBody, saveUpload, removeUpload, UploadError } from '../lib/upload.js';

const router = Router();
const enc = encodeURIComponent;

router.use(requireAuth);

async function bookmarkedIds(userId) {
  const { data } = await sb(`resource_bookmarks?select=resource_id&user_id=eq.${userId}`);
  return new Set((data || []).map((b) => b.resource_id));
}

async function listResources(req, res) {
  try {
    const userId = Number(req.user.id);
    const { type, subject, course, semester, search, mine, limit, offset } = req.query;
    const pageSize = Math.min(Math.max(int(limit, 60), 1), 100);
    const start = Math.max(int(offset, 0), 0);

    let query = `resources?select=*&order=created_at.desc&limit=${pageSize}&offset=${start}`;
    if (type && type !== 'All') query += `&type=eq.${enc(String(type))}`;
    if (subject && subject !== 'All') query += `&subject=eq.${enc(String(subject))}`;
    if (course && course !== 'All') query += `&course=eq.${enc(String(course))}`;
    if (semester && semester !== 'All') query += `&semester=eq.${enc(String(semester))}`;
    if (mine === 'true') query += `&user_id=eq.${userId}`;
    if (search) {
      const term = text(search, 80).replace(/[(),*]/g, ' ').trim();
      if (term) {
        query += `&or=${enc(
          `(title.ilike.*${term}*,subject.ilike.*${term}*,description.ilike.*${term}*,course.ilike.*${term}*)`
        )}`;
      }
    }

    const [resourcesRes, bookmarks] = await Promise.all([
      sb(query),
      bookmarkedIds(userId),
    ]);
    if (resourcesRes.error) throw new Error(resourcesRes.error.message);

    const resources = (resourcesRes.data || []).map((r) => ({
      ...r,
      bookmarked: bookmarks.has(r.id) ? 1 : 0,
      is_owner: Number(r.user_id) === userId,
      download_url: r.file_url ? `/api/resources/${r.id}/download` : '',
    }));

    res.json({ resources, hasMore: resources.length === pageSize });
  } catch (err) {
    fail(res, err, 'Failed to load resources.');
  }
}

router.get('/', listResources);
// Same query parameters as the list endpoint; kept for the documented API surface.
router.get('/search', listResources);

router.get('/:id', async (req, res) => {
  try {
    const id = int(req.params.id, 0);
    const userId = Number(req.user.id);
    const { data, error } = await sb(`resources?select=*&id=eq.${id}`);
    if (error) throw new Error(error.message);
    const resource = data?.[0];
    if (!resource) return res.status(404).json({ error: 'Resource not found.' });

    const bookmarks = await bookmarkedIds(userId);
    res.json({
      resource: {
        ...resource,
        bookmarked: bookmarks.has(resource.id) ? 1 : 0,
        is_owner: Number(resource.user_id) === userId,
        download_url: resource.file_url ? `/api/resources/${resource.id}/download` : '',
      },
    });
  } catch (err) {
    fail(res, err, 'Failed to load the resource.');
  }
});

router.post('/', rawMultipart, readBody, async (req, res) => {
  try {
    const body = req.fields || {};
    const title = text(body.title, 160);
    const subject = text(body.subject, 120);
    const description = text(body.description, 4000);

    if (!title || !subject) {
      return res.status(400).json({ error: 'Resource title and subject are required.' });
    }
    if (!description) {
      return res.status(400).json({ error: 'Add a short description of the resource.' });
    }

    const file = req.files?.file || req.files?.resource || req.files?.document;
    let stored = null;

    if (file) {
      try {
        stored = saveUpload(file, 'resource');
      } catch (err) {
        if (err instanceof UploadError) return res.status(err.status).json({ error: err.message });
        throw err;
      }
    }

    const link = text(body.link_or_content, 8000);

    if (!stored && !link) {
      return res.status(400).json({ error: 'Upload a file or write the study notes in the notes field.' });
    }

    const { data, error } = await sb('resources', {
      method: 'POST',
      body: {
        user_id: Number(req.user.id),
        author_name: req.user.name,
        title,
        description,
        type: text(body.type, 60) || 'Study Guide',
        subject,
        course: text(body.course, 120),
        semester: text(body.semester, 40),
        format: text(body.format, 40) || (stored ? stored.fileType.toUpperCase() : 'Guide'),
        link_or_content: link || (stored ? `Download: ${stored.fileName}` : ''),
        file_url: stored?.url || text(body.file_url, 500),
        file_name: stored?.fileName || text(body.file_name, 240),
        file_type: stored?.fileType || text(body.file_type, 20),
        file_size: stored?.fileSize || int(body.file_size, 0),
        mime_type: stored?.mimeType || text(body.mime_type, 120),
        storage_path: stored?.storagePath || '',
      },
    });
    if (error) {
      if (stored) removeUpload(stored.storagePath);
      throw new Error(error.message);
    }

    res.status(201).json({
      resource: {
        ...data[0],
        bookmarked: 0,
        is_owner: true,
        download_url: data[0].file_url ? `/api/resources/${data[0].id}/download` : '',
      },
    });
  } catch (err) {
    fail(res, err, 'Failed to share the resource.');
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const id = int(req.params.id, 0);
    const { data, error } = await sb(`resources?select=*&id=eq.${id}`);
    if (error) throw new Error(error.message);
    const resource = data?.[0];
    if (!resource) return res.status(404).json({ error: 'Resource not found.' });
    if (Number(resource.user_id) !== Number(req.user.id)) {
      return res.status(403).json({ error: 'You can only delete resources you uploaded.' });
    }

    const { error: deleteError } = await sb(`resources?id=eq.${id}`, { method: 'DELETE' });
    if (deleteError) throw new Error(deleteError.message);
    removeUpload(resource.storage_path);

    res.json({ deleted: true, id });
  } catch (err) {
    fail(res, err, 'Failed to delete the resource.');
  }
});

router.get('/:id/download', async (req, res) => {
  try {
    const id = int(req.params.id, 0);
    const { data, error } = await sb(`resources?select=*&id=eq.${id}`);
    if (error) throw new Error(error.message);
    const resource = data?.[0];
    if (!resource) return res.status(404).json({ error: 'Resource not found.' });

    await sb(`resources?id=eq.${id}`, {
      method: 'PATCH',
      body: { downloads: (resource.downloads || 0) + 1 },
    });

    if (!resource.storage_path || !fs.existsSync(resource.storage_path)) {
      return res.status(404).json({ error: 'This resource has no file attached.' });
    }

    res.download(resource.storage_path, resource.file_name || path.basename(resource.storage_path));
  } catch (err) {
    fail(res, err, 'Failed to download the resource.');
  }
});

router.post('/:id/bookmark', async (req, res) => {
  try {
    const userId = Number(req.user.id);
    const resourceId = int(req.params.id, 0);

    const { data: existing, error } = await sb(
      `resource_bookmarks?select=resource_id&user_id=eq.${userId}&resource_id=eq.${resourceId}`
    );
    if (error) throw new Error(error.message);

    if (existing?.length) {
      const removed = await sb(`resource_bookmarks?user_id=eq.${userId}&resource_id=eq.${resourceId}`, {
        method: 'DELETE',
      });
      if (removed.error) throw new Error(removed.error.message);
      return res.json({ bookmarked: false });
    }

    const added = await sb('resource_bookmarks', {
      method: 'POST',
      body: { user_id: userId, resource_id: resourceId },
    });
    if (added.error) throw new Error(added.error.message);
    res.json({ bookmarked: true });
  } catch (err) {
    fail(res, err, 'Failed to update the bookmark.');
  }
});

export default router;
