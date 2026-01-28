import { defineConfig } from '@adonisjs/cors'

/**
 * Configuration options to tweak the CORS policy. The following
 * options are documented on the official documentation website.
 *
 * https://docs.adonisjs.com/guides/security/cors
 */
const corsConfig = defineConfig({
  // Temporarily permissive CORS for development
  enabled: true,
  // Reflect the request origin to allow browser requests from the frontend dev server
  origin: true,
  // Allow common HTTP methods including PATCH and OPTIONS for preflight
  methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  // Allow all request headers (useful while developing with Authorization + custom headers)
  headers: true,
  exposeHeaders: [],
  // Allow cookies/credentials (httpOnly cookies used for auth)
  credentials: true,
  maxAge: 90,
})

export default corsConfig
