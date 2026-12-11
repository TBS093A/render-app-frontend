// Result verification as users see it: alice's frame is rendered on bob's shared node and
// checked on carol's; the job details show the verdict, the node its reputation.
const { test, expect, frame } = require('./support');

async function renderedOnBobCheckedOnCarol(backend, checkFrame) {
    const [alice, bob, carol] = [await backend.user('alice'), await backend.user('bob'), await backend.user('carol')];
    const model = await backend.blendModel(alice);
    const bobNode = await backend.node(bob, { shared: true });
    const job = await backend.renderJob(alice, { model_id: model.id, frame_start: 1, frame_end: 1 });

    const [work] = await bobNode.agent.assignments(1, 30_000, { jobId: job.id });
    expect(work.outputs.prefix).toContain(`/renders/${job.id}/`);
    await bobNode.agent.run(work, { 'frame_0001.png': frame('grey') });

    // bob's node never checks its own work: the check waits for another owner's node
    const carolNode = await backend.node(carol, { shared: true });
    const [check] = await carolNode.agent.assignments(1, 30_000, { jobId: job.id });
    expect(check.outputs.prefix).toContain(`/checks/${job.id}/`);
    await carolNode.agent.run(check, { 'frame_0001.png': frame(checkFrame) });
    return { alice, bob, bobNode, job };
}

test('a matching re-render confirms the result', async ({ page, backend, signIn }) => {
    const { alice, bob, bobNode, job } = await renderedOnBobCheckedOnCarol(backend, 'grey');

    await signIn(alice, `view=jobs&id=${job.id}`);
    const details = page.locator('.element-details');
    await expect(details).toContainText('SUCCEEDED');
    await expect(details).toContainText('Tasks (1)');
    await expect(details).toContainText('confirmed by another node');
    await expect(details.locator('.check-task')).toContainText('Check of task #0');

    await page.context().clearCookies();
    await signIn(bob, `view=servers&id=${bobNode.id}`);
    await expect(page.locator('.element-details')).toContainText('67% (1 passed, 0 failed)');
});

test('a different re-render rejects the result and sends the task elsewhere', async ({ page, backend, signIn }) => {
    const { alice, bob, bobNode, job } = await renderedOnBobCheckedOnCarol(backend, 'black');

    await signIn(alice, `view=jobs&id=${job.id}`);
    const details = page.locator('.element-details');
    await expect(details).toContainText('rejected by another node');
    await expect(details).toContainText('result rejected by a check on another node');
    await expect(details).not.toContainText('Completed'); // the task runs again, the job goes on

    await page.context().clearCookies();
    await signIn(bob, `view=servers&id=${bobNode.id}`);
    await expect(page.locator('.element-details')).toContainText('33% (0 passed, 1 failed)');
});
