// Batch inference: an AI model uploaded as a folder (a Hugging Face snapshot) applied to every
// file of a sealed dataset; the results become a dataset of their own.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { test, expect } = require('./support');

/** A model folder like a Hugging Face snapshot: files at the top and in a sub-folder. */
function modelFolder() {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'xgpu-model-'));
    const folder = path.join(root, 'minilm');
    fs.mkdirSync(path.join(folder, 'tokenizer'), { recursive: true });
    fs.writeFileSync(path.join(folder, 'config.json'), '{"model_type": "bert"}');
    fs.writeFileSync(path.join(folder, 'model.safetensors'), 'weights');
    fs.writeFileSync(path.join(folder, 'tokenizer', 'vocab.txt'), '[PAD]\n[UNK]\n');
    return folder;
}

const text = (name, body) => ({ name, mimeType: 'text/plain', buffer: Buffer.from(body) });

test('embeddings of a dataset with a model uploaded as a folder', async ({ page, backend, signIn }) => {
    const alice = await backend.user('alice');
    const node = await backend.node(alice, { capabilities: ['batch-inference'] });

    // the model: a whole folder, sub-folders kept
    await signIn(alice, 'view=ai-models');
    await page.click('.create-button');
    await page.fill('#field-name', 'minilm');
    await page.setInputFiles('input[name="folder-ai-files"]', modelFolder());
    await expect(page.locator('.upload_input_container')).toContainText('tokenizer/vocab.txt');
    await page.click('form button[type="submit"]');
    const model = page.locator('.element-details');
    await expect(model).toContainText('config.json');

    // the inputs: a sealed dataset of texts
    await signIn(alice, 'view=datasets');
    await page.click('.create-button');
    await page.fill('#field-name', 'notes');
    await page.setInputFiles('input.upload_input', [text('a.txt', 'a cat'), text('b.txt', 'a dog')]);
    await page.click('form button[type="submit"]');
    await expect(page.locator('.element-details')).toContainText('Sealed');

    // the job: model and dataset are offered as selects
    await signIn(alice, 'view=jobs');
    await page.click('.create-button');
    await page.getByLabel('WORKLOAD').selectOption('batch-inference');
    const models = page.getByLabel('Ai Model Id');
    await models.selectOption(await models.locator('option', { hasText: 'minilm' }).getAttribute('value'));
    const datasets = page.getByLabel('Dataset Id', { exact: true });
    await datasets.selectOption(await datasets.locator('option', { hasText: 'notes (2 files' }).getAttribute('value'));
    await page.getByLabel('Task', { exact: true }).selectOption('embeddings');
    await page.click('form button[type="submit"]');
    const job = page.locator('.element-details');
    await expect(job).toContainText('Tasks (1)');

    // the node gets the model folder and the texts, and runs the inference script offline
    const [assignment] = await node.agent.assignments(1);
    expect(assignment.inputs.map((input) => input.path)).toEqual([
        '/work/in/model/config.json',
        '/work/in/model/model.safetensors',
        '/work/in/model/tokenizer/vocab.txt',
        '/work/in/items/000000.txt',
        '/work/in/items/000001.txt',
    ]);
    expect(assignment.command.slice(0, 2)).toEqual(['python', '-c']);
    expect(assignment.env.HF_HUB_OFFLINE).toBe('1');
    const lines = [
        { index: 0, file: 'a.txt', embedding: [0.6, 0.8] },
        { index: 1, file: 'b.txt', embedding: [0.8, 0.6] },
    ];
    await node.agent.run(assignment, {
        'results/000000_000001.jsonl': Buffer.from(lines.map((line) => JSON.stringify(line)).join('\n')),
    });

    // the results are a dataset of their own
    await expect(job).toContainText('SUCCEEDED');
    await job.getByRole('button', { name: /Open dataset #\d+/ }).click();
    const made = page.locator('.element-details');
    await expect(made).toContainText('Sealed');
    await expect(made).toContainText('results');
});
