import { aiModels, credits, datasets, groups, jobs, models3d, renders, servers, sweeps } from '../services';
import { createResourceSlice } from './createResourceSlice';

/** Every paged resource of the dashboard, each with the same slice/thunk shape. */
export const resources = {
    models3d: createResourceSlice('models3d', models3d),
    aiModels: createResourceSlice('aiModels', aiModels),
    datasets: createResourceSlice('datasets', datasets),
    renders: createResourceSlice('renders', renders),
    servers: createResourceSlice('servers', servers),
    jobs: createResourceSlice('jobs', jobs),
    sweeps: createResourceSlice('sweeps', sweeps),
    groups: createResourceSlice('groups', groups),
    credits: createResourceSlice('credits', credits),
};
