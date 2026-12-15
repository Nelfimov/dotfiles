#!/usr/bin/env node
import http from 'node:http'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, extname } from 'node:path'
import { pathToFileURL } from 'node:url'

const exec = promisify(execFile)
const limit = 25 * 1024 * 1024

export function createAdapter(
  run = async (...args) =>
    (await exec('hex', args, { timeout: 300000, maxBuffer: 1024 * 1024 }))
      .stdout
) {
  return http.createServer(async (req, res) => {
    const path = req.url.split('?')[0]
    const started = Date.now()
    res.on('finish', () =>
      console.log(
        `hex-adapter ${req.method} ${path} ${res.statusCode} ${Date.now() - started}ms`
      )
    )
    const reply = (status, data) => {
      res.writeHead(status, { 'content-type': 'application/json' })
      res.end(JSON.stringify(data))
    }
    const error = (status, message) =>
      reply(status, { error: { message, type: 'invalid_request_error' } })
    const catalog = async () => {
      const data = JSON.parse(await run('model', 'list', '--json'))
      if (!Array.isArray(data.models)) throw new Error('Invalid catalog')
      return data.models.filter((model) => model.installed)
    }
    try {
      if (req.method === 'GET' && path === '/health') {
        res.writeHead(200)
        return res.end()
      }
      if (req.method === 'GET' && path === '/v1/models') {
        const models = await catalog()
        return reply(200, {
          object: 'list',
          data: models.map(({ id }) => ({
            id,
            object: 'model',
            created: 0,
            owned_by: 'hex',
          })),
        })
      }
      if (req.method !== 'POST' || path !== '/v1/audio/transcriptions')
        return error(404, 'Not found')
      if (
        !req.headers['content-type']
          ?.toLowerCase()
          .startsWith('multipart/form-data;')
      )
        return error(400, 'Expected multipart/form-data')
      const chunks = []
      let size = 0
      for await (const chunk of req) {
        size += chunk.length
        if (size > limit) return error(413, 'Request exceeds 25 MiB')
        chunks.push(chunk)
      }
      let form
      try {
        form = await new Request('http://localhost', {
          method: 'POST',
          headers: { 'content-type': req.headers['content-type'] },
          body: Buffer.concat(chunks),
        }).formData()
      } catch {
        return error(400, 'Invalid multipart body')
      }
      const allowed = new Set([
        'file',
        'model',
        'language',
        'context',
        'response_format',
      ])
      for (const [key, value] of form) {
        if (
          !allowed.has(key) ||
          (key !== 'file' && typeof value !== 'string') ||
          form.getAll(key).length !== 1
        )
          return error(400, `Unsupported or repeated field: ${key}`)
      }
      const file = form.get('file')
      const model = form.get('model')
      const language = form.get('language')
      const format = form.get('response_format') || 'json'
      if (
        !(file instanceof File) ||
        !file.size ||
        (model !== null && !model) ||
        (language !== null && !/^[a-z]{2,3}$/.test(language))
      )
        return error(
          400,
          'A nonempty file and valid model and language are required'
        )
      if (!['json', 'text'].includes(format))
        return error(400, 'Supported response formats: json, text')
      const extension = extname(file.name).toLowerCase()
      if (
        ![
          '.wav',
          '.m4a',
          '.mp4',
          '.mov',
          '.caf',
          '.aiff',
          '.aif',
          '.mp3',
          '.flac',
          '.ogg',
          '.webm',
        ].includes(extension)
      )
        return error(400, 'Unsupported audio file extension')
      if (model && !(await catalog()).some((item) => item.id === model))
        return error(400, 'Model is not installed')
      const dir = await mkdtemp(join(tmpdir(), 'hex-adapter-'))
      let text
      try {
        const filePath = join(dir, `audio${extension}`)
        await writeFile(filePath, Buffer.from(await file.arrayBuffer()), {
          mode: 0o600,
        })
        const args = ['transcribe', filePath, '--json']
        if (model) args.push('--model', model)
        if (language) args.push('--language', language)
        let output
        try {
          output = await run(...args)
        } catch (err) {
          // Hex reports silent recordings as an error with a dedicated code.
          if (err.stdout) {
            try {
              if (JSON.parse(err.stdout).code === 'no-speech') {
                if (format === 'text') {
                  res.writeHead(200, {
                    'content-type': 'text/plain; charset=utf-8',
                  })
                  return res.end('')
                }
                return reply(200, { text: '' })
              }
            } catch {}
          }
          throw err
        }
        const data = JSON.parse(output)
        if (data.status !== 'transcript' || typeof data.text !== 'string')
          throw new Error('Invalid transcription')
        text = data.text
      } finally {
        await rm(dir, { recursive: true, force: true })
      }
      if (format === 'text') {
        res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' })
        return res.end(text)
      }
      return reply(200, { text })
    } catch (err) {
      console.error(`hex-adapter exception: ${err.name}`)
      if (!res.headersSent)
        error(502, 'Hex unavailable or transcription failed')
      else res.destroy()
    }
  })
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  createAdapter().listen(8979, '0.0.0.0', () =>
    console.log('Hex adapter listening on 0.0.0.0:8979')
  )
}
