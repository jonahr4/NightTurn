// app.json holds the configuration. The one override: the browser preview of the app
// (see metro.config.js) runs as a single page, because it has no server rendering to do.
module.exports = ({ config }) =>
  process.env.MARGINALIA_APP_PREVIEW === '1' ? { ...config, web: { ...config.web, output: 'single' } } : config;
