import type { BufferGeometry, Material, Mesh, Scene, WebGLRenderTarget, SkinnedMesh, Light, Texture, WebGLRenderer } from 'three';

// R3F can defer dispose until after WebGL restores the same canvas. A lost
// context has already freed its objects. Keep native deletes for live handles
// only, including resources created by Three before onCreated (generation 0).
// Scope the wrappers to this single GL instance, never its shared prototype.
const owners = new WeakMap<WebGLRenderingContext | WebGL2RenderingContext, () => void>();
export function isolateGeneration(renderer: WebGLRenderer) {
  const gl = renderer.getContext();
  if (owners.has(gl)) return;
  let generation = 0;
  const created = new WeakMap<object, number>();
  const invalidate = () => { generation++; };
  renderer.domElement.addEventListener('webglcontextlost', invalidate, true);
  owners.set(gl, () => renderer.domElement.removeEventListener('webglcontextlost', invalidate, true));
  for (const kind of ['Buffer','Texture','Program','Shader','VertexArray','Framebuffer',
    'Renderbuffer','Sampler','Query','TransformFeedback','Sync']) {
    const make = kind === 'Sync' ? 'fenceSync' : 'create' + kind;
    const drop = 'delete' + kind;
    const create = Reflect.get(gl, make), release = Reflect.get(gl, drop);
    if (!create || !release) continue;
    Reflect.set(gl, make, (...args: unknown[]) => {
      const resource = create.apply(gl, args);
      if (resource) created.set(resource, generation);
      return resource;
    });
    Reflect.set(gl, drop, (resource: object | null) => {
      if (resource && (created.get(resource) ?? 0) !== generation) return;
      release.call(gl, resource);
    });
  }
}

// Capture before R3F detaches the tree. Several instanced meshes and glTF clones
// deliberately opt out of automatic disposal and share their buffers.
export function releaseRenderer(scene: Scene, gl: WebGLRenderer) {
  const geometries = new Set<BufferGeometry>();
  const instances = new Set<import('three').InstancedMesh>();
  const materials = new Set<Material>();
  const textures = new Set<Texture>();
  const seen=new WeakSet<object>();
  const targets=new Set<WebGLRenderTarget>();
  const texture = (value: unknown) => {
    if(!value||typeof value!=='object'||seen.has(value)||ArrayBuffer.isView(value))return;
    seen.add(value);
    const buffer=value as WebGLRenderTarget;
    if(buffer.isRenderTarget){targets.add(buffer);return;}
    if(Array.isArray(value)){value.forEach(texture);return;}
    if(Object.getPrototypeOf(value)===Object.prototype){Object.values(value).forEach(texture);return;}
    const candidate = value as Texture | null;
    if (candidate?.isTexture && !candidate.isRenderTargetTexture) textures.add(candidate);
  };
  scene.traverse(node => {
    const mesh = node as Mesh;
    if ('isInstancedMesh' in node) instances.add(node as import('three').InstancedMesh);
    const shadow=(node as Light).shadow;
    if(shadow){texture(shadow.map);texture(shadow.mapPass);}
    texture((node as SkinnedMesh).skeleton?.boneTexture);
    for(const m of [mesh.customDepthMaterial,mesh.customDistanceMaterial])if(m)materials.add(m);
    if (mesh.geometry) geometries.add(mesh.geometry);
    if (mesh.material) {
      for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) materials.add(m);
    }
  });
  for (const m of materials) {
    Object.values(m).forEach(texture);
    if ('uniforms' in m && m.uniforms) {
      for (const u of Object.values(m.uniforms as Record<string,{value:unknown}>)) texture(u.value);
    }
  }
  texture(gl.getRenderTarget());
  texture(scene.background);
  texture(scene.environment);
  // A StrictMode effect replay does not detach the canvas.
  queueMicrotask(() => {
    if (gl.domElement.isConnected) return;
    instances.forEach(m=>m.dispose());
    targets.forEach(t=>t.dispose());
    textures.forEach(t => t.dispose());
    materials.forEach(m => m.dispose());
    geometries.forEach(g => g.dispose());
    gl.renderLists.dispose();
    gl.dispose();
    owners.get(gl.getContext())?.();
    gl.forceContextLoss();
  });
}
