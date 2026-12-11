import {
    aiModels,
    auditEvents,
    credits,
    datasets,
    endpoints,
    groups,
    jobs,
    models3d,
    pools,
    projects,
    renders,
    servers,
    sweeps,
} from '../services';
import { createResourceSlice } from './createResourceSlice';

/** Every paged resource of the dashboard, each with the same slice/thunk shape. */
export const resources = {
    models3d: createResourceSlice('models3d', models3d),
    aiModels: createResourceSlice('aiModels', aiModels),
    datasets: createResourceSlice('datasets', datasets),
    renders: createResourceSlice('renders', renders),
    servers: createResourceSlice('servers', servers),
    pools: createResourceSlice('pools', pools),
    jobs: createResourceSlice('jobs', jobs),
    sweeps: createResourceSlice('sweeps', sweeps),
    endpoints: createResourceSlice('endpoints', endpoints),
    groups: createResourceSlice('groups', groups),
    projects: createResourceSlice('projects', projects),
    audit: createResourceSlice('audit', auditEvents),
    credits: createResourceSlice('credits', credits),
};
