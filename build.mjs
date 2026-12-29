import { build, transform } from 'esbuild';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.join(root, 'src');

async function main() {
  const threeEntry = `
export * from 'three';
export { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
export { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
export { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
export { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
export { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
export * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
`;

  const threeResult = await build({
    stdin: {
      contents: threeEntry,
      resolveDir: root,
      sourcefile: 'three-entry.js',
      loader: 'js'
    },
    bundle: true,
    minify: true,
    format: 'iife',
    globalName: 'THREE',
    write: false,
    platform: 'browser',
    target: 'es2020',
    logLevel: 'silent'
  });
  const threeCode = threeResult.outputFiles[0].text;

  const sourceNames = (await readdir(srcDir))
    .filter((name) => name.endsWith('.js'))
    .sort();
  const sections = [];
  for (const name of sourceNames) {
    const source = await readFile(path.join(srcDir, name), 'utf8');
    sections.push(`/* ==================== ${name} — Section ==================== */\n${source}`);
  }
  const appCode = `(function(){\n'use strict';\n${sections.join('\n')}\n})();`;

  try {
    await transform(appCode, { loader: 'js', target: 'es2020' });
  } catch (error) {
    throw new Error(`Syntaxe invalide dans le code assemblé : ${error.message}`);
  }

  const template = await readFile(path.join(srcDir, 'index.template.html'), 'utf8');
  if (!template.includes('/*__THREE__*/') || !template.includes('/*__APP__*/')) {
    throw new Error('Les marqueurs /*__THREE__*/ et /*__APP__*/ sont requis dans le template.');
  }
  const escapeScript = (code) => code.replace(/<\/script/gi, '<\\/script');
  const html = template
    .replace('/*__THREE__*/', () => escapeScript(threeCode))
    .replace('/*__APP__*/', () => escapeScript(appCode));

  const outputPath = path.join(root, 'station-metro.html');
  await writeFile(outputPath, html, 'utf8');
  console.log(`station-metro.html écrit : ${Buffer.byteLength(html, 'utf8')} octets.`);
}

main().catch((error) => {
  console.error(`Échec du build : ${error.message}`);
  process.exitCode = 1;
});
