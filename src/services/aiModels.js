import { createResource } from './resource';
import { postFiles } from './storage';

const resource = createResource('/ai/models');

export const aiModels = {
    ...resource,

    /**
     * Upload files under the model's prefix with the presigned POST policy from its detail
     * (`upload` is present only for users allowed to edit the model).
     */
    uploadFiles(model, files, onProgress) {
        if (!model.upload) throw new Error('You cannot upload files to this model');
        return postFiles(model.upload, model.path, files, onProgress);
    },

    /** Create the model and upload its first files. */
    async createWithFiles({ name, is_public, files }, onProgress) {
        const model = await resource.create({ name, is_public });
        if (files.length) await aiModels.uploadFiles(model, files, onProgress);
        return model;
    },
};
