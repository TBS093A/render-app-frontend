// Image generation: a diffusers model uploaded as a folder renders images from prompts typed one
// per line; the images and their metadata become a dataset.
const { test, expect, frame, localFolder } = require('./support');

const diffusersFolder = () =>
    localFolder('sd-tiny', {
        'model_index.json': '{"_class_name": "StableDiffusionPipeline"}',
        'unet/config.json': '{}',
        'unet/diffusion_pytorch_model.safetensors': 'weights',
        'vae/config.json': '{}',
    });

test('images from prompts typed one per line', async ({ page, backend, signIn }) => {
    const alice = await backend.user('alice');
    const node = await backend.node(alice, { capabilities: ['image-generation'] });

    await signIn(alice, 'view=ai-models');
    await page.click('.create-button');
    await page.fill('#field-name', 'sd-tiny');
    await page.setInputFiles('input[name="folder-ai-files"]', diffusersFolder());
    await page.click('form button[type="submit"]');
    await expect(page.locator('.element-details')).toContainText('model_index.json');

    await signIn(alice, 'view=jobs');
    await page.click('.create-button');
    await page.getByLabel('WORKLOAD').selectOption('image-generation');
    const models = page.getByLabel('Ai Model Id');
    await models.selectOption(await models.locator('option', { hasText: 'sd-tiny' }).getAttribute('value'));
    await page.getByLabel(/^Prompts\b/).fill('a red car\n\n  a blue boat  \n');
    await page.getByLabel('Images', { exact: true }).fill('3');
    await page.getByLabel('Images Per Task').fill('3');
    await page.click('form button[type="submit"]');
    const job = page.locator('.element-details');
    await expect(job).toContainText('Tasks (1)');

    // the prompts arrive as a list (blank lines dropped, trimmed), cycled over the images
    const [assignment] = await node.agent.assignments(1);
    const python = assignment.command[2];
    expect(python).toContain('"prompts": ["a red car", "a blue boat"]');
    for (const [index, prompt] of [[0, 0], [1, 1], [2, 0]]) expect(python).toContain(`"index": ${index}, "prompt": ${prompt}`);
    expect(assignment.inputs.map((input) => input.path)).toContain('/work/in/model/unet/config.json');

    await node.agent.run(assignment, {
        'images/img_000000.png': frame('grey'),
        'images/img_000001.png': frame('grey'),
        'images/img_000002.png': frame('grey'),
        'metadata/000000_000002.jsonl': Buffer.from('{"index": 0}\n{"index": 1}\n{"index": 2}\n'),
    });
    await expect(job).toContainText('SUCCEEDED');
    await job.getByRole('button', { name: /Open dataset #\d+/ }).click();
    const made = page.locator('.element-details');
    await expect(made).toContainText('Sealed');
    await expect(made).toContainText('Files (4)');
});
