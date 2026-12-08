// A stand-in for Resend, which the end-to-end tests start beside the site. The Worker's `e2e`
// environment (see wrangler.jsonc) posts its mail here, so no test ever sends a real email.
// It keeps each message it is given and lists them all to whoever asks, and it refuses any
// message whose reply address starts with "fail", which is how a test makes sending fail.
import { createServer } from 'node:http'

const received = []

createServer(async (request, response) => {
  const answer = (status, body) =>
    response.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body))
  if (request.method !== 'POST') return answer(200, received)

  let text = ''
  for await (const chunk of request) text += chunk
  const message = JSON.parse(text)
  if (message.reply_to.startsWith('fail')) return answer(500, { message: 'Refused on request' })
  received.push(message)
  answer(200, { id: String(received.length) })
}).listen(8788, '127.0.0.1')
