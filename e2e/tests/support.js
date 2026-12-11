// Scenario helpers: users and nodes through the API, a fake node agent, signing in the browser.
// Every test gets fresh users (unique logins), and the nodes it registered are deleted after it,
// so no node of one test is offered work from the next.
const fs = require('fs');
const os = require('os');
const path = require('path');
const base = require('@playwright/test');

const PASSWORD = 'Secret123!x';

// 16x16 PNG frames: the same frame twice passes a result check, grey vs black is rejected.
const FRAMES = {
    grey: 'iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAGUlEQVR42mNsaGhgIAUwMZAIRjWMahg6GgDJTAGg54KQ4AAAAABJRU5ErkJggg==',
    black: 'iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAEElEQVR42mNgGAWjYBTAAAADEAAB1y2EYwAAAABJRU5ErkJggg==',
};
const frame = (name) => Buffer.from(FRAMES[name], 'base64');

const unique = (name) => `${name}${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;

/**
 * A local folder with `files` ({ "relative/path": content }) inside a folder named `name`, for
 * folder pickers (e.g. an AI model: a Hugging Face snapshot with sub-folders). Returns its path.
 */
function localFolder(name, files) {
    const folder = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'xgpu-')), name);
    for (const [relative, content] of Object.entries(files)) {
        fs.mkdirSync(path.dirname(path.join(folder, relative)), { recursive: true });
        fs.writeFileSync(path.join(folder, relative), content);
    }
    return folder;
}

async function ok(response) {
    if (!response.ok()) {
        throw new Error(`${response.url()}: ${response.status()} ${response.statusText()} ${await response.text()}`);
    }
    return response.status() === 204 ? null : response.json();
}

/** Talks to a node's agent API like xgpu-agent, step by step. */
class FakeAgent {
    constructor(request, token) {
        this.request = request;
        this.headers = { Authorization: `Bearer ${token}` };
    }

    call(method, path, data) {
        return this.request.fetch(`/api/agent/v1${path}`, { method, headers: this.headers, data }).then(ok);
    }

    announce({ capabilities = ['blender-render'], gpu = [{ name: 'RTX 4090', memory: 24564 }] } = {}) {
        return this.call('PUT', '/self', { gpu, cpu: { cores: 8 }, ram: '32GB', capabilities, site: 'e2e' });
    }

    heartbeat(running = []) {
        return this.call('POST', '/heartbeat', { running_attempt_ids: running });
    }

    /** Heartbeats until the scheduler hands out ``count`` assignments (optionally scoped to ``jobId``). */
    async assignments(count = 1, timeoutMs = 30_000, { jobId } = {}) {
        const found = [];
        const deadline = Date.now() + timeoutMs;
        while (found.length < count) {
            if (Date.now() > deadline) {
                throw new Error(
                    `expected ${count} assignment(s)${jobId ? ` for job ${jobId}` : ''}, got ${found.length}`
                );
            }
            const beat = await this.heartbeat(found.map((a) => a.attempt_id));
            for (const assignment of beat.assignments) {
                const matchesJob =
                    !jobId ||
                    assignment.job_id === jobId ||
                    (assignment.outputs?.prefix || '').includes(`/${jobId}/`);
                if (matchesJob) {
                    found.push(assignment);
                } else {
                    // Release slot immediately if a stray queued job from another test was offered.
                    await this.event(assignment, { status: 'FAILED', error: 'e2e: unrelated job assignment ignored' });
                }
            }
            if (found.length < count) await new Promise((resolve) => setTimeout(resolve, 1000));
        }
        return found;
    }

    event(assignment, body) {
        return this.call('POST', `/attempts/${assignment.attempt_id}/events`, body);
    }

    /** Uploads a file the "container" wrote, the way the agent does (presigned POST policy). */
    async upload(assignment, name, data) {
        const { upload, prefix } = assignment.outputs;
        const response = await this.request.post(upload.url, {
            multipart: { ...upload.fields, key: prefix + name, file: { name, mimeType: 'image/png', buffer: data } },
        });
        if (!response.ok()) throw new Error(`upload ${name}: ${response.status()} ${await response.text()}`);
    }

    /** RUNNING -> progress -> (outputs) -> SUCCEEDED. */
    async run(assignment, files = {}) {
        await this.event(assignment, { status: 'RUNNING' });
        await this.event(assignment, { progress: 0.5, log_lines: ['Fra:1 Mem:10M'] });
        for (const [name, data] of Object.entries(files)) await this.upload(assignment, name, data);
        return this.event(assignment, { status: 'SUCCEEDED' });
    }
}

class Backend {
    constructor(request) {
        this.request = request;
        this.servers = [];
        this.jobs = [];
    }

    async user(name) {
        const login = unique(name);
        await ok(await this.request.post('/api/register', { data: { login, email: `${login}@example.com`, password: PASSWORD } }));
        const { access_token: token } = await ok(await this.request.post('/api/token', { form: { username: login, password: PASSWORD } }));
        return { login, token, headers: { Authorization: `Bearer ${token}` } };
    }

    get(user, path) {
        return this.request.get(`/api${path}`, { headers: user.headers }).then(ok);
    }

    post(user, path, data) {
        return this.request.post(`/api${path}`, { headers: user.headers, data }).then(ok);
    }

    /** A node of ``user`` with its agent already announced (online). */
    async node(user, { name = unique('node'), shared = false, capabilities } = {}) {
        const server = await this.post(user, '/servers', { name, type: 'RENDER', description: 'e2e node', is_shared: shared });
        this.servers.push({ user, id: server.id });
        const agent = new FakeAgent(this.request, server.token);
        await agent.announce({ capabilities });
        return { ...server, agent };
    }

    /** The agent of a node registered through the UI (its token was shown once there). */
    async agentOf(user, name, token) {
        const { items } = await this.get(user, '/servers?page=1&limit=100');
        const server = items.find((item) => item.name === name);
        this.servers.push({ user, id: server.id });
        return new FakeAgent(this.request, token);
    }

    /** A .blend model of ``user``, uploaded to its presigned URL like the browser does. */
    async blendModel(user, name = 'scene') {
        const model = await this.post(user, '/3d/models', { name, extension: 'blend', size: '4' });
        const upload = await this.request.put(model.upload_url, { data: Buffer.from('BLEND') });
        if (!upload.ok()) throw new Error(`model upload: ${upload.status()}`);
        return model;
    }

    async renderJob(user, params) {
        const job = await this.post(user, '/jobs', { workload_type: 'blender-render', params });
        this.jobs.push({ user, id: job.id });
        return job;
    }

    /** Unfinished jobs are cancelled (a requeued task must not reach the next test's nodes). */
    async cleanup() {
        for (const { user, id } of this.jobs) await this.request.post(`/api/jobs/${id}/cancel`, { headers: user.headers });
        for (const { user, id } of this.servers) await this.request.delete(`/api/servers/${id}`, { headers: user.headers });
    }
}

const test = base.test.extend({
    backend: async ({ request }, use) => {
        const backend = new Backend(request);
        await use(backend);
        await backend.cleanup();
    },
    /** Opens the dashboard as a user (the session is the token cookie the login form sets). */
    signIn: async ({ page, baseURL }, use) => {
        await use(async (user, query = '') => {
            await page.context().addCookies([{ name: 'xgpu_token', value: user.token, url: new URL(baseURL).origin }]);
            await page.goto(`/dashboard/${query ? `?${query}` : ''}`);
        });
    },
});

module.exports = { test, expect: base.expect, frame, unique, localFolder, PASSWORD };
