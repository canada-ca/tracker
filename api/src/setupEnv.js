process.env.FRONTEND_HOSTS = 'tracker.test,suivi.test'

require('dotenv-safe').config({
  example: './.env.example',
  path: './test.env',
})
