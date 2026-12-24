"""Secondary instrumented samples, kept separate from the frame-rate benchmark."""
from bench import *
import bench
hooks="""(()=>{
 const sample=window.profile={commits:{},names:{},cpu:[],gpu:[],timer:false};
 let uid=0;
 window.__REACT_DEVTOOLS_GLOBAL_HOOK__={
  supportsFiber:true,renderers:new Map(),
  inject(renderer){this.renderers.set(++uid,renderer);sample.names[uid]=renderer.rendererPackageName;return uid},
  onCommitFiberUnmount(){},
  onCommitFiberRoot(id,root){
    if(!sample.active)return;
    sample.commits[id]=(sample.commits[id]||0)+1;
    sample.roots??=new Set();sample.roots.add(root);
  }
 };
 window.snapshot=()=>{
   const seen=new Set();
   function scan(node){
     for(let f=node;f;f=f.sibling){
       const o=f.stateNode?.object||f.stateNode;
       if(o?.isObject3D&&o.name==='chibi-root'){
         let v=true;
         for(let a=o;a;a=a.parent)if(!a.visible)v=false;
         if(v)seen.add(o);
       }
       if(f.child)scan(f.child);
     }
   }
   sample.roots?.forEach(root=>scan(root.current));
   const result={...sample,roots:undefined,visibleChibi:seen.size};
   sample.active=false;
   return result;
 };
 let ext,gl,query,step=0;
 const raf=window.requestAnimationFrame.bind(window);
 window.requestAnimationFrame=fn=>raf((t)=>{
   if(!sample.active)return fn(t);
   if(!gl){gl=document.querySelector('.sim-stage canvas').getContext('webgl2');ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');sample.timer=!!ext}
   if(query&&gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE)){
     if(!gl.getParameter(ext.GPU_DISJOINT_EXT))sample.gpu.push(gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6);
     gl.deleteQuery(query);query=null;
   }
   const measure=!!ext&&!query&&++step%7===0;
   if(measure){query=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,query)}
   const start=performance.now();
   try{return fn(t)}finally{
     sample.cpu.push(performance.now()-start);
     if(measure)gl.endQuery(ext.TIME_ELAPSED_EXT);
   }
 });
})()"""
def inspect(pw,url):
 b=launch(pw)
 p=init(b,url)
 p.add_init_script(hooks)
 openhotel(p,url);profile(p,'management');lobby(p,'management')
 cd=p.context.new_cdp_session(p);cd.send('Performance.enable')
 def take():
  return {x['name']:x['value'] for x in cd.send('Performance.getMetrics')['metrics'] if x['name'] in ('LayoutDuration','RecalcStyleDuration','ScriptDuration','TaskDuration','LayoutCount')}
 p.wait_for_timeout(5500)
 before=take()
 p.evaluate('window.profile.active=true')
 p.wait_for_timeout(15000)
 data=p.evaluate('snapshot()')
 after=take()
 data['metrics']={k:after[k]-before[k] for k in before}
 data.update(calls=p.calls,errors=p.errors)
 print(side,len(data['cpu']),len(data['gpu']),data['commits'],data['visibleChibi'],data['errors'],flush=True)
 dump(side+'-costs',data)
 finish(p);b.close()
for side in ['before','release']:
 bench.out=Path(tempfile.gettempdir())/'maison82'/'before' if side=='before' else base/'client/dist-showcase'
 with_site(inspect)
