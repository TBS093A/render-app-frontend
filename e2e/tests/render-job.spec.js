// The main path through the UI: upload a scene, register a node, render, open the result.
// The node is a fake agent driven from the test (assignments, progress, success).
const { test, expect, unique } = require('./support');

test('upload a scene, register a node, render on it and open the render', async ({ page, backend, signIn }) => {
    const alice = await backend.user('alice');
    await signIn(alice, 'view=3d-models');

    // 3D model: the browser uploads the file to its presigned URL
    await page.click('.create-button');
    await page.fill('#field-name', 'shot');
    await page.setInputFiles('input.upload_input', { name: 'shot.blend', mimeType: 'application/octet-stream', buffer: Buffer.from('BLEND') });
    await page.click('form button[type="submit"]');
    await page.keyboard.press('Escape');
    await expect(page.locator('.item-row', { hasText: 'shot' })).toBeVisible();

    // GPU node: the token is shown once, the agent comes online with it
    const nodeName = unique('rtx');
    await page.getByText('GPU Nodes').first().click();
    await page.click('.create-button');
    await page.fill('#field-name', nodeName);
    await page.fill('#field-description', 'e2e node');
    await page.click('form button[type="submit"]');
    await expect(page.getByText('This token is shown only once')).toBeVisible();
    const token = (await page.locator('.token-reveal pre.code-block').first().innerText()).trim();
    await page.keyboard.press('Escape');
    const agent = await backend.agentOf(alice, nodeName, token);
    await agent.announce();
    await agent.heartbeat();
    await page.click('.refresh-button');
    await expect(page.locator('.item-row', { hasText: nodeName })).toContainText('ONLINE');

    // Job: 8 frames in chunks of 4 -> 2 tasks, one at a time on the node
    await page.getByText('Jobs', { exact: true }).click();
    await page.click('.create-button');
    await page.getByLabel('WORKLOAD').selectOption('blender-render');
    await page.getByLabel('Model Id').selectOption({ label: 'shot v1.0 (.blend)' });
    await page.getByLabel('Frame End').fill('8');
    await page.getByLabel('Frames Per Task').fill('4');
    await page.click('form button[type="submit"]');
    const details = page.locator('.element-details');
    await expect(details).toContainText('Tasks (2)');

    for (const _ of [1, 2]) {
        const [assignment] = await agent.assignments(1);
        await agent.event(assignment, { status: 'RUNNING' });
        await agent.event(assignment, { progress: 0.5, log_lines: ['Fra:2 Mem:10M'] });
        await expect(details).toContainText('RUNNING'); // live over the websocket
        await expect(details).toContainText('Fra:2 Mem:10M');
        await agent.event(assignment, { status: 'SUCCEEDED' });
    }

    await expect(details).toContainText('SUCCEEDED');
    await expect(details).toContainText('Completed');
    await details.getByText(/Open render #\d+/).click();
    await expect(page).toHaveURL(/view=renders/);
    await expect(page.locator('.element-details')).toContainText('shot');
});
