// Copia a tabela da loja para o bot: node tools/sync-store-items.mjs [pasta do Charlotte-Bot]
import fs from 'node:fs';import path from 'node:path';import{fileURLToPath}from'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),bot=process.argv[2]||path.resolve(root,'../Charlotte-Bot');
const src=fs.readFileSync(path.join(root,'assets/js/store-items.js'),'utf8').replace(/\r\n/g,'\n'),body=src.match(/\/\* <dados> \*\/\n([\s\S]*?)\/\* <\/dados> \*\//)[0],names=src.match(/export\{([^}]+)\}/)[1];
fs.writeFileSync(path.join(bot,'database/site_store_items.js'),`'use strict';\n// Gerado por Gremory/tools/sync-store-items.mjs. Não editar aqui.\n${body}\nmodule.exports={${names}};\n`);
