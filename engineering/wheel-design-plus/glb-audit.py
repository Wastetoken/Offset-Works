import trimesh,numpy as np,json,struct
from pathlib import Path
out={}
for name in ['reference-v1','deep-dish','layered','custom','one-piece']:
 a=trimesh.load(name+'.glb',force='scene',process=False)
 rows=[]
 for n in a.graph.nodes_geometry:
  if not any(c in n.lower() for c in ['cnc face','backing plate •','flange','revolved']):continue
  mat,k=a.graph[n];g=a.geometry[k].copy();g.merge_vertices(merge_tex=True,merge_norm=True,digits_vertex=4)
  rows.append(dict(node=n,triangles=len(g.faces),watertight=bool(g.is_watertight),winding=bool(g.is_winding_consistent),zeroArea=int(np.sum(g.area_faces<1e-10))))
 parts=[a.geometry[a.graph[n][1]] for n in a.graph.nodes_geometry if 'fused solid' in n]
 if parts:
  g=trimesh.util.concatenate(parts);g.merge_vertices(merge_tex=True,merge_norm=True,digits_vertex=4)
  rows.append(dict(node='combined fused material primitives',triangles=len(g.faces),watertight=bool(g.is_watertight),winding=bool(g.is_winding_consistent),components=len(g.split(only_watertight=False)),zeroArea=int(np.sum(g.area_faces<1e-10))))
 with open(name+'.glb','rb') as f:
  f.read(12);n,_=struct.unpack('<II',f.read(8));j=json.loads(f.read(n))
 attrs=[p['attributes'] for m in j['meshes'] for p in m['primitives']]
 out[name]=dict(boundsMeters=a.bounds.tolist(),nodes=len(a.graph.nodes_geometry),primitiveCount=len(attrs),normals=sum('NORMAL'in x for x in attrs),uvs=sum('TEXCOORD_0'in x for x in attrs),solids=rows)
 assert all(x['watertight'] and x['winding'] and not x['zeroArea'] for x in rows),out[name]
 assert all('NORMAL' in x and 'TEXCOORD_0' in x for x in attrs)
Path('glb-reimport.json').write_text(json.dumps(out,indent=2))
