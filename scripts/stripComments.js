
const fs = require('fs');
const path = require('path');

const IGNORED_DIRS = new Set(['node_modules', '.git', '.next', 'dist', 'build', 'uploads', 'public', '.comment_backups']);
const TARGET_EXTS = new Set(['.ts', '.tsx', '.js', '.jsx', '.css', '.scss', '.html', '.py', '.sql', '.md']);

function stripComments(content) {
  let out = '';
  const len = content.length;
  let i = 0;
  let inS = false, inD = false, inT = false; 
  let esc = false;
  while (i < len) {
    const ch = content[i];
    const nxt = content[i+1];

    if (esc) {
      out += ch; esc = false; i++; continue;
    }

    if (inS) {
      if (ch === '\\') { out += ch; esc = true; i++; continue; }
      if (ch === "'") { inS = false; out += ch; i++; continue; }
      out += ch; i++; continue;
    }
    if (inD) {
      if (ch === '\\') { out += ch; esc = true; i++; continue; }
      if (ch === '"') { inD = false; out += ch; i++; continue; }
      out += ch; i++; continue;
    }
    if (inT) {
      if (ch === '\\') { out += ch; esc = true; i++; continue; }
      if (ch === '`') { inT = false; out += ch; i++; continue; }
      out += ch; i++; continue;
    }

    
    
    if (ch === '<' && content.substr(i,4) === '<!--') {
      const end = content.indexOf('-->', i+4);
      if (end === -1) { i = len; continue; }
      i = end + 3; continue;
    }

    
    if (ch === '/' && nxt === '/') {
      
      i += 2;
      while (i < len && content[i] !== '\n') i++;
      continue;
    }

    
    if (ch === '/' && nxt === '*') {
      const end = content.indexOf('*/', i+2);
      if (end === -1) { i = len; continue; }
      i = end + 2; continue;
    }

    
    if (ch === '#') {
      
      i++;
      while (i < len && content[i] !== '\n') i++;
      continue;
    }

    
    if (ch === '-' && nxt === '-') {
      i += 2; while (i < len && content[i] !== '\n') i++; continue;
    }

    
    if (ch === "'") { inS = true; out += ch; i++; continue; }
    if (ch === '"') { inD = true; out += ch; i++; continue; }
    if (ch === '`') { inT = true; out += ch; i++; continue; }

    out += ch; i++;
  }
  return out;
}

function processFile(filePath) {
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    const stripped = stripComments(content);
    if (stripped !== content) {
      fs.writeFileSync(filePath, stripped, 'utf8');
      console.log('Stripped:', filePath);
      return true;
    }
  } catch (e) {
    console.error('ERR', filePath, e.message);
  }
  return false;
}

function walk(dir) {
  let changed = 0;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const ent of entries) {
    if (ent.name === '.' || ent.name === '..') continue;
    if (IGNORED_DIRS.has(ent.name)) continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      changed += walk(full);
    } else if (ent.isFile()) {
      const ext = path.extname(ent.name).toLowerCase();
      if (TARGET_EXTS.has(ext)) {
        if (processFile(full)) changed++;
      }
    }
  }
  return changed;
}

function main() {
  const root = process.cwd();
  console.log('Starting strip-comments at', root);
  const changed = walk(root);
  console.log('Done. Files changed:', changed);
}

main();
