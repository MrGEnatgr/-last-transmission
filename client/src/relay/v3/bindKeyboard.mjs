export function bindKeyboard(root, target=window) {
  root.position.set(-.72,.9,.348)
  const keys=new Map()
  root.traverse(node=>{
    if(node.name.startsWith('Key_')) keys.set(node.name.slice(4),[node,node.position.y])
  })
  function press(code,held){
    const entry=keys.get(code)
    if(entry) entry[0].position.y=entry[1]-(held ? .003 : 0)
  }
  function reset(){for(const code of keys.keys()) press(code,false)}
  const handlers={keydown:e=>press(e.code,true),keyup:e=>press(e.code,false),blur:reset}
  for(const [name,fn] of Object.entries(handlers)) target.addEventListener(name,fn)
  return {press,reset,dispose(){
    reset()
    for(const [name,fn] of Object.entries(handlers)) target.removeEventListener(name,fn)
  }}
}
