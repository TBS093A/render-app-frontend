// The user's projects as select options, shared by every form that places work in a project
// (jobs, experiments, model families) and by the jobs list filter.
import { MAX_PAGE_LIMIT, projects } from '../../services';
import { useAsync } from '../../hooks/useAsync';

/** { projects, options, loading }: options are [{ value: '<id>', label }] without an "all" entry. */
export function useProjectOptions() {
    const state = useAsync(() => projects.list({ page: 1, limit: MAX_PAGE_LIMIT }), []);
    const items = state.data?.items || [];
    return {
        projects: items,
        options: items.map((project) => ({ value: String(project.id), label: `${project.name} (${project.slug})` })),
        loading: state.loading,
    };
}

/** project id -> its name (or "#id" for a project the user cannot see). */
export function useProjectNames() {
    const { projects: items } = useProjectOptions();
    return (id) => items.find((project) => project.id === id)?.name || (id ? `#${id}` : '-');
}

/** Options of a required project select: a placeholder first. */
export function withPlaceholder({ options, loading }, label = 'Choose a project') {
    return [{ value: '', label: loading ? 'Loading projects…' : label }].concat(options);
}
