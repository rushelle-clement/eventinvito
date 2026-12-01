// Before the tests: start from an empty database (designs and the admin account only).
const { CONTROL_PORT } = require('./settings')

module.exports = async () => {
  const res = await fetch(`http://127.0.0.1:${CONTROL_PORT}/reset`, { method: 'POST' })
  if (!res.ok) throw new Error(`Couldn't empty the test database: ${await res.text()}`)
}
