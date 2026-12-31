import {existsSync,readdirSync,readFileSync,statSync} from 'node:fs';
import {dirname,join,relative,resolve,sep} from 'node:path';
import ts from 'typescript';

const root=process.cwd();
const entries=new Map();
function list(dir) {
  if(!entries.has(dir))entries.set(dir,readdirSync(dir));
  return entries.get(dir);
}
let files=0, refs=0;
function inspect(file, spec) {
  if (!spec.startsWith('.')) return;
  refs++;
  const base=resolve(dirname(file),spec.split(/[?#]/)[0]);
  const ext=['.tsx','.ts','.js','.jsx','.mjs','.json','.d.ts'];
  const hit=[base,...ext.map(x=>base+x),...ext.map(x=>join(base,'index'+x))]
    .find(x=>existsSync(x)&&statSync(x).isFile());
  let dir=root;
  const valid=hit&&relative(root,hit).split(sep).every(part=>{
    const found=list(dir).includes(part);
    dir=join(dir,part);
    return found;
  });
  if (!valid) {
    console.error(relative(root,file),'→',spec,'(missing, wrong case or outside client)');
    process.exitCode=1;
  }
}
function walk(dir) {
  for(const name of list(dir)){
    const f=join(dir,name);
    if (statSync(f).isDirectory()) { walk(f);continue; }
    if(!/\.[jt]sx?$|\.mjs$/.test(name))continue;
    files++;
    const source=ts.createSourceFile(f,readFileSync(f,'utf8'),ts.ScriptTarget.Latest);
    function visit(n){
      const spec=ts.isImportDeclaration(n)||ts.isExportDeclaration(n)?n.moduleSpecifier:
        ts.isCallExpression(n)&&n.expression.kind===ts.SyntaxKind.ImportKeyword?n.arguments[0]:undefined;
      if(spec&&ts.isStringLiteralLike(spec))inspect(f,spec.text);
      ts.forEachChild(n,visit);
    }
    visit(source);
  }
}
for(const dir of ['src','aurelia-saigon/src','cloud','functions'])walk(join(root,dir));
console.log(files,'modules,',refs,'relative imports checked');
