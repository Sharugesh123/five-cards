// Keep the entry script external for the Content-Security-Policy.
process.env.INLINE_RUNTIME_CHUNK = 'false';
process.env.GENERATE_SOURCEMAP = 'false';
require('react-scripts/scripts/build');
