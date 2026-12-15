import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createAdapter } from './hex-openai.mjs'

test('catalog, transcription, validation and silent audio', async (t) => {
  const run = async (...args) => {
    if (args[0] === 'model')
      return JSON.stringify({
        models: [
          { id: 'installed', installed: true },
          { id: 'missing', installed: false },
        ],
      })
    const audio = await readFile(args[1], 'utf8')
    if (audio === 'silent')
      throw Object.assign(new Error(), { stdout: '{"code":"no-speech"}' })
    return JSON.stringify({
      status: 'transcript',
      text: `${audio}:${args.slice(3).join(':')}`,
    })
  }
  const server = createAdapter(run)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(() => server.close())
  const url = `http://127.0.0.1:${server.address().port}`
  assert.equal((await fetch(`${url}/health`)).status, 200)
  assert.deepEqual(
    (await (await fetch(`${url}/v1/models`)).json()).data.map(
      (model) => model.id
    ),
    ['installed']
  )
  const form = new FormData()
  form.set('file', new File(['audio'], 'voice.wav'))
  form.set('model', 'installed')
  form.set('language', 'ru')
  let response = await fetch(`${url}/v1/audio/transcriptions?test=1`, {
    method: 'POST',
    body: form,
  })
  assert.deepEqual(await response.json(), {
    text: 'audio:--model:installed:--language:ru',
  })
  form.delete('model')
  form.set('context', 'private')
  form.set('response_format', 'text')
  response = await fetch(`${url}/v1/audio/transcriptions`, {
    method: 'POST',
    body: form,
  })
  assert.equal(await response.text(), 'audio:--language:ru')
  form.set('file', new File(['silent'], 'voice.wav'))
  response = await fetch(`${url}/v1/audio/transcriptions`, {
    method: 'POST',
    body: form,
  })
  assert.equal(await response.text(), '')
  form.set('model', 'missing')
  assert.equal(
    (
      await fetch(`${url}/v1/audio/transcriptions`, {
        method: 'POST',
        body: form,
      })
    ).status,
    400
  )
  form.delete('model')
  form.set('stream', 'true')
  assert.equal(
    (
      await fetch(`${url}/v1/audio/transcriptions`, {
        method: 'POST',
        body: form,
      })
    ).status,
    400
  )
})
