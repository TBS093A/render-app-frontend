import client, { data } from './client';
import { createResource } from './resource';
import { postFiles } from './storage';

const resource = createResource('/datasets');

/** Datasets: folders of input files. Open while uploading; sealed (immutable) before jobs use them. */
export const datasets = {
    ...resource,

    isSealed: (dataset) => Boolean(dataset?.sealed_at),

    files: (id, { page = 1, limit = 20, folder = '' } = {}) =>
        client.get(`${resource.itemPath(id)}/files`, { params: { page, limit, folder } }).then(data),

    seal: (id) => client.post(`${resource.itemPath(id)}/seal`).then(data),

    /** Upload under the dataset's prefix with its policy (present for the owner while it is open). */
    uploadFiles(dataset, files, onProgress) {
        if (!dataset.upload) throw new Error('This dataset is sealed or not yours: files cannot be added');
        return postFiles(dataset.upload, dataset.path, files, onProgress);
    },

    /** Create the dataset, upload its files and, when asked, seal it. */
    async createWithFiles({ name, description, is_public, files, seal }, onProgress) {
        const dataset = await resource.create({ name, description: description || null, is_public });
        if (files.length) await datasets.uploadFiles(dataset, files, onProgress);
        return seal && files.length ? datasets.seal(dataset.id) : dataset;
    },
};
