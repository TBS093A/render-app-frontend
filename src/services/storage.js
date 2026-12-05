// Files never pass through the backend: it hands out presigned URLs and the browser talks to the
// object storage directly. A separate axios instance, so the user token is never sent there.
import axios from 'axios';

const storage = axios.create();

const progressHandler = (onProgress, done = 0, total = 0) => (event) => {
    if (!onProgress) return;
    const size = total || event.total || 0;
    onProgress(size ? Math.min(1, (done + event.loaded) / size) : 0);
};

/** Presigned PUT: the file is the request body. */
export async function putFile(url, file, onProgress) {
    await storage.put(url, file, {
        headers: { 'Content-Type': file.type || 'application/octet-stream' },
        onUploadProgress: progressHandler(onProgress),
    });
    onProgress?.(1);
}

/**
 * Name of a file under the upload prefix: its path inside a picked folder (without the folder
 * itself, so a model folder's `tokenizer/vocab.json` stays in `tokenizer/`), else its name.
 */
export const uploadName = (file) => {
    const relative = file.webkitRelativePath || '';
    const slash = relative.indexOf('/');
    return slash > 0 ? relative.slice(slash + 1) : file.name;
};

/**
 * Presigned POST ({url, fields}): a multipart form with every policy field, the object key
 * (prefix + uploadName) and the file as the last field. Files go one after another; progress
 * is reported for all of them together.
 */
export async function postFiles(policy, prefix, files, onProgress) {
    const total = files.reduce((sum, file) => sum + file.size, 0);
    let done = 0;
    for (const file of files) {
        const form = new FormData();
        Object.entries(policy.fields || {})
            .filter(([name]) => name !== 'key')
            .forEach(([name, value]) => form.append(name, value));
        form.append('key', `${prefix}${uploadName(file)}`);
        form.append('file', file);
        await storage.post(policy.url, form, { onUploadProgress: progressHandler(onProgress, done, total) });
        done += file.size;
    }
    onProgress?.(1);
}

export const fileExtension = (name) => {
    const dot = name.lastIndexOf('.');
    return dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
};
