// Sweeps: one workload over a grid of params typed as JSON; every trial is a job, the best one
// by the objective is marked, and a trial's job links back to its sweep.
const { test, expect } = require('./support');

test('a grid of render settings, the fastest trial marked', async ({ page, backend, signIn }) => {
    const alice = await backend.user('alice');
    await backend.blendModel(alice, 'bench');
    const node = await backend.node(alice);

    await signIn(alice, 'view=sweeps');
    await page.click('.create-button');
    await page.getByLabel('WORKLOAD').selectOption('blender-render');
    await page.getByLabel('NAME', { exact: true }).fill('samples bench');
    await page.getByLabel(/^Model Id\b/).selectOption({ label: 'bench v1.0 (.blend)' });
    // a param of the grid leaves the shared form; an unknown one is refused
    await page.getByLabel(/^SWEEP OVER\b/).fill('{"nope": [1]}');
    await expect(page.getByText('Not a param of this workload: nope')).toBeVisible();
    await page.getByLabel(/^SWEEP OVER\b/).fill('{"samples": [16, 64]}');
    await expect(page.getByLabel('Samples', { exact: true })).toHaveCount(0);
    await page.getByLabel('OBJECTIVE METRIC').fill('duration_seconds');
    await page.getByRole('button', { name: 'START 2 TRIALS' }).click();

    const sweep = page.locator('.element-details');
    await expect(sweep).toContainText('Trials (2)');
    await expect(sweep).toContainText('samples=16');
    await expect(sweep).toContainText('samples=64');

    // each trial is an ordinary job on the node, with its own value
    const seen = [];
    for (const _ of [1, 2]) {
        const [assignment] = await node.agent.assignments(1);
        seen.push(assignment.command.join(' ').match(/samples = (\d+)/)[1]);
        await node.agent.run(assignment);
    }
    expect(seen.sort()).toEqual(['16', '64']);

    await expect(sweep).toContainText('SUCCEEDED', { timeout: 20_000 });
    await expect(sweep.locator('.best-trial')).toHaveCount(1);
    await expect(sweep).toContainText(/Best:?\s*trial \d/);

    // a trial's job links back to the sweep
    await sweep.locator('.trials-table button', { hasText: 'job' }).first().click();
    const job = page.locator('.element-details');
    await expect(job).toContainText(/Trial \d of sweep/);
    await job.getByRole('button', { name: /Trial \d of sweep/ }).click();
    await expect(page.locator('.element-details')).toContainText('Trials (2)');
});
