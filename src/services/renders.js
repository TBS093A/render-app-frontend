import { createResource } from './resource';

// Renders are created by blender-render jobs: there is no create call; update(id, { name }) renames.
const { create, ...resource } = createResource('/3d/renders');

export const renders = resource;
